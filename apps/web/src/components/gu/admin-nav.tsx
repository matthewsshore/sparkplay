'use client';
/** The admin sidebar's links; the current section is highlighted. */
import Link from 'next/link';
import { usePathname } from 'next/navigation';

const NAV = [
  ['/admin', 'Overview'],
  ['/admin/builds', 'Builds and AI cost'],
  ['/admin/safety', 'Moderation'],
  ['/admin/prompts', 'Pixel prompts'],
  ['/admin/prompts/classifier', 'Edit classifier'],
  ['/admin/versions', 'Game versions'],
  ['/admin/report', 'Kid-test report'],
  ['/admin/looks', 'Looks benchmark'],
  ['/admin/agents', 'Company agents'],
] as const;

export function AdminNav() {
  const path = usePathname();
  const active = [...NAV]
    .sort((a, b) => b[0].length - a[0].length)
    .find(([href]) => path === href || path.startsWith(`${href}/`))?.[0];
  return (
    <nav aria-label="Admin" className="flex gap-1 overflow-x-auto lg:flex-col">
      {NAV.map(([href, label]) => (
        <Link
          key={href}
          href={href}
          aria-current={href === active ? 'page' : undefined}
          className={`flex min-h-target-sm shrink-0 items-center rounded-xl px-3 font-bold ${
            href === active ? 'bg-gu-blue text-white' : 'text-[#dfe3f3] hover:bg-white/10'
          }`}
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}
