import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  serverExternalPackages: ["libsodium-wrappers", "libsodium"],
};

export default nextConfig;
