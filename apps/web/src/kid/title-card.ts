/**
 * The game's title card (TASKS.md, "While the game builds"): while the game builds, the kid names
 * it (types, says or picks one of Pixel's ideas) and picks the lettering. The card shows the hero
 * and the world they already picked, so its colors always match the game; only the lettering is
 * theirs to choose. A hero they made is cut out of its picture's plain background. It shows on the build screen and when the game is ready.
 */
import { checkGameName, gameNameIdeas, HEROES, PLACES, type TextModel } from '@sparkplay/pixel';
import { eq } from 'drizzle-orm';
import type { Db } from '@/db/client';
import { games } from '@/db/schema';
import { getDesign, NEW_GAME_TITLE, type Game } from './games';
import { chosenPicture, heroCutout, readMade } from './made';
import { isTitleStyle, type TitleCardData } from './title-styles';

export {
  isTitleStyle,
  TITLE_STYLE_LABELS,
  TITLE_STYLES,
  type TitleArt,
  type TitleCardData,
  type TitleStyle,
} from './title-styles';

/** A card's picture (`model:pack/id`, `world:id`) as the file `pnpm cards` rendered for it. */
function cardFile(picture: string | undefined): string | undefined {
  if (picture?.startsWith('model:')) return `/cards/${picture.slice(6).replace('/', '--')}.png`;
  if (picture?.startsWith('world:')) return `/cards/world--${picture.slice(6)}.jpg`;
  return undefined;
}

/** Everything the title card needs, from the game, its plan and the pictures the kid picked. */
export async function titleCardFor(db: Db, game: Game): Promise<TitleCardData> {
  const design = await getDesign(db, game);
  const guided = design?.state.guided;
  const pick = (answer: unknown) =>
    answer && typeof answer === 'object' && 'pick' in answer
      ? (answer as { pick: string[] }).pick[0]
      : undefined;
  const heroCard = HEROES.find((h) => h.id === pick(guided?.hero));
  const placeCard = PLACES.find((p) => p.id === pick(guided?.place));
  const hero = (await heroCutout(game.id)) ?? cardFile(heroCard?.picture);
  const world = chosenPicture(readMade(game.id, 'world'))?.url ?? cardFile(placeCard?.picture);
  const draft = design?.state.draft;
  const named = game.title !== NEW_GAME_TITLE ? game.title : undefined;
  return {
    name: named ?? '',
    style: isTitleStyle(game.titleStyle) ? game.titleStyle : null,
    art: { ...(hero && { hero }), ...(world && { world }) },
    ideas: gameNameIdeas({
      title: named ?? draft?.flavor.title?.value,
      hero: draft?.core.hero?.role?.value,
      placeIn: placeCard?.in,
      place: draft?.flavor.setting?.value,
      collect: draft?.flavor.collectibles?.value[0]?.name,
    }),
  };
}

/**
 * Names the game. One of Pixel's ideas is used as it is; the kid's own name is checked first
 * (`checkName`; Pixel's model in the app). Returns an error for the kid, or nothing.
 */
export async function nameGame(
  db: Db,
  game: Game,
  input: { name: string; style: string },
  checkName: (name: string) => ReturnType<typeof checkGameName>,
): Promise<string | undefined> {
  if (!isTitleStyle(input.style)) return 'Pick the letters for your title!';
  const wanted = input.name.trim().replace(/\s+/g, ' ');
  if (wanted === '') return 'Give your game a name first!';
  const { ideas } = await titleCardFor(db, game);
  let name = ideas.find((idea) => idea.toLowerCase() === wanted.toLowerCase());
  if (!name) {
    const checked = await checkName(wanted);
    if (!checked.ok) return "Let's pick a different name. Try one of Pixel's ideas!";
    name = checked.name;
  }
  await db
    .update(games)
    .set({ title: name, titleStyle: input.style, updatedAt: new Date() })
    .where(eq(games.id, game.id));
  return undefined;
}

/** The scripted dev model can't judge names: in dev, every name without personal details is fine. */
const DEV_CHECK: TextModel = { generate: () => Promise.resolve({ text: '{"ok": true}' }) };

/** The check for a kid's own name: Pixel's model (Claude), or the dev stand-in. */
export function nameChecker(model: TextModel | 'dev') {
  return (name: string) => checkGameName(model === 'dev' ? DEV_CHECK : model, name);
}
