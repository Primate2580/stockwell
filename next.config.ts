import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // argon2 and the pg driver are native/Node-only; keep them out of the bundler.
  serverExternalPackages: ["argon2", "pg"],
  poweredByHeader: false,
};

export default nextConfig;
