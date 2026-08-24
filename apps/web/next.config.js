/** @type {import('next').NextConfig} */
const nextConfig = {
  output: "standalone",
  experimental: {
    externalDir: true, // Needed to import from ../packages/shared-types
  }
};

export default nextConfig;
