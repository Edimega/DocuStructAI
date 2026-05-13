import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: [
    "@docustruct/core",
    "@docustruct/db",
    "@docustruct/storage",
    "@docustruct/ai"
  ],
  serverExternalPackages: [
    "pg",
    "bcryptjs",
    "ioredis",
    "bullmq"
  ]
};

export default nextConfig;
