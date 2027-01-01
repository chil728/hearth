// Run in the signed-in user's limited context or as a limited Windows S4U task.
import { spawn } from "node:child_process";
import { existsSync, appendFileSync, writeFileSync, statSync } from "node:fs";
import { createConnection } from "node:net";
import { join } from "node:path";
import { setTimeout as wait } from "node:timers/promises";
import { localPath } from "../src/server/config.mjs";
import { client, isAtlasClient } from "../src/server/db/mongo.mjs";
import { createBackup, recoverLock, writeState, dailySlot } from "../src/server/services/backups.mjs";

const mode = process.argv[2];
if (!["boot", "login", "manual"].includes(mode)) throw new Error("Expected a startup mode");
const root = process.cwd();
const dbPort = Number(process.env.HEARTH_MONGO_PORT || 27018);
const webPort = Number(process.env.HEARTH_WEB_PORT || 3000);
const mongoBin = process.argv[3] || (process.platform === "win32" ? "mongod.exe" : "mongod");
const started = Date.now();
const logFile = localPath("host.log");
function log(message) {
  const line = new Date().toISOString() + " " + message + "\n";
  if (existsSync(logFile) && statSync(logFile).size > 1024 * 1024) writeFileSync(logFile, line);
  else appendFileSync(logFile, line);
}
function listening(port) {
  return new Promise((resolve) => {
    const sock = createConnection({ host: "127.0.0.1", port });
    const finish = (value) => {
      sock.destroy();
      resolve(value);
    };
    sock.setTimeout(1400);
    sock.once("connect", () => finish(true));
    sock.once("timeout", () => finish(false));
    sock.once("error", () => finish(false));
  });
}
const children = new Map();
function launch(name, program, args) {
  if (children.has(name)) return;
  const proc = spawn(program, args, { cwd: root, windowsHide: true, stdio: "ignore" });
  children.set(name, proc);
  log(name + " starting");
  proc.once("error", (err) => log(name + " launch failed " + err.code));
  proc.once("close", (code) => {
    children.delete(name);
    log(name + " exited " + code);
  });
}

const mongo = client();
const atlas = isAtlasClient(mongo);
let completed = 0;
let retryAfter = 0;
async function maintain() {
  if (!atlas && !(await listening(dbPort))) {
    if (!existsSync(localPath("db/WiredTiger")) || !existsSync(localPath("mongo.json")))
      throw new Error("Unprovisioned instance");
    launch("MongoDB", mongoBin, [
      "--bind_ip",
      "127.0.0.1",
      "--port",
      String(dbPort),
      "--auth",
      "--dbpath",
      localPath("db"),
      "--logpath",
      localPath("mongo.log"),
      "--logappend",
      "--wiredTigerCacheSizeGB",
      "0.25",
    ]);
    for (let i = 0; i < 30 && !(await listening(dbPort)); i++) await wait(500);
  }
  await mongo.db().collection("households").findOne({ _id: "home" });
  if (!(await listening(webPort))) {
    if (!existsSync(join(root, ".next", "BUILD_ID"))) throw new Error("Build not found");
    launch("Next.js", process.execPath, [
      join(root, "node_modules", "next", "dist", "bin", "next"),
      "start",
      "--hostname",
      "127.0.0.1",
      "--port",
      String(webPort),
    ]);
  }
  const slot = dailySlot().getTime();
  if (completed !== slot && Date.now() >= retryAfter) {
    retryAfter = Date.now() + 5 * 60000;
    try {
      recoverLock();
      if (await createBackup(mongo.db(), "daily")) log("Daily backup verified");
      completed = slot;
    } catch (err) {
      log("Backup failed " + err.name);
    }
  }
}
log("Host started " + mode + (atlas ? " (Atlas)" : " (local MongoDB)"));
while (true) {
  try {
    await maintain();
    writeState("host.json", { at: Date.now(), started, mode, pid: process.pid });
  } catch (err) {
    log("Host check failed " + err.name);
  }
  await wait(20000);
}
