import type { NextConfig } from 'next';

const config: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  // The build screen asks how a build is going every couple of seconds; logging each request
  // buried the build runner's own progress lines in the server log.
  logging: { incomingRequests: { ignore: [/^\/api\/builds\//] } },
  // PGlite loads its WebAssembly and data files at runtime; don't bundle it.
  // The build pipeline (coder agent, QA, Playwright, Vite) runs from its built packages at
  // runtime, only for real builds.
  serverExternalPackages: [
    '@electric-sql/pglite',
    '@sparkplay/coder-agent',
    '@sparkplay/qa',
    '@sparkplay/model',
    'playwright',
    'vite',
  ],
};

export default config;
