/** @type {import('next').NextConfig} */
const nextConfig = {
  transpilePackages: ["@medora/ai", "@medora/core", "@medora/db", "@medora/shared"],
  // The workspace packages use NodeNext-style ".js" import specifiers in their
  // barrels (e.g. db/index.ts -> "./client/index.js") but ship as raw .ts via
  // transpilePackages (their exports point at ./index.ts, no build step), so the
  // bundler must map a ".js" specifier onto the ".ts" source. Without this, every
  // page touching @medora/db failed with "Can't resolve './client/index.js'".
  //
  // Next 16 defaults to Turbopack, which resolves this natively; the empty
  // turbopack config opts in explicitly so the webpack block below doesn't make
  // Next abort with a config-conflict error. The webpack extensionAlias is kept
  // for `next build --webpack` runs, where the same mapping must be declared.
  turbopack: {},
  webpack: (config) => {
    config.resolve.extensionAlias = {
      ...(config.resolve.extensionAlias ?? {}),
      ".js": [".ts", ".tsx", ".js"],
      ".mjs": [".mts", ".mjs"],
    };
    return config;
  },
};

export default nextConfig;
