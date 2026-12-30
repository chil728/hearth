import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { MongoClient } from "mongodb";

export function dataDir() {
  if (process.env.HEARTH_DATA_DIR) return process.env.HEARTH_DATA_DIR;
  if (process.platform === "win32") return join(process.env.LOCALAPPDATA, "Hearth");
  if (process.platform === "darwin") return join(homedir(), "Library", "Application Support", "Hearth");
  return join(process.env.XDG_DATA_HOME || join(homedir(), ".local", "share"), "Hearth");
}

export function localPath(file) {
  return join(dataDir(), file);
}

export function client(username = "hearth", password) {
  const auth = username
    ? {
        username,
        password: password ?? JSON.parse(readFileSync(localPath("mongo.json"), "utf8")).app,
      }
    : undefined;
  const port = Number(process.env.HEARTH_MONGO_PORT || 27018);
  return new MongoClient(`mongodb://127.0.0.1:${port}/hearth`, {
    auth,
    authSource: username === "manager" ? "admin" : "hearth",
    directConnection: true,
    serverSelectionTimeoutMS: 4000,
    maxPoolSize: 10,
    ignoreUndefined: true,
  });
}
