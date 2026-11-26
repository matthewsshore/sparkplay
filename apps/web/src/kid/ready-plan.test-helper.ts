/**
 * For tests: a game plan made ready the way a kid does it in the talk-first journey. The kid says
 * their idea in two messages (Pixel's scripted stand-in fills the plan), taps a look, and picks a
 * picture of their hero and of their world (who you are and the world only count from a picture).
 */
import type { Db } from '@/db/client';
import type { Kid } from '@/family/family';
import { devPixelModel } from '@/pixel/dev-model';
import { chat, type Game } from './games';
import { answerGuided, setPicture } from './guided';

export async function readyByChat(
  db: Db,
  kid: Kid,
  game: Game,
  words: readonly string[] = ['a dragon that flies', 'collect stars and dodge clouds'],
): Promise<void> {
  for (const said of words) await chat(db, kid, game, said, devPixelModel());
  await answerGuided(
    db,
    kid,
    game,
    { kind: 'tap', step: 'style', card: 'cartoon' },
    devPixelModel(),
  );
  await setPicture(db, kid, game, 'hero', 'hero-1');
  await setPicture(db, kid, game, 'place', 'world-1');
}
