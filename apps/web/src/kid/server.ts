/** Server-only helpers for the kid's screens. */
import { redirect } from 'next/navigation';
import { getAuth } from '@/auth/server';
import { getDb } from '@/db/client';
import type { Kid } from '@/family/family';
import { getGame, type Game } from './games';

/** The kid playing on this device, or back to the start screen. */
export async function requireKid(): Promise<Kid> {
  const kid = await (await getAuth()).kid();
  if (!kid) redirect('/');
  return kid;
}

/** One of the kid's games, or back to their games. */
export async function requireGame(gameId: string): Promise<{ kid: Kid; game: Game }> {
  const kid = await requireKid();
  const game = await getGame(await getDb(), kid, gameId);
  if (!game) redirect('/games');
  return { kid, game };
}
