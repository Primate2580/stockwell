import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // argon2 and the pg driver are native/Node-only; keep them out of the bundler.
  serverExternalPackages: ["argon2", "pg"],
  poweredByHeader: false,
  // Product images (2 MB) and CSV imports (1 MB) are sent through server actions.
  experimental: { serverActions: { bodySizeLimit: "3mb" } },
  async headers() {
    const headers = [
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "X-Frame-Options", value: "DENY" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      // The camera is used by the POS barcode scanner; nothing else needs sensors.
      { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=()" },
      ...(process.env.NODE_ENV === "production" ? [{ key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" }] : []),
    ];
    return [{ source: "/:path*", headers }];
  },
};

export default nextConfig;
