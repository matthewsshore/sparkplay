/** The kid-test report as a Markdown file (admins only). */
import { notFound } from 'next/navigation';
import { isAdmin } from '@/admin/admin';
import { reportSince } from '@/admin/report-since';
import { testReport } from '@/admin/test-report';
import { getAuth } from '@/auth/server';
import { getDb } from '@/db/client';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const parent = await (await getAuth()).parent();
  if (!parent || !isAdmin(parent.email)) notFound();
  const since = reportSince(new URL(request.url).searchParams.get('since'));
  const markdown = await testReport(await getDb(), since);
  const name = `sparkplay-test-${since.toISOString().slice(0, 10)}.md`;
  return new Response(markdown, {
    headers: {
      'Content-Type': 'text/markdown; charset=utf-8',
      'Content-Disposition': `attachment; filename="${name}"`,
      'Cache-Control': 'no-store',
    },
  });
}
