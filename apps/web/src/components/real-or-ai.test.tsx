import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { REAL_OR_AI, type RealOrAiPicture } from '@/kid/real-or-ai-pictures';
import { RealOrAi, ROUND, roundOrder } from './real-or-ai';

const fake = (n: number, answer: 'real' | 'ai'): RealOrAiPicture[] =>
  Array.from({ length: n }, (_, i) => ({
    id: `${answer}-${i}`,
    answer,
    alt: 'x',
    clue: { young: 'y', old: 'o' },
  }));

describe('Real photo or made by AI?', () => {
  it('has a picture file, words for screen readers and both clues for every picture', () => {
    for (const p of REAL_OR_AI) {
      expect(existsSync(join(import.meta.dirname, '../../public/real-or-ai', `${p.id}.jpg`))).toBe(
        true,
      );
      expect(p.alt).not.toBe('');
      expect(p.clue.young.length).toBeLessThan(p.clue.old.length + 1);
      expect(p.clue.young.split(' ').length).toBeLessThanOrEqual(14);
    }
    expect(new Set(REAL_OR_AI.map((p) => p.id)).size).toBe(REAL_OR_AI.length);
  });

  it('credits every real photo, as its licence asks', () => {
    for (const p of REAL_OR_AI.filter((x) => x.answer === 'real'))
      expect(p.credit).toMatch(/(CC|Public domain)/);
  });

  it('plays rounds of six, half real and half AI, the same order for the same game', () => {
    const pictures = [...fake(12, 'real'), ...fake(12, 'ai')];
    const order = roundOrder('game-1', pictures);
    expect(order).toHaveLength(24);
    for (let i = 0; i < order.length; i += ROUND) {
      const round = order.slice(i, i + ROUND);
      expect(round.filter((p) => p.answer === 'real')).toHaveLength(ROUND / 2);
    }
    expect(roundOrder('game-1', pictures)).toEqual(order);
    expect(roundOrder('game-2', pictures).map((p) => p.id)).not.toEqual(order.map((p) => p.id));
    expect(new Set(order.map((p) => p.id)).size).toBe(24);
  });

  it('asks about the first picture with two big buttons', () => {
    const html = renderToStaticMarkup(<RealOrAi seed="g1" young />);
    expect(html).toContain('Real photo or made by AI?');
    expect(html).toContain('1 of 6');
    expect(html).toContain('>Real photo</button>');
    expect(html).toContain('>Made by AI</button>');
    expect(html).toMatch(/<img[^>]*src="\/real-or-ai\/[a-z0-9-]+\.jpg"/);
  });
});
