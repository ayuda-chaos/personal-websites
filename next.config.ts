import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  turbopack: {
    root: process.cwd(),
  },
  async headers() {
    return [
      {
        source: "/:asset(models|textures|env|geo)/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=86400, stale-while-revalidate=604800",
          },
        ],
      },
    ];
  },
  outputFileTracingIncludes: {
    "/api/companion": ["./ROBOT_MEMORY.md"],
  },
};

export default nextConfig;
