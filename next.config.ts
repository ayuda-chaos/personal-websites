import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  outputFileTracingIncludes: {
    "/api/companion": ["./ROBOT_MEMORY.md"],
  },
};

export default nextConfig;
