import { hostname, networkInterfaces } from "node:os";
import type { NextConfig } from "next";
import { PHASE_DEVELOPMENT_SERVER, PHASE_PRODUCTION_SERVER } from "next/constants";
import { loadSiteEnv } from "./src/server/config.mjs";

const localIPv4s = Object.values(networkInterfaces())
  .flat()
  .filter((info): info is NonNullable<typeof info> => Boolean(info && info.family === "IPv4"))
  .map((info) => info.address);

const host = hostname();

const nextConfig: NextConfig = {
  devIndicators: false,
  experimental: { authInterrupts: true },
  allowedDevOrigins: Array.from(new Set(["127.0.0.1", host, `${host}.local`, ...localIPv4s])),
};

export default function config(phase: string): NextConfig {
  if (phase === PHASE_PRODUCTION_SERVER || phase === PHASE_DEVELOPMENT_SERVER) loadSiteEnv();
  return nextConfig;
}
