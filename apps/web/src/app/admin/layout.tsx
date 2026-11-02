import Link from 'next/link';
import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { requireAdmin } from '@/admin/server';

export const metadata: Metadata = { title: 'Admin · Sparkplay', robots: { index: false } };
export const dynamic = 'force-dynamic';

const NAV = [
  ['/admin', 'Overview'],
  ['/admin/builds', 'Builds'],
  ['/admin/safety', 'Safety'],
  ['/admin/prompts', 'Pixel prompts'],
  ['/admin/prompts/classifier', 'Edit classifier'],
] as const;

export default async function AdminLayout({ children }: { children: ReactNode }) {
  await requireAdmin();
  return (
    <div className="mx-auto flex min-h-dvh max-w-6xl flex-col gap-6 px-4 py-6 text-base sm:px-8">
      <nav className="flex flex-wrap items-center gap-2" aria-label="Admin">
        <span className="mr-4 font-display text-xl font-bold">Sparkplay admin</span>
        {NAV.map(([href, label]) => (
          <Link
            key={href}
            href={href}
            className="flex min-h-target items-center rounded-button px-4 hover:bg-surface"
          >
            {label}
          </Link>
        ))}
      </nav>
      {children}
    </div>
  );
}
