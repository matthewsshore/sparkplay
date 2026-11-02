import type { NextConfig } from 'next';

const config: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  // PGlite loads its WebAssembly and data files at runtime; don't bundle it.
  serverExternalPackages: ['@electric-sql/pglite'],
};

export default config;
