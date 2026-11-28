import type { NextConfig } from "next";

const isPages = process.env.GITHUB_PAGES === "true";
const repoName = process.env.GITHUB_REPOSITORY?.split("/")[1] || "sleigh-the-trails";
const basePath = isPages ? `/${repoName}` : "";

const nextConfig: NextConfig = {
  output: isPages ? "export" : undefined,
  trailingSlash: isPages,
  basePath: basePath || undefined,
  assetPrefix: basePath || undefined,
  images: { unoptimized: isPages },
  env: {
    NEXT_PUBLIC_BASE_PATH: basePath,
  },
  serverExternalPackages: ["@electric-sql/pglite", "pg"],
  outputFileTracingIncludes: {
    "/": ["./migrations/**/*"],
    "/api/**/*": ["./migrations/**/*"],
  },
};

export default nextConfig;
