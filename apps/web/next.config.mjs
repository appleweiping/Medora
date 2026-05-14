/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: ["@medora/ai", "@medora/core", "@medora/db", "@medora/shared"],
};

export default nextConfig;
