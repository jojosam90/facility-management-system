import type { NextConfig } from "next";

/** Keep in step with SHOW_OLD_VERSIONS in src/lib/v2.ts. */
const SHOW_OLD_VERSIONS = false;

const nextConfig: NextConfig = {
  async redirects() {
    if (SHOW_OLD_VERSIONS) return [];
    // Versions 1.0 and 2.0 are hidden: send old links to version 3.0.
    return ["/v1", "/v1/:path*", "/v2", "/v2/:path*", "/versions"].map((source) => ({ source, destination: "/", permanent: false }));
  },
  cacheComponents: true,
  devIndicators: false,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
