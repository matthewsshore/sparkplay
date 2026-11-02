import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import Home from '../app/page';
import { Icon, ICON_NAMES } from './icon';
import { KidButton } from './kid-button';

describe('KidButton', () => {
  it('shows the label next to a decorative icon', () => {
    const html = renderToStaticMarkup(<KidButton icon="plus" label="Make a game" />);
    expect(html).toMatch(/^<button type="button"/);
    expect(html).toContain('<span>Make a game</span>');
    expect(html).toContain('aria-hidden="true"');
  });

  it('is at least a full touch target in both sizes', () => {
    for (const size of ['normal', 'large'] as const) {
      const html = renderToStaticMarkup(<KidButton icon="play" label="Play" size={size} />);
      expect(html).toContain('min-w-target');
      expect(html).toMatch(/min-h-target(-lg)?\b/);
    }
  });

  it('renders a link when given an href', () => {
    const html = renderToStaticMarkup(<KidButton href="/games" icon="play" label="My games" />);
    expect(html).toMatch(/^<a [^>]*href="\/games"/);
  });
});

describe('Icon', () => {
  it('every icon is hidden from screen readers', () => {
    for (const name of ICON_NAMES)
      expect(renderToStaticMarkup(<Icon name={name} />)).toContain('aria-hidden="true"');
  });
});

describe('Home', () => {
  it('offers to make a game, see my games, and a grown-ups area', () => {
    const html = renderToStaticMarkup(<Home />);
    expect(html).toContain('Make a game');
    expect(html).toContain('href="/games"');
    expect(html).toContain('href="/parent"');
  });
});
