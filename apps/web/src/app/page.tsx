import { redirect } from 'next/navigation';
import { getAuth } from '@/auth/server';
import { HomeView } from '@/components/home-view';
import { getDb } from '@/db/client';
import { listKids } from '@/family/family';

export const dynamic = 'force-dynamic';

/** Start screen: welcome, who's playing, or the picked kid's home. */
export default async function Home() {
  const auth = await getAuth();
  const parent = await auth.parent();
  const kid = parent ? await auth.kid() : undefined;
  if (kid) redirect('/games');
  const kids = parent && !kid ? await listKids(await getDb(), parent.id) : [];
  return <HomeView signedIn={!!parent} kids={kids} kid={kid} />;
}
