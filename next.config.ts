import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  output: "standalone",
  /* the landing page and the portal have separate root layouts, so unmatched URLs need a global 404 */
  experimental: { globalNotFound: true },
  /* the result-card image reads its fonts and the logo from disk at runtime */
  outputFileTracingIncludes: {
    "/portal/matches/*/card": ["./assets/fonts/*.woff", "./public/sites/ssl/assets/ssl-logo.svg"],
  },
};

export default nextConfig;
