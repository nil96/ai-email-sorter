import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // SPEED MODE FOR 24H CHALLENGE - NO OPTIMIZATIONS
  typescript: {
    ignoreBuildErrors: true, // Skip type checking
  },
  images: {
    unoptimized: true, // Skip image optimization
  },
  experimental: {
    optimizeCss: false, // No CSS optimization
  },
  // Disable static optimization that causes issues
  staticPageGenerationTimeout: 1000,
  compiler: {
    removeConsole: false, // Keep console logs
  },
  // Make build behave more like dev
  poweredByHeader: false,
  generateEtags: false,
};

export default nextConfig;
