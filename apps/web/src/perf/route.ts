/**
 * A request's route for speed logs: the path without its query (which can hold a kid's words,
 * like `?say=`), with ids replaced by `:id` so the same page groups together.
 */
const ID = /^(?:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|[0-9a-f]{16,}|\d+)$/i;

export function routeOf(url: string): string {
  const path = url.split(/[?#]/, 1)[0] || '/';
  return (
    path
      .split('/')
      .map((part) => (ID.test(part) ? ':id' : part))
      .join('/')
      .slice(0, 120) || '/'
  );
}
