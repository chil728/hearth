import { readFileSync } from "node:fs";
import { join } from "node:path";
import { MongoClient } from "mongodb";

export function localPath(file) {
  return join(process.env.HEARTH_DATA_DIR || join(process.env.LOCALAPPDATA, "Hearth"), file);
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
