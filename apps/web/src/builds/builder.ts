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
  /** Models made for this game from the kid's ideas: the hero, a friend or a danger. */
  made?: MadeModel[];
  /** The world's look drawn from the kid's picture (backdrop and ground pictures). */
  look?: WorldArt;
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
}

export interface Builder {
  readonly name: 'fake' | 'real';
  build(job: BuildJob): Promise<BuildOutput>;
}
