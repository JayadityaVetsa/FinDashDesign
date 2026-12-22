import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: false,
  experimental: { cpus: 3 },
};

export default nextConfig;
