/** Options for {@link createGame}. Only `parent` is required. */
export interface GameOptions {
  /** The DOM element, or its id, that the game canvas is mounted into. */
  parent: string | HTMLElement;
  /** Logical width in game pixels. Defaults to {@link DEFAULT_GAME_WIDTH}. */
  width?: number;
  /** Logical height in game pixels. Defaults to {@link DEFAULT_GAME_HEIGHT}. */
  height?: number;
  /** Background color as `#rrggbb`. Defaults to {@link DEFAULT_BACKGROUND_COLOR}. */
  backgroundColor?: string;
  /** Text shown in the middle of the blank scene. Defaults to `"Sparkplay"`. */
  title?: string;
}

export interface ResolvedGameOptions {
  parent: string | HTMLElement;
  width: number;
  height: number;
  backgroundColor: string;
  title: string;
}

/** Default logical size: 9:16 portrait, phone first. The canvas scales to fit the screen. */
export const DEFAULT_GAME_WIDTH = 720;
export const DEFAULT_GAME_HEIGHT = 1280;
export const DEFAULT_BACKGROUND_COLOR = '#1b1a2e';
export const DEFAULT_TITLE = 'Sparkplay';

const MAX_DIMENSION = 4096;
const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;

function checkDimension(name: string, value: number): void {
  if (!Number.isInteger(value) || value <= 0 || value > MAX_DIMENSION) {
    throw new Error(
      `createGame: "${name}" must be a whole number between 1 and ${MAX_DIMENSION}, got ${String(value)}.`,
    );
  }
}

/** Fills in defaults and validates options. Throws an Error with a readable message if invalid. */
export function resolveGameOptions(options: GameOptions): ResolvedGameOptions {
  const resolved: ResolvedGameOptions = {
    parent: options.parent,
    width: options.width ?? DEFAULT_GAME_WIDTH,
    height: options.height ?? DEFAULT_GAME_HEIGHT,
    backgroundColor: options.backgroundColor ?? DEFAULT_BACKGROUND_COLOR,
    title: options.title ?? DEFAULT_TITLE,
  };

  if (typeof resolved.parent === 'string' && resolved.parent.trim() === '') {
    throw new Error('createGame: "parent" must be a non-empty element id or an HTMLElement.');
  }
  checkDimension('width', resolved.width);
  checkDimension('height', resolved.height);
  if (!HEX_COLOR.test(resolved.backgroundColor)) {
    throw new Error(
      `createGame: "backgroundColor" must look like "#1b1a2e", got "${resolved.backgroundColor}".`,
    );
  }
  return resolved;
}
