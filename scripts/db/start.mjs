import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync } from "node:fs";
import { createConnection } from "node:net";
import { join } from "node:path";
import { setTimeout as wait } from "node:timers/promises";
import { dataDir, localPath } from "../../src/server/config.mjs";
import { client, usesAtlas } from "../../src/server/db/mongo.mjs";

function run(program, args) {
  const result = spawnSync(program, args, { stdio: "inherit" });
  if (result.error) throw result.error;
  process.exit(result.status ?? 1);
}

if (usesAtlas()) {
  const mongo = client();
  try {
    await mongo.db().command({ ping: 1 });
    console.log("Hearth MongoDB Atlas connected.");
  } finally {
    await mongo.close();
  }
  process.exit(0);
}

if (process.platform === "win32") {
  run("powershell.exe", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", join(import.meta.dirname, "start.ps1")]);
}

const homeDir = dataDir();
const port = Number(process.env.HEARTH_MONGO_PORT || 27018);
const data = localPath("db");
const log = localPath("mongo.log");
const secrets = localPath("mongo.json");

function isListening() {
  return new Promise((resolve) => {
    const socket = createConnection({ host: "127.0.0.1", port });
    const done = (value) => {
      socket.destroy();
      resolve(value);
    };
    socket.setTimeout(500);
    socket.once("connect", () => done(true));
    socket.once("timeout", () => done(false));
    socket.once("error", () => done(false));
  });
}

if (await isListening()) {
  if (!existsSync(secrets)) throw new Error(`Port ${port} already in use.`);
  run(process.execPath, [join(import.meta.dirname, "provision.mjs")]);
}

mkdirSync(homeDir, { recursive: true, mode: 0o700 });
mkdirSync(data, { recursive: true, mode: 0o700 });

const mongoBin = process.env.HEARTH_MONGOD || "mongod";
const child = spawn(
  mongoBin,
  [
    "--bind_ip",
    "127.0.0.1",
    "--port",
    String(port),
    "--auth",
    "--dbpath",
    data,
    "--logpath",
    log,
    "--logappend",
    "--wiredTigerCacheSizeGB",
    "0.25",
  ],
  { detached: true, stdio: "ignore" },
);

let failed;
child.once("error", (err) => {
  failed = err;
});
child.once("exit", (code) => {
  failed = new Error(`MongoDB stopped (exit ${code ?? "signal"}). See ${log}`);
});

let ready = false;
for (let i = 0; i < 80; i++) {
  if (failed) throw failed;
  if (await isListening()) {
    ready = true;
    break;
  }
  await wait(250);
}
if (!ready) throw new Error(`MongoDB startup timeout. See ${log}`);

child.unref();
run(process.execPath, [join(import.meta.dirname, "provision.mjs"), "--provision"]);
