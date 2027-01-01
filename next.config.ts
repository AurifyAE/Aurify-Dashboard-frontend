import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // Self-contained server bundle (.next/standalone) with only the packages it needs,
  // so the 1 GB production server never has to run `npm ci` or `next build`.
  output: 'standalone',
};

export default nextConfig;
