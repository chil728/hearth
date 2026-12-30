import { hostname, networkInterfaces } from "node:os";
import type { NextConfig } from "next";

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

export default nextConfig;
