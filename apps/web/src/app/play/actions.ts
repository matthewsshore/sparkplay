'use server';
/** Server actions for launched games. Errors come back as `?error=`. */
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { getDb } from '@/db/client';
import { requireGame } from '@/kid/server';
import { restoreVersion } from '@/kid/versions';

const text = (form: FormData, name: string) => {
  const value = form.get(name);
  return typeof value === 'string' ? value : '';
};

const backToPlay = (gameId: string, error?: string): never => {
  revalidatePath(`/play/${gameId}`);
  redirect(`/play/${gameId}${error ? `?error=${encodeURIComponent(error)}` : ''}`);
};

export async function restoreAction(form: FormData) {
  const { game } = await requireGame(text(form, 'gameId'));
  const result = await restoreVersion(await getDb(), game, text(form, 'versionId'));
  backToPlay(game.id, result.error);
}
