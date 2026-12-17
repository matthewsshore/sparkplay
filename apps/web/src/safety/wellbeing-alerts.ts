/**
 * Wellbeing flags need a person fast (TASKS.md, roadmap G-3). When Pixel flags something a kid
 * said about their safety or wellbeing ("my dad hits me", "I want to hurt myself"), the
 * trust-and-safety owner is alerted at once:
 *
 * - Always: a red alert at the top of every admin page until each flag is marked reviewed
 *   (`WellbeingBanner`, read with `unreviewedWellbeingFlags`), and a `[wellbeing]` line in the
 *   server log.
 * - Only when `SPARKPLAY_WELLBEING_EMAIL=on`: an email to `SPARKPLAY_WELLBEING_EMAIL_TO`, sent
 *   through an HTTP email API (`SPARKPLAY_WELLBEING_EMAIL_URL`, with `SPARKPLAY_WELLBEING_EMAIL_TOKEN`
 *   as its bearer token and `SPARKPLAY_WELLBEING_EMAIL_FROM` as the sender). Off by default.
 *
 * The parent is never alerted: the parent may be the problem, and what parents see waits for the
 * privacy lawyer (roadmap gate G6). Recipients come only from the setting, never from the
 * family. The email carries no words the kid said, no names and no game title: only that a flag
 * is waiting, the kid's age, and where to read it in the admin. Sending never blocks or breaks the
 * kid's turn.
 */
import { and, count, eq, isNull, min } from 'drizzle-orm';
import type { Db } from '@/db/client';
import { safetyEvents } from '@/db/schema';
import { singleton } from '@/singleton';

/** Pixel's safety event kind for a wellbeing disclosure (`SafetyEvent.kind`). */
export const WELLBEING_KIND = 'flag';

/** Where the owners read wellbeing flags. */
export const WELLBEING_ADMIN_PATH = '/admin/safety?kind=flag';

type Env = Record<string, string | undefined>;

export interface WellbeingEmailSettings {
  on: boolean;
  to: string[];
  url?: string | undefined;
  token?: string | undefined;
  from?: string | undefined;
}

/** The email hook's settings. Off unless `SPARKPLAY_WELLBEING_EMAIL` is exactly `on`. */
export function wellbeingEmailSettings(env: Env = process.env): WellbeingEmailSettings {
  return {
    on: env.SPARKPLAY_WELLBEING_EMAIL?.trim().toLowerCase() === 'on',
    to: (env.SPARKPLAY_WELLBEING_EMAIL_TO ?? '')
      .split(',')
      .map((e) => e.trim())
      .filter((e) => /^[^\s@]+@[^\s@]+$/.test(e)),
    url: env.SPARKPLAY_WELLBEING_EMAIL_URL?.trim() || undefined,
    token: env.SPARKPLAY_WELLBEING_EMAIL_TOKEN?.trim() || undefined,
    from: env.SPARKPLAY_WELLBEING_EMAIL_FROM?.trim() || undefined,
  };
}

export interface AlertEmail {
  to: string[];
  from?: string;
  subject: string;
  text: string;
}

/** The alert email: no kid's words, names or game title, so nothing about the child leaves. */
export function wellbeingEmail(flags: number, kidAge: number): Omit<AlertEmail, 'to' | 'from'> {
  const what = flags === 1 ? 'A wellbeing flag needs' : `${flags} wellbeing flags need`;
  return {
    subject: `Sparkplay: ${what} a person now`,
    text: [
      `${what} a person now.`,
      '',
      `Pixel flagged something a kid (age ${kidAge}) said about their safety or wellbeing.`,
      `Read it in the Sparkplay admin under Moderation (${WELLBEING_ADMIN_PATH}) and mark it reviewed when it has been handled.`,
      '',
      'This email holds no details on purpose. The parent has not been told: decide what happens next, as the trust and safety rules say (AGENTS.md).',
    ].join('\n'),
  };
}

export type SendEmail = (email: AlertEmail) => Promise<void>;

/**
 * Sends through an HTTP email API: a JSON POST of `{ from, to, subject, text }` with a bearer
 * token (the shape Resend's and similar APIs take). Fails on a non-2xx answer or after 10 s.
 */
export function httpEmailSender(
  url: string,
  token?: string,
  fetchImpl: typeof fetch = fetch,
): SendEmail {
  return async (email) => {
    const response = await fetchImpl(url, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        ...(token && { authorization: `Bearer ${token}` }),
      },
      body: JSON.stringify(email),
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) throw new Error(`email API answered ${response.status}`);
  };
}

export type AlertOutcome = 'none' | 'admin-only' | 'emailed' | 'email-not-set-up' | 'email-failed';

export interface AlertOptions {
  env?: Env;
  /** Replaces the HTTP sender (tests). */
  send?: SendEmail;
  log?: Pick<Console, 'log' | 'error'>;
}

/**
 * Alerts the trust-and-safety owner about new safety events that are wellbeing flags. Never
 * throws. The admin alert needs nothing here: it reads the stored, unreviewed flags.
 */
export async function alertWellbeing(
  events: readonly { kind: string }[],
  context: { kidAge: number },
  options: AlertOptions = {},
): Promise<AlertOutcome> {
  const flags = events.filter((e) => e.kind === WELLBEING_KIND).length;
  if (flags === 0) return 'none';
  const log = options.log ?? console;
  log.log(
    `[wellbeing] ${flags} new flag(s), kid age ${context.kidAge}: see ${WELLBEING_ADMIN_PATH}`,
  );
  const settings = wellbeingEmailSettings(options.env);
  if (!settings.on) return 'admin-only';
  const send = options.send ?? (settings.url && httpEmailSender(settings.url, settings.token));
  if (!send || settings.to.length === 0) {
    log.error(
      '[wellbeing] SPARKPLAY_WELLBEING_EMAIL is on but SPARKPLAY_WELLBEING_EMAIL_TO or SPARKPLAY_WELLBEING_EMAIL_URL is missing: no email sent',
    );
    return 'email-not-set-up';
  }
  try {
    await send({
      to: settings.to,
      ...(settings.from && { from: settings.from }),
      ...wellbeingEmail(flags, context.kidAge),
    });
    log.log(`[wellbeing] alert emailed to ${settings.to.length} recipient(s)`);
    return 'emailed';
  } catch (error) {
    log.error(`[wellbeing] alert email failed: ${(error as Error).message}`);
    return 'email-failed';
  }
}

const inFlight = singleton('wellbeing-alerts', () => new Set<Promise<AlertOutcome>>());

/**
 * Starts `alertWellbeing` without making the kid wait for it (saving a conversation calls this
 * after its safety events are stored).
 */
export function alertWellbeingInBackground(
  events: readonly { kind: string }[],
  context: { kidAge: number },
  options?: AlertOptions,
): void {
  if (!events.some((e) => e.kind === WELLBEING_KIND)) return;
  const run = alertWellbeing(events, context, options);
  inFlight.add(run);
  void run.finally(() => inFlight.delete(run));
}

/** Waits for alerts started in the background (tests). */
export async function settleWellbeingAlerts(): Promise<AlertOutcome[]> {
  return Promise.all([...inFlight]);
}

/** Wellbeing flags not yet marked reviewed, and when the oldest arrived (the admin alert). */
export async function unreviewedWellbeingFlags(
  db: Db,
): Promise<{ count: number; oldest: Date | null }> {
  const [row] = await db
    .select({ n: count(), oldest: min(safetyEvents.createdAt) })
    .from(safetyEvents)
    .where(and(eq(safetyEvents.kind, WELLBEING_KIND), isNull(safetyEvents.reviewedAt)));
  return { count: row?.n ?? 0, oldest: row?.oldest ?? null };
}
