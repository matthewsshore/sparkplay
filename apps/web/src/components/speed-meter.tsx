'use client';
/**
 * How fast the app feels on the kid's device, network included (`tap` and `page-load` activity
 * events, in the kid-test report): a page opening, and each form tap until the screen changed.
 *
 * Sits in the root layout. A tap is answered when the page's address changes (a redirect to
 * another page), or when the layout is rendered again on the same page (each server render brings
 * a new `mark`; Next keeps the layout when only the page below changes). The tap waiting is kept
 * outside React, so it survives the page underneath being swapped. A tap the page answers itself
 * (the journey's cards) calls `tapStarted` and `tapAnswered`.
 */
import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { sendActivity } from '@/activity/client';
import { routeOf } from '@/perf/route';
import { tapName } from '@/perf/tap';

/** A tap with no new screen after this long is dropped (an error kept the same page). */
const GIVE_UP_MS = 120_000;

let waiting: { at: number; what: string; route: string; path: string; mark: string } | undefined;
let currentMark = '';
let loadSent = false;

/**
 * A tap the page answers itself, without a form sent to the server (a journey card): starts its
 * clock. `what` is made the same way as a form's (`tapName`).
 */
export function tapStarted(what: string, at = performance.now()): void {
  waiting = {
    at,
    what,
    route: routeOf(window.location.pathname),
    path: window.location.pathname,
    mark: currentMark,
  };
}

/** The page drew its own answer to the tap: counted when the new screen is painted. */
export function tapAnswered(): void {
  const tap = waiting;
  if (!tap) return;
  waiting = undefined;
  requestAnimationFrame(() => {
    const ms = Math.round(performance.now() - tap.at);
    if (ms < GIVE_UP_MS) sendActivity('tap', { ms, what: tap.what, route: tap.route });
  });
}

export function SpeedMeter({ mark }: { mark: string }) {
  const pathname = usePathname();
  useEffect(() => {
    const onSubmit = (e: SubmitEvent) => {
      const form = e.target;
      if (!(form instanceof HTMLFormElement)) return;
      const submitter = e.submitter as HTMLButtonElement | null;
      const fields = Array.from(form.elements).flatMap((el) =>
        el instanceof HTMLInputElement ? [{ name: el.name, value: el.value, type: el.type }] : [],
      );
      waiting = {
        at: performance.now(),
        what: tapName(fields, submitter, form.dataset.testid),
        route: routeOf(window.location.pathname),
        path: window.location.pathname,
        mark: currentMark,
      };
    };
    // Capture: before React's own handler runs the server action.
    document.addEventListener('submit', onSubmit, true);
    return () => document.removeEventListener('submit', onSubmit, true);
  }, []);

  useEffect(() => {
    currentMark = mark;
    const tap = waiting;
    if (!tap || (tap.mark === mark && tap.path === pathname)) return;
    waiting = undefined;
    // Counted when the new screen is painted, not just rendered.
    requestAnimationFrame(() => {
      const ms = Math.round(performance.now() - tap.at);
      if (ms < GIVE_UP_MS) sendActivity('tap', { ms, what: tap.what, route: tap.route });
    });
  }, [mark, pathname]);

  useEffect(() => {
    if (loadSent) return;
    loadSent = true;
    const send = () => {
      const nav = performance.getEntriesByType('navigation')[0] as
        PerformanceNavigationTiming | undefined;
      if (!nav) return;
      sendActivity('page-load', {
        route: routeOf(window.location.pathname),
        ttfb: Math.round(nav.responseStart),
        ready: Math.round(nav.domContentLoadedEventEnd),
        load: Math.round(nav.loadEventEnd),
      });
    };
    if (document.readyState === 'complete') setTimeout(send, 0);
    else window.addEventListener('load', () => setTimeout(send, 0), { once: true });
  }, []);

  return null;
}
