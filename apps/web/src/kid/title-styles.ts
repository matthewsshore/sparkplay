/** The title card's lettering and data, safe to use in the browser (`title-card.ts` has the rest). */

/** The lettering a kid can pick; the fonts are the app's own, so nothing new loads. */
export const TITLE_STYLES = ['bubbly', 'blocky', 'sparkly', 'wobbly'] as const;
export type TitleStyle = (typeof TITLE_STYLES)[number];

export const TITLE_STYLE_LABELS: Record<TitleStyle, string> = {
  bubbly: 'Bubbly',
  blocky: 'Blocky',
  sparkly: 'Sparkly',
  wobbly: 'Wobbly',
};

export function isTitleStyle(value: unknown): value is TitleStyle {
  return (TITLE_STYLES as readonly unknown[]).includes(value);
}

/** The pictures on the card: the hero and the world the kid picked or made. */
export interface TitleArt {
  hero?: string;
  world?: string;
}

export interface TitleCardData {
  name: string;
  /** Null until the kid has named the game. */
  style: TitleStyle | null;
  art: TitleArt;
  ideas: string[];
}
