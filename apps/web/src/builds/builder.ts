/**
 * Builds behind an interface. A builder turns a Game Spec into a playable game folder:
 *
 * - `fakeBuilder`: instant, copies the closest hand-built reference game (dev and tests).
 * - `realBuilder`: the coder agent's build loop (coder -> sandboxed QA -> fix) and edit mode.
 *
 * The job runner (`runner.ts`) stores what a builder produces as a version of the game.
 */
import type { MadeModel, WorldArt } from '@sparkplay/coder-agent';
import type { GameDesign, GameManifest, GameSpec } from '@sparkplay/spec';

/** A build's art (`BuildJob.art`). Anything that failed to make is left out. */
export interface BuildArt {
  made?: MadeModel[];
  look?: WorldArt;
}

export type BuildKind = 'sneak-peek' | 'launch' | 'edit';

/** A game's source: what edit mode patches, and what a launch extends from a sneak peek. */
export interface GameSource {
  manifest: GameManifest;
  scripts?: string;
}

export type BuildStage =
  'queued' | 'designing' | 'building' | 'testing' | 'fixing' | 'polishing' | 'packing';

export interface BuildProgress {
  stage: BuildStage;
  /** Short words for the kid, e.g. "Testing your game". */
  message: string;
  attempt?: number;
}

export interface BuildJob {
  kind: BuildKind;
  spec: GameSpec;
  /** The Game Director's design to follow (sneak peeks and launches). */
  design?: GameDesign;
  /** Edit: the kid's request (personal information already removed). */
  request?: string;
  /** Edit: the current version. Launch: the approved sneak peek, if there was one. */
  base?: GameSource;
  /**
   * The game's art, still being made while the builder codes: models made from the kid's ideas
   * (the hero, a friend or a danger) and the world's look drawn from the kid's picture (backdrop,
   * ground and land). Builders wait for it only before QA, so coding and art run side by side.
   */
  art?: Promise<BuildArt>;
  /**
   * The background build of a rescued game's full idea (an edit): a few attempts, stopping as
   * soon as one fails the same way as the last (`builds/background.ts` caps what it spends).
   */
  background?: boolean;
  /** A work folder the builder may use; the runner removes it afterwards. */
  workDir: string;
  onProgress: (progress: BuildProgress) => void;
}

export interface BuildOutput {
  ok: boolean;
  /** A folder with the production build (index.html + assets) when ok. */
  bundleDir?: string;
  source?: GameSource;
  /** The QA agent's report (JSON). */
  qaReport?: unknown;
  attempts: number;
  costUsd: number;
  /** Why it failed, in words for the admin view. */
  error?: string;
  /** Set when the full idea kept failing and a simpler or template version passed instead. */
  rescue?: BuildRescue;
  /** Launches: the looks and picture-match scores of the game kids get. */
  looks?: BuildLooks;
}

/**
 * The scores of the game a launch delivers, from the build log: the looks judge's score (0-10),
 * the score before the build's one looks attempt when it had one, and, for a game set in a world
 * with a picture, how close it is to that picture (0-10) and why.
 */
export interface BuildLooks {
  looks?: number;
  looksBefore?: number;
  pictureMatch?: number;
  pictureMatchWhy?: string;
}

/**
 * How a game that kept failing QA was rescued (2026-11-27, Matt: never a failed build): a simpler
 * version of the failing part, or the kind's reference game dressed in the kid's hero and world.
 * Either way it passed QA; the kid is told plainly what was made simpler.
 */
export interface BuildRescue {
  how: 'simpler' | 'template';
  /** For the kid: what was made simpler. */
  note: string;
  /** The QA failures the full idea kept failing with (for spotting patterns across games). */
  failedWith: string[];
}

/** The error a waiting background build gets when the kid's own change replaces it. */
export const REPLACED_BY_KID = "Replaced by the kid's change.";

export interface Builder {
  readonly name: 'fake' | 'real';
  build(job: BuildJob): Promise<BuildOutput>;
}
