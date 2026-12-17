import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { requireAdmin } from '@/admin/server';
import { AdminNav } from '@/components/gu/admin-nav';
import { WellbeingBanner } from '@/components/gu/wellbeing-banner';

export const metadata: Metadata = { title: 'Admin · Sparkplay', robots: { index: false } };
export const dynamic = 'force-dynamic';

/** Screen 11 (docs/design): the admin console's frame, a dark sidebar and a light page. */
export default async function AdminLayout({ children }: { children: ReactNode }) {
  await requireAdmin();
  return (
    <div className="theme-gu flex min-h-dvh flex-col bg-[#eef1f8] lg:flex-row">
      <aside className="flex shrink-0 flex-col gap-4 bg-gu-side p-4 lg:w-56 lg:gap-6 lg:p-5">
        <p className="font-gu-display text-xl font-semibold text-white">Sparkplay Admin</p>
        <AdminNav />
      </aside>
      <div className="min-w-0 flex-1 p-4 sm:p-6 lg:p-8">
        <WellbeingBanner />
        {children}
      </div>
    </div>
  );
}
