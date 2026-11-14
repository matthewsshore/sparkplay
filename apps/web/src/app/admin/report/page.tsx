import { reportSince } from '@/admin/report-since';
import { requireAdmin } from '@/admin/server';
import { testReport } from '@/admin/test-report';
import { getDb } from '@/db/client';

export const dynamic = 'force-dynamic';

/** The kid-test report: pick a start time, read it here, or download it to share. */
export default async function AdminReport({
  searchParams,
}: {
  searchParams: Promise<{ since?: string }>;
}) {
  await requireAdmin();
  const { since: raw } = await searchParams;
  const since = reportSince(raw);
  const markdown = await testReport(await getDb(), since);
  const local = new Date(since.getTime() - since.getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 16);
  return (
    <main className="flex flex-col gap-6">
      <h1 className="font-gu-display text-3xl font-bold">Kid-test report</h1>
      <p className="text-gu-muted">
        Everything since a time, kid by kid: chats, builds and waits, how they played, voice, errors
        and safety events. Kids are numbered and their names removed, so the file can be shared.
      </p>
      <form className="flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1 text-sm font-semibold">
          Since
          <input
            type="datetime-local"
            name="since"
            defaultValue={local}
            className="min-h-target rounded-button border border-gu-line bg-gu-card px-3"
          />
        </label>
        <button type="submit" className="min-h-target rounded-button bg-gu-card px-4 font-semibold">
          Show
        </button>
        <a
          href={`/admin/report/download?since=${encodeURIComponent(since.toISOString())}`}
          className="flex min-h-target items-center rounded-button bg-gu-blue px-4 font-semibold text-white"
          data-testid="download-report"
        >
          Download report
        </a>
      </form>
      <pre
        className="overflow-x-auto whitespace-pre-wrap rounded-card bg-gu-card p-5 text-sm"
        data-testid="report"
      >
        {markdown}
      </pre>
    </main>
  );
}
