import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { HomeView } from './home-view';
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

describe('HomeView', () => {
  const kids = [
    { id: 'a', name: 'Ari' },
    { id: 'b', name: 'Bo' },
  ];

  it('asks a grown-up to sign in when nobody is signed in', () => {
    const html = renderToStaticMarkup(<HomeView signedIn={false} kids={[]} kid={undefined} />);
    expect(html).toContain('Ask a grown-up to sign in');
    expect(html).toContain('href="/parent"');
    expect(html).not.toContain('Make a game');
  });

  it("asks who's playing when a family is signed in", () => {
    const html = renderToStaticMarkup(<HomeView signedIn kids={kids} kid={undefined} />);
    expect(html).toContain('Who&#x27;s playing?');
    expect(html).toContain('Ari');
    expect(html).toContain('Bo');
  });

  it('asks a grown-up to add a kid when the family has none', () => {
    const html = renderToStaticMarkup(<HomeView signedIn kids={[]} kid={undefined} />);
    expect(html).toContain('add you in the Grown-ups area');
  });

  it('greets the picked kid and offers to make a game or see their games', () => {
    const html = renderToStaticMarkup(<HomeView signedIn kids={[]} kid={kids[0]} />);
    expect(html).toContain('Hi Ari!');
    expect(html).toContain('Make a game');
    expect(html).toContain('href="/games"');
    expect(html).toContain('Switch player');
  });
});
