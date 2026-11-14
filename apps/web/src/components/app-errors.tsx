'use client';
/** Records errors in the app's own pages (not games) so problems in a test can be found later. */
import { useEffect } from 'react';
import { sendActivity } from '@/activity/client';

const MAX_PER_PAGE = 10;

export function AppErrors() {
  useEffect(() => {
    let sent = 0;
    const report = (message: string, stack?: string) => {
      if (sent++ >= MAX_PER_PAGE) return;
      sendActivity('app-error', {
        message: message.slice(0, 300),
        stack: stack?.slice(0, 400),
        path: window.location.pathname,
      });
    };
    const onError = (e: ErrorEvent) =>
      report(e.message || String(e.error), (e.error as Error | undefined)?.stack);
    const onRejection = (e: PromiseRejectionEvent) => {
      const reason = e.reason as { message?: string; stack?: string } | undefined;
      report(reason?.message ?? String(e.reason), reason?.stack);
    };
    window.addEventListener('error', onError);
    window.addEventListener('unhandledrejection', onRejection);
    return () => {
      window.removeEventListener('error', onError);
      window.removeEventListener('unhandledrejection', onRejection);
    };
  }, []);
  return null;
}
