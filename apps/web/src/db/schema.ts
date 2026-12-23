/**
 * The web app's database (Drizzle). Postgres in production; PGlite (Postgres in WebAssembly)
 * for dev and tests, so everything runs with no database server.
 *
 * Personal data stays minimal: a parent's email (for sign-in later), a kid's first name or
 * nickname and age. Nothing personal goes into specs, conversations or games (Pixel removes
 * it), and safety events say what kind of thing was removed, never the thing itself.
 *
 * After changing this file run `pnpm --filter @sparkplay/web db:generate` and commit the
 * migration in `drizzle/`.
 */
import { sql } from 'drizzle-orm';
import {
  type AnyPgColumn,
  boolean,
  check,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  real,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import type { GameDesign, GameSpec, GameSpecDraft } from '@sparkplay/spec';
import type { BuildLooks, BuildRescue } from '@/builds/builder';

const id = () => uuid('id').primaryKey().defaultRandom();
const createdAt = () => timestamp('created_at', { withTimezone: true }).notNull().defaultNow();

export const gameStatus = pgEnum('game_status', ['draft', 'sneak-peek', 'launched', 'archived']);
/** Sneak peek: a short slice to try; launch: the full game; edit: a change after launch. */
export const buildKind = pgEnum('build_kind', ['sneak-peek', 'launch', 'edit']);
/** How a version came to be: a build of one of the kinds above, or going back to an earlier one. */
export const versionKind = pgEnum('version_kind', ['sneak-peek', 'launch', 'edit', 'restore']);
export const buildStatus = pgEnum('build_status', ['queued', 'running', 'passed', 'failed']);
/** Design: shaping the game before launch; edit: changes after launch. */
export const conversationPhase = pgEnum('conversation_phase', ['design', 'edit']);

export const parents = pgTable('parents', {
  id: id(),
  email: text('email').notNull().unique(),
  displayName: text('display_name').notNull(),
  /** Set once verifiable parental consent is given (stubbed in dev). */
  consentAt: timestamp('consent_at', { withTimezone: true }),
  /** When on, a kid's launch waits for the parent's OK (stub of the approvals flow). */
  approveLaunches: boolean('approve_launches').notNull().default(false),
  createdAt: createdAt(),
});

export const kids = pgTable(
  'kids',
  {
    id: id(),
    parentId: uuid('parent_id')
      .notNull()
      .references(() => parents.id, { onDelete: 'cascade' }),
    /** First name or nickname, shown only inside the family's account. */
    name: text('name').notNull(),
    /** The age the parent entered; Pixel adapts its tone to it. */
    age: integer('age').notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    check('kids_age_range', sql`${t.age} between 5 and 12`),
    index('kids_parent_idx').on(t.parentId),
  ],
);

export const games = pgTable(
  'games',
  {
    id: id(),
    kidId: uuid('kid_id')
      .notNull()
      .references(() => kids.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    /** The lettering on the game's title card, once the kid named it (`TITLE_STYLES`). */
    titleStyle: text('title_style'),
    status: gameStatus('status').notNull().default('draft'),
    /** The spec at launch: the locked core, and what edit drift is measured against. */
    launchSpec: jsonb('launch_spec').$type<GameSpec>(),
    /** Set while a launch waits for a grown-up's OK. */
    launchRequestedAt: timestamp('launch_requested_at', { withTimezone: true }),
    /** Set when this game was started from another game's "start a new game" redirect. */
    startedFrom: uuid('started_from').references((): AnyPgColumn => games.id, {
      onDelete: 'set null',
    }),
    createdAt: createdAt(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('games_kid_idx').on(t.kidId)],
);

export const builds = pgTable(
  'builds',
  {
    id: id(),
    gameId: uuid('game_id')
      .notNull()
      .references(() => games.id, { onDelete: 'cascade' }),
    kind: buildKind('kind').notNull(),
    status: buildStatus('status').notNull().default('queued'),
    spec: jsonb('spec').$type<GameSpec>().notNull(),
    /** The Game Director's design the builder follows (none when it couldn't design). */
    design: jsonb('design').$type<GameDesign>(),
    /** For edits: the kid's request (personal information removed). */
    request: text('request'),
    /** The QA agent's JSON report. */
    qaReport: jsonb('qa_report'),
    /**
     * How a launch that kept failing QA was rescued (a simpler version, or the kind's reference
     * game in the kid's hero and world), with what the kid is told.
     */
    rescue: jsonb('rescue').$type<BuildRescue>(),
    /** Launches: the looks and picture-match scores of the game kids got (from the build log). */
    looks: jsonb('looks').$type<BuildLooks>(),
    /** A rescued game's full idea, tried again in the background (capped; `builds/background.ts`). */
    background: boolean('background').notNull().default(false),
    attempts: integer('attempts').notNull().default(0),
    costUsd: real('cost_usd').notNull().default(0),
    error: text('error'),
    createdAt: createdAt(),
    startedAt: timestamp('started_at', { withTimezone: true }),
    finishedAt: timestamp('finished_at', { withTimezone: true }),
  },
  (t) => [
    index('builds_game_idx').on(t.gameId),
    index('builds_status_idx').on(t.status),
    // One build at a time per game.
    uniqueIndex('builds_one_active_per_game')
      .on(t.gameId)
      .where(sql`${t.status} in ('queued', 'running')`),
  ],
);

/** Each passing sneak peek, launch or edit is a version; undo goes back to an earlier one. */
export const versions = pgTable(
  'versions',
  {
    id: id(),
    gameId: uuid('game_id')
      .notNull()
      .references(() => games.id, { onDelete: 'cascade' }),
    number: integer('number').notNull(),
    kind: versionKind('kind').notNull(),
    /** For a restore: the number of the version it brought back. */
    restoredFrom: integer('restored_from'),
    spec: jsonb('spec').$type<GameSpec>().notNull(),
    buildId: uuid('build_id').references(() => builds.id, { onDelete: 'set null' }),
    /** Where the built bundle lives (a storage key, not a URL on the app's origin). */
    bundleKey: text('bundle_key').notNull(),
    createdAt: createdAt(),
  },
  (t) => [unique('versions_game_number').on(t.gameId, t.number)],
);

export const conversations = pgTable(
  'conversations',
  {
    id: id(),
    gameId: uuid('game_id')
      .notNull()
      .references(() => games.id, { onDelete: 'cascade' }),
    phase: conversationPhase('phase').notNull(),
    /** Pixel's state (`PixelState` or `EditState`); personal information already removed. */
    state: jsonb('state').notNull(),
    /** The spec draft, kept beside the state for listing and admin views. */
    draft: jsonb('draft').$type<GameSpecDraft>(),
    /** The Pixel prompt version used for the latest turn (null: the built-in prompt). */
    promptVersion: integer('prompt_version'),
    /** What Pixel's model calls in this conversation cost (US dollars). */
    costUsd: real('cost_usd').notNull().default(0),
    createdAt: createdAt(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [unique('conversations_game_phase').on(t.gameId, t.phase)],
);

export const safetyEvents = pgTable(
  'safety_events',
  {
    id: id(),
    kidId: uuid('kid_id')
      .notNull()
      .references(() => kids.id, { onDelete: 'cascade' }),
    gameId: uuid('game_id').references(() => games.id, { onDelete: 'set null' }),
    conversationId: uuid('conversation_id').references(() => conversations.id, {
      onDelete: 'set null',
    }),
    /** personal-info, redirect, refuse, flag or model-error (Pixel's `SafetyEvent.kind`). */
    kind: text('kind').notNull(),
    detail: text('detail').notNull(),
    turn: integer('turn'),
    reviewedAt: timestamp('reviewed_at', { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [
    index('safety_events_unreviewed_idx')
      .on(t.createdAt)
      .where(sql`${t.reviewedAt} is null`),
  ],
);

/**
 * What happened while kids used the app, for reviewing tests and fixing problems: game runs
 * starting and ending (score, level, seconds), errors inside games and in the app, and voice
 * input (what the speech recognizer heard, cleaned of personal information like chat). Never
 * personal information.
 */
export const activityEvents = pgTable(
  'activity_events',
  {
    id: id(),
    kidId: uuid('kid_id').references(() => kids.id, { onDelete: 'cascade' }),
    gameId: uuid('game_id').references(() => games.id, { onDelete: 'set null' }),
    /** What happened: a game run, an error, voice input, speed (`ACTIVITY_KINDS`). */
    kind: text('kind').notNull(),
    data: jsonb('data').$type<Record<string, unknown>>().notNull().default({}),
    createdAt: createdAt(),
  },
  (t) => [index('activity_events_created_idx').on(t.createdAt)],
);

/**
 * Versions of an agent's prompt, edited in the admin prompt workbench. At most one version per
 * agent is active; with none active, the agent uses the prompt in code.
 */
export const promptVersions = pgTable(
  'prompt_versions',
  {
    id: id(),
    /** Which agent: `pixel` for now. */
    agent: text('agent').notNull(),
    number: integer('number').notNull(),
    /** The prompt as data (`PixelPrompt` for Pixel). */
    prompt: jsonb('prompt').notNull(),
    note: text('note').notNull().default(''),
    /** The admin who saved it (email). */
    createdBy: text('created_by').notNull(),
    active: boolean('active').notNull().default(false),
    createdAt: createdAt(),
  },
  (t) => [
    unique('prompt_versions_agent_number').on(t.agent, t.number),
    uniqueIndex('prompt_versions_one_active')
      .on(t.agent)
      .where(sql`${t.active}`),
  ],
);

/** Simulator runs of a prompt version: summary metrics and per-persona results. */
export const promptRuns = pgTable(
  'prompt_runs',
  {
    id: id(),
    promptVersionId: uuid('prompt_version_id')
      .notNull()
      .references(() => promptVersions.id, { onDelete: 'cascade' }),
    /** `dev` (scripted model) or `real` (Claude). */
    model: text('model').notNull(),
    /** `SimSummary` from the Pixel simulator. */
    summary: jsonb('summary').notNull(),
    /** Per-persona outcomes (id, expected, outcome, turns). */
    results: jsonb('results').notNull(),
    costUsd: real('cost_usd').notNull().default(0),
    createdAt: createdAt(),
  },
  (t) => [index('prompt_runs_version_idx').on(t.promptVersionId)],
);

export const allowanceRequestStatus = pgEnum('allowance_request_status', [
  'pending',
  'granted',
  'declined',
]);

/**
 * A kid asking a grown-up for more launches this month ("Out of games: ask a grown-up"). A
 * granted request adds `extra` launches for its month. Billing will hang off this later.
 */
export const allowanceRequests = pgTable(
  'allowance_requests',
  {
    id: id(),
    kidId: uuid('kid_id')
      .notNull()
      .references(() => kids.id, { onDelete: 'cascade' }),
    /** The game the kid wanted to launch. */
    gameId: uuid('game_id').references(() => games.id, { onDelete: 'set null' }),
    /** `YYYY-MM` (UTC): the month the extra launches are for. */
    month: text('month').notNull(),
    status: allowanceRequestStatus('status').notNull().default('pending'),
    extra: integer('extra').notNull().default(0),
    createdAt: createdAt(),
    decidedAt: timestamp('decided_at', { withTimezone: true }),
  },
  (t) => [
    index('allowance_requests_kid_idx').on(t.kidId),
    // One open request per kid at a time.
    uniqueIndex('allowance_requests_one_pending')
      .on(t.kidId)
      .where(sql`${t.status} = 'pending'`),
  ],
);

/**
 * Where a world is in its journey (picture-first worlds): answering cards, looking at pictures
 * (drawing them, then choosing or asking for a change), building, ready to play, or failed.
 */
export const worldStatus = pgEnum('world_status', [
  'cards',
  'drawing',
  'pictures',
  'building',
  'ready',
  'failed',
]);

/**
 * A kid's world (Stage 4): the guided cards' answers, the changes asked for in picture rounds,
 * the rounds themselves, and once built the world description and its bundle (served like a
 * game's, under `<world id>/<build id>`).
 */
export const worlds = pgTable(
  'worlds',
  {
    id: id(),
    kidId: uuid('kid_id')
      .notNull()
      .references(() => kids.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    status: worldStatus('status').notNull().default('cards'),
    /** The world cards' answers (`WorldAnswers` in @sparkplay/pixel). */
    answers: jsonb('answers').$type<Record<string, unknown>>().notNull().default({}),
    /** Changes asked for in picture rounds, in the kid's words or a button's label. */
    changes: jsonb('changes').$type<string[]>().notNull().default([]),
    /** The picture rounds (`PictureRounds` in @sparkplay/pixel). */
    rounds: jsonb('rounds')
      .$type<{ rounds: unknown[]; chosen?: string }>()
      .notNull()
      .default({ rounds: [] }),
    /** The world as built (`World` in @sparkplay/spec). */
    world: jsonb('world').$type<Record<string, unknown>>(),
    /** The build whose bundle plays this world. */
    buildId: uuid('build_id'),
    error: text('error'),
    createdAt: createdAt(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('worlds_kid_idx').on(t.kidId)],
);

/**
 * Model spend that has no dated home of its own: each Pixel turn, Game Director round, picture
 * round or world look (OpenAI pictures and their checks), and prompt workbench test (US dollars).
 * Builds and simulator runs keep their cost on their own rows. `/admin` and the chief of staff's
 * brief add them up per month against the budget (`@sparkplay/agents` `spend.ts`).
 */
export const modelSpend = pgTable(
  'model_spend',
  {
    id: id(),
    /** `LOGGED_SOURCES` in `@sparkplay/agents`: pixel, director, pictures, workbench. */
    source: text('source').notNull(),
    usd: real('usd').notNull(),
    gameId: uuid('game_id').references(() => games.id, { onDelete: 'set null' }),
    createdAt: createdAt(),
  },
  (t) => [index('model_spend_created_idx').on(t.createdAt)],
);

/**
 * 3D maker credits used (Ludo, Tripo), one row per finished job: credits, not dollars, so they are
 * kept apart from `model_spend` and shown next to it (`@sparkplay/agents` `spend.ts`).
 */
export const makerCredits = pgTable(
  'maker_credits',
  {
    id: id(),
    /** `MAKERS` in `@sparkplay/agents`: ludo or tripo. */
    maker: text('maker').notNull(),
    credits: real('credits').notNull(),
    createdAt: createdAt(),
  },
  (t) => [index('maker_credits_created_idx').on(t.createdAt)],
);
