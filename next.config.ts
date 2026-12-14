import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // argon2 and the pg driver are native/Node-only; keep them out of the bundler.
  serverExternalPackages: ["argon2", "pg"],
  poweredByHeader: false,
  // Product images (2 MB) and CSV imports (1 MB) are sent through server actions.
  experimental: { serverActions: { bodySizeLimit: "3mb" } },
};

export default nextConfig;
