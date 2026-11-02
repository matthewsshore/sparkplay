'use client';
import { useEffect } from 'react';

/** Scrolls the newest chat message into view when the conversation grows. */
export function ScrollToLatest({ count }: { count: number }) {
  useEffect(() => {
    document.getElementById('latest')?.scrollIntoView({ block: 'end' });
  }, [count]);
  return null;
}
