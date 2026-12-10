/// <reference path="../spark-window.d.ts" />
/**
 * Plays one of the design's promises in plain code inside the game page (through
 * `window.__spark`), the way `run-scenario.ts` plays the rule check. Self-contained (Playwright
 * sends the source to the page): no imports or outside helpers.
 *
 * A promise fails only when it was seen broken: the hero touched the thing and nothing the
 * promise says happened. When it can't be tried (the thing never appears, the hero can't move,
 * the game ended first) the result is `null`, "couldn't check", never a failure: QA guessing
 * wrong about a game is what this replaces.
 */
import type { InputLogEntry } from '@sparkplay/sdk/headless';

/** What the page needs to play one promise (`promiseRunInput` builds it from the manifest). */
export interface PromiseRunInput {
  text: string;
  check:
    | { type: 'collect'; thing: string; points?: number | undefined }
    | { type: 'touch'; thing: string; effect: 'lose-life' | 'slowed' | 'stopped' | 'pushed' }
    | { type: 'stomp'; thing: string }
    | { type: 'follows'; thing: string }
    | { type: 'lose-all-lives' };
  seed: number;
  /** Longest wait for a copy of the thing to appear (seconds). */
  waitSeconds: number;
  /** Side-view games (jumping, running, flying): distances to a follower are measured across. */
  sideView: boolean;
  /**
   * The thing is solid (a wall, a crate): the hero can't stand on it, so how it slows, stops or
   * pushes the hero can't be tried by putting the hero there.
   */
  solid: boolean;
  /** Tap-to-move games are steered with the finger (a held pointer ahead of the hero). */
  pointerSteer: boolean;
  /** How far to move away from a thing that follows (its chase range allows). */
  awayPx: number;
  /** For `lose-all-lives`: the things that cost a life. */
  hurts: string[];
  /** The level the thing first appears in (0 = the first; `firstLevel` in `promises.ts`). */
  level: number;
  /**
   * For a thing that first appears in a later level: how QA's rule check won the levels before
   * it (seed 1), replayed at every start so the check begins where the thing is.
   */
  route?: { steps: number; inputLog: InputLogEntry[] } | undefined;
}

export interface PromiseRunResult {
  /** true: kept; false: seen broken; null: couldn't check. */
  pass: boolean | null;
  message: string;
  seed: number;
  steps: number;
  inputLog: InputLogEntry[];
}

export function runPromise(input: PromiseRunInput): PromiseRunResult {
  const spark = window.__spark;
  const { check, seed } = input;
  const state = () => spark.getState();
  const result = (pass: boolean | null, message: string): PromiseRunResult => {
    spark.sendInput({});
    return { pass, message, seed, steps: state().step, inputLog: spark.getInputLog() };
  };
  const playing = () => state().status === 'playing';
  const start = () => {
    spark.setTimeScale(0);
    spark.restart(seed);
    spark.sendInput({});
    if (input.route) {
      // The same game, seed and inputs reach the same level (games are deterministic).
      const byStep = new Map(input.route.inputLog.map((e) => [e.step, e]));
      for (let n = 1; n <= input.route.steps && playing(); n++) {
        const entry = byStep.get(n);
        if (entry) {
          spark.sendInput({ actions: entry.actions, pointer: entry.pointer ?? null });
          if (entry.cheats?.invincible !== undefined)
            spark.setCheat('invincible', entry.cheats.invincible);
          if (entry.teleport) spark.teleport(entry.teleport.x, entry.teleport.y);
        }
        spark.step(1);
      }
      spark.sendInput({});
    }
    spark.setCheat('invincible', true);
    spark.step(1);
  };
  const hero = () => state().player;
  const byId = (id: number) => state().entities.find((e) => e.id === id);
  const nearest = (names: readonly string[]) => {
    const s = state();
    const p = s.player;
    return s.entities
      .filter((e) => names.includes(e.entity))
      .sort((a, b) =>
        p ? Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y) : 0,
      )[0];
  };
  /** Waits for a copy of one of `names` (spawned ones too); undefined if none came or it ended. */
  const waitFor = (names: readonly string[]) => {
    let copy = nearest(names);
    for (let n = 0; !copy && playing() && n < input.waitSeconds * 60; n += 6) {
      spark.step(6);
      copy = nearest(names);
    }
    return playing() ? copy : undefined;
  };
  /** Waits out the hurt grace (the start's or a lost life's), still invincible. */
  const waitGrace = () => {
    for (let n = 0; state().invulnerable && playing() && n < 300; n++) spark.step(1);
    return !state().invulnerable;
  };
  /**
   * Holds the hero on a copy of one of `names` (not invincible) for a second of contact, moving
   * with it, and waiting (invincible) for one to come back when they all go away, like panels
   * that blink off. Stops when a life is lost. Returns the frames of contact.
   */
  const CONTACT = 60;
  const touchFor = (names: readonly string[], first: { id: number }) => {
    const before = state().lives ?? 0;
    let id = first.id;
    let contact = 0;
    spark.setCheat('invincible', false);
    while (contact < CONTACT && (state().lives ?? 0) >= before && playing()) {
      let now = byId(id) ?? nearest(names);
      if (!now) {
        spark.setCheat('invincible', true);
        now = waitFor(names);
        spark.setCheat('invincible', false);
        if (!now) break;
      }
      if (now.id !== id || contact % 6 === 0) spark.teleport(now.x, now.y);
      id = now.id;
      spark.step(1);
      contact++;
    }
    spark.setCheat('invincible', true);
    return contact;
  };
  const thing = 'thing' in check ? check.thing : '';
  const levelWords = input.level > 0 ? ` of level ${input.level + 1} starting` : '';
  const noCopy = () =>
    result(
      null,
      `No ${thing} appeared within ${input.waitSeconds} s${levelWords}, so this couldn't be tried.`,
    );
  const ended = () => result(null, `The game ended ("${state().status}") before this was tried.`);
  const across = (a: { x: number; y: number }, b: { x: number; y: number }) =>
    input.sideView ? Math.abs(a.x - b.x) : Math.hypot(a.x - b.x, a.y - b.y);

  start();
  if (input.level > 0 && (state().sceneIndex !== input.level || !playing()))
    return result(
      null,
      `${thing ? `A ${thing}` : 'What costs a life'} first appears in level ${input.level + 1}, and replaying the way there ended in level ${state().sceneIndex + 1} ("${state().status}"), so this couldn't be tried.`,
    );
  if (!hero()) return result(null, "The game has no hero to move, so this couldn't be tried.");

  switch (check.type) {
    case 'collect': {
      const copy = waitFor([thing]);
      if (!copy) return playing() ? noCopy() : ended();
      const score = state().score;
      const had = state().collected[thing] ?? 0;
      spark.teleport(copy.x, copy.y);
      let taken = false;
      for (let n = 0; n < 60 && !taken; n++) {
        spark.step(1);
        taken = (state().collected[thing] ?? 0) > had || !byId(copy.id);
      }
      if (!taken)
        return result(
          false,
          `The hero touched a ${thing} and it wasn't collected (still there after 1 s).`,
        );
      if (check.points !== undefined) {
        // Points per copy, read when it's taken (a script may add them a few frames later);
        // more than one taken at once (a cluster) counts each.
        for (let n = 0; n < 10 && state().score === score; n++) spark.step(1);
        const taken = Math.max(1, (state().collected[thing] ?? 0) - had);
        const each = (state().score - score) / taken;
        if (each !== check.points)
          return result(
            false,
            `Collecting a ${thing} added ${each} to the score, not ${check.points} (${score} -> ${state().score} for ${taken}).`,
          );
      }
      return result(
        true,
        `Touching a ${thing} collects it${check.points ? ` for ${check.points} points` : ''}.`,
      );
    }

    case 'touch': {
      if (check.effect !== 'lose-life' && input.solid)
        return result(
          null,
          `A ${thing} is solid: the hero can't stand on one, so whether it ${check.effect === 'pushed' ? 'pushes' : check.effect === 'slowed' ? 'slows' : 'stops'} the hero couldn't be tried.`,
        );
      if (check.effect === 'slowed' || check.effect === 'stopped') {
        // How far the hero moves in a fifth of a second without the thing, then on it, along
        // one axis and both ways (the best of the two), so a wall or the edge on one side
        // doesn't pass for being slowed.
        const FRAMES = 12;
        const along = (action: string) => {
          const from = hero();
          if (!from) return 0;
          if (input.pointerSteer) {
            const dx = action === 'right' ? 1 : action === 'left' ? -1 : 0;
            const dy = action === 'down' ? 1 : action === 'up' ? -1 : 0;
            for (let n = 0; n < FRAMES; n++) {
              const h = hero() ?? from;
              const cam = state().camera;
              spark.sendInput({
                actions: ['primary'],
                pointer: { x: h.x + dx * 300 - cam.x, y: h.y + dy * 300 - cam.y },
              });
              spark.step(1);
            }
          } else {
            spark.sendInput({ actions: [action] });
            spark.step(FRAMES);
          }
          spark.sendInput({});
          const to = hero();
          if (!to) return 0;
          return Math.abs(action === 'left' || action === 'right' ? to.x - from.x : to.y - from.y);
        };
        const offThing = (action: string) => {
          start();
          spark.step(30);
          return along(action);
        };
        const onThing = (action: string) => {
          start();
          const copy = waitFor([thing]);
          if (!copy) return undefined;
          spark.teleport(copy.x, copy.y);
          spark.step(3);
          return along(action);
        };
        let pair: string[] = [];
        let free = 0;
        for (const ways of [
          ['right', 'left'],
          ['up', 'down'],
        ]) {
          free = Math.max(...ways.map(offThing));
          if (free >= 6) {
            pair = ways;
            break;
          }
        }
        if (pair.length === 0)
          return result(null, "The hero didn't move when steered, so this couldn't be tried.");
        const ons = pair.map(onThing);
        if (ons.some((d) => d === undefined)) return playing() ? noCopy() : ended();
        const on = Math.max(...(ons as number[]));
        const slowEnough =
          check.effect === 'stopped' ? on <= Math.max(4, free * 0.15) : on <= free * 0.75;
        const what = check.effect === 'stopped' ? 'stop' : 'slow';
        return slowEnough
          ? result(
              true,
              `On a ${thing} the hero moved ${on.toFixed(0)} px against ${free.toFixed(0)} px off it.`,
            )
          : result(
              false,
              `Touching a ${thing} didn't ${what} the hero: it moved ${on.toFixed(0)} px on it against ${free.toFixed(0)} px off it in the same time.`,
            );
      }
      if (check.effect === 'pushed') {
        // The hero's path for a second from on the thing, against its path from just beside
        // it (the closer of its two sides), so falling or running by itself isn't a push.
        const path = (dx: number | undefined) => {
          start();
          const copy = waitFor([thing]);
          if (!copy || !waitGrace()) return undefined;
          const now = byId(copy.id) ?? copy;
          const p = hero()!;
          const off = dx === undefined ? 0 : dx * (now.width / 2 + p.width / 2 + 40);
          spark.setCheat('invincible', false);
          spark.teleport(now.x + off, now.y);
          spark.step(1);
          const from = hero()!;
          const moves: { x: number; y: number }[] = [];
          for (let n = 0; n < 60 && hero(); n++) {
            spark.step(1);
            const h = hero()!;
            moves.push({ x: h.x - from.x, y: h.y - from.y });
          }
          spark.setCheat('invincible', true);
          return moves;
        };
        const on = path(undefined);
        const beside = [path(1), path(-1)].filter((m) => m !== undefined);
        if (!on || beside.length === 0) return playing() ? noCopy() : ended();
        const apart = (other: { x: number; y: number }[]) =>
          Math.max(
            0,
            ...on.map((m, i) => (other[i] ? Math.hypot(m.x - other[i].x, m.y - other[i].y) : 0)),
          );
        const push = Math.min(...beside.map(apart));
        return push >= 24
          ? result(true, `Touching a ${thing} pushed the hero ${push.toFixed(0)} px off its path.`)
          : result(
              false,
              `Touching a ${thing} didn't push the hero: its path in 1 s was within ${push.toFixed(0)} px of its path from beside it.`,
            );
      }
      // Costs a life.
      const copy = waitFor([thing]);
      if (!copy) return playing() ? noCopy() : ended();
      if (!waitGrace()) return ended();
      const lives = state().lives;
      if (lives === null)
        return result(false, `The game has no lives, so touching a ${thing} can't cost one.`);
      // Stay on it (it may move, or blink off and back) for a second of contact.
      const contact = touchFor([thing], copy);
      const after = state().lives ?? 0;
      if (after === lives && contact < CONTACT)
        return playing()
          ? result(
              null,
              `Every ${thing} went away while the hero was on one and none came back, so this couldn't be tried.`,
            )
          : ended();
      if (after === lives)
        return result(
          false,
          `The hero touched a ${thing} (not invincible, after the start grace) and still had ${lives} lives 1 s later.`,
        );
      if (after < lives - 1)
        return result(false, `Touching a ${thing} once cost ${lives - after} lives, not one.`);
      return result(true, `Touching a ${thing} costs a life (${lives} -> ${after}).`);
    }

    case 'stomp': {
      const copy = waitFor([thing]);
      if (!copy) return playing() ? noCopy() : ended();
      const p = hero()!;
      const had = state().defeated[thing] ?? 0;
      spark.teleport(copy.x, copy.y - copy.height / 2 - p.height / 2 - 24);
      spark.step(1);
      let gone = false;
      for (let n = 0; n < 90 && !gone && playing(); n++) {
        const now = byId(copy.id);
        const h = hero();
        // Keep above it while falling (it may walk away).
        if (now && h && h.y < now.y - now.height / 2) spark.teleport(now.x, h.y);
        spark.step(1);
        gone = !byId(copy.id) || (state().defeated[thing] ?? 0) > had;
      }
      return gone
        ? result(true, `Landing on a ${thing} from above removes it.`)
        : result(
            false,
            `The hero landed on a ${thing} from above and it wasn't removed (1.5 s later).`,
          );
    }

    case 'follows': {
      const copy = waitFor([thing]);
      if (!copy) return playing() ? noCopy() : ended();
      for (const side of [1, -1]) {
        spark.teleport(copy.x + side * input.awayPx, copy.y);
        spark.step(2);
        const it = byId(copy.id);
        if (!it || !hero()) return result(null, `The ${thing} went away before this was tried.`);
        const before = across(hero()!, it);
        if (before < input.awayPx / 2) continue; // A wall or the edge: try the other side.
        spark.step(120);
        const later = byId(copy.id);
        if (!later || !hero()) return result(null, `The ${thing} went away before this was tried.`);
        const after = across(hero()!, later);
        return after < before - 30
          ? result(
              true,
              `The ${thing} came ${(before - after).toFixed(0)} px nearer the hero in 2 s.`,
            )
          : result(
              false,
              `The hero stood ${before.toFixed(0)} px from a ${thing} for 2 s and it didn't come nearer (${after.toFixed(0)} px).`,
            );
      }
      return result(null, `The hero couldn't get away from the ${thing} to see it follow.`);
    }

    case 'lose-all-lives': {
      const lives = state().lives;
      if (lives === null) return result(false, 'The game has no lives to lose.');
      if (input.hurts.length === 0)
        return result(null, "Nothing in the game costs a life, so this couldn't be tried.");
      const end = state().step + 90 * 60;
      while (playing() && (state().lives ?? 0) > 0 && state().step < end) {
        const copy = waitFor(input.hurts);
        if (!copy)
          return playing()
            ? result(null, "Nothing that costs a life appeared, so this couldn't be tried.")
            : ended();
        if (!waitGrace()) break;
        const before = state().lives ?? 0;
        touchFor(input.hurts, copy);
        if ((state().lives ?? 0) >= before && playing())
          return result(
            null,
            "Touching what costs a life didn't cost one, so the last life couldn't be reached.",
          );
      }
      // The last life is gone: the game must end (game over), not carry on or restart itself.
      for (let n = 0; n < 120 && playing(); n++) spark.step(1);
      const s = state();
      if (s.status === 'lost') return result(true, `Losing all ${lives} lives ends the game.`);
      if (s.status === 'playing')
        return result(
          false,
          `After losing every life the game went on (lives ${String(s.lives)}, level ${s.sceneIndex + 1}) instead of ending.`,
        );
      return result(null, `The game ended "${s.status}" before the last life was lost.`);
    }
  }
}
