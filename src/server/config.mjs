import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { parseEnv } from "node:util";

export function dataDir() {
  if (process.env.HEARTH_DATA_DIR) return process.env.HEARTH_DATA_DIR;
  if (process.platform === "win32") return join(process.env.LOCALAPPDATA, "Hearth");
  if (process.platform === "darwin") return join(homedir(), "Library", "Application Support", "Hearth");
  return join(process.env.XDG_DATA_HOME || join(homedir(), ".local", "share"), "Hearth");
}

export function localPath(file) {
  return join(dataDir(), file);
}

// Keep site credentials scoped to the active data directory. Process overrides win.
export function loadSiteEnv() {
  const path = localPath("site.env");
  if (!existsSync(path)) return;
  const env = parseEnv(readFileSync(path, "utf8"));
  for (const key of [
    "HEARTH_ORIGIN", "GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET",
    "SMTP_HOST", "SMTP_PORT", "SMTP_USER", "SMTP_PASSWORD", "SMTP_FROM",
  ]) {
    if (env[key] !== undefined) process.env[key] ??= env[key];
  }
}
