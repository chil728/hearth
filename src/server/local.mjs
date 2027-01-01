import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { parseEnv } from "node:util";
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

// The website, supervisor and maintenance commands share one choice per data directory.
// An isolated test or restore directory must never inherit the live Atlas credentials.
export function usesAtlas() {
  const path = localPath("database.json");
  if (!existsSync(path) && !existsSync(localPath("atlas.env"))) return false;
  const { provider } = JSON.parse(readFileSync(path, "utf8").replace(/^\uFEFF/, ""));
  if (provider !== "atlas" && provider !== "local") throw new Error("Invalid database provider");
  return provider === "atlas";
}

export function isAtlasClient(mongo) {
  const { srvHost, hosts } = mongo.options;
  const endpoints = srvHost ? [srvHost] : hosts.map(({ host }) => host);
  return endpoints.length > 0 && endpoints.every((host) => host?.endsWith(".mongodb.net"));
}

export function client() {
  if (!usesAtlas()) return localClient();
  const { MONGODB_URI } = parseEnv(readFileSync(localPath("atlas.env"), "utf8"));
  if (!MONGODB_URI) throw new Error("Missing MONGODB_URI in atlas.env");
  const mongo = new MongoClient(MONGODB_URI, {
    serverSelectionTimeoutMS: 12000,
    maxPoolSize: 10,
    ignoreUndefined: true,
  });
  // The driver implements tlsAllowInvalidHostnames with a custom checkServerIdentity.
  const { dbName, tls, rejectUnauthorized, checkServerIdentity } = mongo.options;
  if (
    dbName !== "hearth" ||
    !tls ||
    rejectUnauthorized === false ||
    checkServerIdentity !== undefined ||
    !isAtlasClient(mongo)
  ) {
    throw new Error("Expected an Atlas TLS connection to the hearth database");
  }
  return mongo;
}

export function localClient(username = "hearth", password) {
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
