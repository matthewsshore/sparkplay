/** Server components and server actions only (next/headers fails elsewhere). */
import { cookies } from 'next/headers';
import { getDb } from '@/db/client';
import { devAuth, type Auth } from './auth';

/** The app's auth for this request (server components and server actions only). */
export async function getAuth(): Promise<Auth> {
  return devAuth(await getDb(), await cookies());
}
