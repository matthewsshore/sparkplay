/** Response headers for built game files (see app/bundles/[...path]/route.ts). */
export function bundleHeaders(type: string): Record<string, string> {
  return {
    'Content-Type': type,
    'Cache-Control': 'public, max-age=31536000, immutable',
    'Access-Control-Allow-Origin': '*',
    'Cross-Origin-Resource-Policy': 'cross-origin',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
    ...(type.startsWith('text/html') && {
      'Content-Security-Policy': 'sandbox allow-scripts',
    }),
  };
}
