/**
 * What a build delivered, read from its attempts (the build log): the attempt whose game kids
 * get, its looks and picture-match scores. Light (types only), so the web server can read a
 * build's scores without loading the coder agent.
 */
import type { AttemptLog } from './build-loop.js';
import type { LooksFacts } from './looks.js';

/** A build's attempts (an edit's too: they aren't judged on looks, so they have no scores). */
type Attempt = Pick<AttemptLog, 'attempt' | 'keptEarlier'> & {
  request: string;
  qa?: Pick<NonNullable<AttemptLog['qa']>, 'pass' | 'looks' | 'pictureMatch'>;
};
interface Attempts {
  attempts: readonly Attempt[];
}

export interface DeliveredLooks {
  score: number;
  notes: string[];
  facts: LooksFacts;
}

export interface DeliveredMatch {
  score: number;
  why: string;
}

/**
 * The attempt whose game a build delivers: the last one, unless a looks attempt was rejected
 * (then the working attempt before it).
 */
export function deliveredAttempt<A extends Attempt>(r: { attempts: readonly A[] }): A | undefined {
  const last = r.attempts.at(-1);
  return last?.keptEarlier ? [...r.attempts.slice(0, -1)].reverse().find((a) => a.qa?.pass) : last;
}

/** The looks of the game a build delivers. */
export function deliveredLooks(r: Attempts): DeliveredLooks | undefined {
  return deliveredAttempt(r)?.qa?.looks;
}

/** How close the game a build delivers is to its world's picture, when it was judged. */
export function deliveredPictureMatch(r: Attempts): DeliveredMatch | undefined {
  const match = deliveredAttempt(r)?.qa?.pictureMatch;
  return match && { score: match.overall, why: match.why };
}

/**
 * The scores of the game a build delivers, for reports: its looks (0-10), the looks before the
 * build's looks attempt when it had one, and how close it is to its world's picture (0-10).
 */
export interface DeliveredScores {
  looks?: number;
  looksBefore?: number;
  pictureMatch?: number;
  pictureMatchWhy?: string;
}

export function deliveredScores(r: Attempts): DeliveredScores {
  const looks = deliveredLooks(r);
  const match = deliveredPictureMatch(r);
  const tried = r.attempts.findIndex((a) => a.request === 'improve-looks');
  const before = tried > 0 ? r.attempts[tried - 1]?.qa?.looks?.score : undefined;
  return {
    ...(looks && { looks: looks.score }),
    ...(before !== undefined && { looksBefore: before }),
    ...(match && { pictureMatch: match.score, pictureMatchWhy: match.why }),
  };
}
