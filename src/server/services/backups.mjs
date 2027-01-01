import { createCipheriv, createDecipheriv, randomBytes, randomUUID } from "node:crypto";
import { gzipSync, gunzipSync } from "node:zlib";
import {
  closeSync,
  existsSync,
  fsyncSync,
  lstatSync,
  openSync,
  readFileSync,
  readdirSync,
  renameSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { isAbsolute, join } from "node:path";
import { BSON } from "mongodb";
import { localPath } from "../config.mjs";

const format = Buffer.from("HEARTH01");
const pattern = /^hearth-(daily|manual)-(\d{13})\.hearth$/;
export const limits = { daily: 14, manual: 10 };
const maxBytes = 64 * 1024 * 1024;
const keyFile = localPath("backup.key");
const configFile = localPath("backup.json");

export function writeState(name, data) {
  const target = localPath(name);
  const temp = `${target}.${randomUUID()}.tmp`;
  writeFileSync(temp, JSON.stringify(data), { flag: "wx", flush: true });
  renameSync(temp, target);
}

export function readState(name) {
  try {
    return JSON.parse(readFileSync(localPath(name), "utf8").replace(/^\uFEFF/, ""));
  } catch {
    return null;
  }
}

function isLocalAbsolutePath(path) {
  if (typeof path !== "string") return false;
  return process.platform === "win32" ? /^[A-Za-z]:\\/.test(path) : isAbsolute(path);
}

export function backupDirectory() {
  const path = readState("backup.json")?.path;
  if (!isLocalAbsolutePath(path))
    throw new Error("Missing local backup configuration");
  const stat = lstatSync(path);
  if (!stat.isDirectory() || stat.isSymbolicLink()) throw new Error("Invalid backup directory");
  return path;
}

export function configureBackups(path) {
  if (existsSync(configFile) && backupDirectory() !== path)
    throw new Error("Backup destination already configured");
  if (!existsSync(keyFile)) {
    if (existsSync(configFile) || readdirSync(path).some((name) => pattern.test(name)))
      throw new Error("Recover the original key before continuing");
    writeFileSync(keyFile, randomBytes(32), { flag: "wx", flush: true });
  }
  writeState("backup.json", { path });
  backupDirectory();
}

function encode(snapshot) {
  const data = BSON.serialize(snapshot);
  if (data.length > maxBytes) throw new Error("Backup too large");
  const nonce = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", readFileSync(keyFile), nonce);
  cipher.setAAD(format);
  const encrypted = Buffer.concat([cipher.update(gzipSync(data)), cipher.final()]);
  return Buffer.concat([format, nonce, cipher.getAuthTag(), encrypted]);
}

export function readBackup(path, keyPath = keyFile) {
  const stat = lstatSync(path);
  if (!stat.isFile() || stat.size > maxBytes + 1024 * 1024) throw new Error("Invalid file");
  const file = readFileSync(path);
  if (!file.subarray(0, 8).equals(format)) throw new Error("Unknown backup version");
  const decipher = createDecipheriv("aes-256-gcm", readFileSync(keyPath), file.subarray(8, 20));
  decipher.setAAD(format);
  decipher.setAuthTag(file.subarray(20, 36));
  const plain = Buffer.concat([decipher.update(file.subarray(36)), decipher.final()]);
  const data = BSON.deserialize(gunzipSync(plain, { maxOutputLength: maxBytes }));
  if (
    data.version !== 1 ||
    data.home?._id !== "home" ||
    !Array.isArray(data.users) ||
    !data.users.some((user) => user.active && user.role === "管理員") ||
    !["daily", "manual"].includes(data.kind) ||
    !Number.isSafeInteger(data.at)
  )
    throw new Error("Invalid backup contents");
  return data;
}

function list(path) {
  return readdirSync(path, { withFileTypes: true })
    .filter((entry) => entry.isFile() && pattern.test(entry.name))
    .map(({ name }) => {
      const [, kind, timestamp] = name.match(pattern);
      const at = Number(timestamp);
      const full = join(path, name);
      try {
        const data = readBackup(full);
        if (data.kind === kind && data.at === at)
          return { kind, at, bytes: lstatSync(full).size, verified: true };
      } catch {
        /* Keep invalid archives visible, but never count them toward retention. */
      }
      return { kind, at, bytes: null, verified: false };
    })
    .sort((a, b) => b.at - a.at);
}

export function dailySlot(now = new Date()) {
  const slot = new Date(now);
  slot.setHours(3, 0, 0, 0);
  if (slot > now) slot.setDate(slot.getDate() - 1);
  return slot;
}

export function nextSlot(now = new Date()) {
  const next = dailySlot(now);
  next.setDate(next.getDate() + 1);
  return next;
}

export function backupStatus() {
  const failure = readState("backup-failure.json");
  try {
    const path = backupDirectory();
    const records = list(path);
    const ready = lstatSync(keyFile).size === 32;
    return { ready, records, path, failure: failure?.at ?? null, limits };
  } catch {
    return { ready: false, records: [], path: null, failure: failure?.at ?? null, limits };
  }
}

export class BackupBusy extends Error {}

// A local exclusive lock covers the web action and the background scheduler.
function lockBackup() {
  const file = localPath("backup.lock");
  try {
    const fd = openSync(file, "wx");
    try {
      writeFileSync(fd, String(process.pid));
    } finally {
      closeSync(fd);
    }
  } catch (err) {
    if (err.code !== "EEXIST") throw err;
    throw new BackupBusy("Another backup is running");
  }
  return () => unlinkSync(file);
}

// Only the single host process runs this recovery check after an interrupted write.
export function recoverLock() {
  const file = localPath("backup.lock");
  if (!existsSync(file)) return;
  const pid = Number(readFileSync(file, "utf8"));
  if (!pid) return;
  try {
    process.kill(pid, 0);
  } catch (err) {
    if (err.code === "ESRCH") unlinkSync(file);
  }
}

export async function createBackup(db, kind) {
  if (!["daily", "manual"].includes(kind)) throw new Error("Invalid backup type");
  const release = lockBackup();
  let temp;
  try {
    const dir = backupDirectory();
    const records = list(dir);
    if (
      kind === "daily" &&
      records.some((row) => row.verified && row.kind === "daily" && row.at >= dailySlot().getTime())
    )
      return false;
    // A mismatched key must never silently start a fresh rotation over an existing set.
    if (records.length && !records.some((row) => row.verified))
      throw new Error("Check backup key and archives");
    const at = Date.now();
    const [home, users] = await Promise.all([
      db.collection("households").findOne({ _id: "home" }),
      db.collection("users").find({}).toArray(),
    ]);
    const payload = encode({ version: 1, kind, at, home, users });
    temp = join(dir, `.${randomUUID()}.partial`);
    // Backup volumes are external runtime storage, never files to bundle into the server.
    const fd = openSync(/* turbopackIgnore: true */ temp, "wx");
    try {
      writeFileSync(fd, payload);
      fsyncSync(fd);
    } finally {
      closeSync(fd);
    }
    const checked = readBackup(temp);
    if (checked.at !== at || checked.users.length !== users.length)
      throw new Error("Verification failed");
    const final = join(dir, `hearth-${kind}-${at}.hearth`);
    if (existsSync(final)) throw new Error("Duplicate backup name");
    renameSync(temp, final);
    temp = undefined;
    for (const old of records
      .filter((row) => row.kind === kind && row.verified)
      .slice(limits[kind] - 1)) {
      unlinkSync(join(dir, `hearth-${kind}-${old.at}.hearth`));
    }
    writeState("backup-failure.json", { at: null });
    return true;
  } catch (err) {
    writeState("backup-failure.json", { at: Date.now() });
    throw err;
  } finally {
    try {
      if (temp && existsSync(/* turbopackIgnore: true */ temp)) unlinkSync(temp);
    } finally {
      release();
    }
  }
}
