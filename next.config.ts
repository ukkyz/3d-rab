import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // better-sqlite3 adalah native module: jangan di-bundle, biarkan dimuat
  // langsung oleh Node.js saat runtime.
  serverExternalPackages: ["better-sqlite3"],
};

export default nextConfig;
