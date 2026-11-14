import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { HomeView } from './home-view';
import { ReadAloud } from './read-aloud';
import { Icon, ICON_NAMES } from './icon';
import { KidButton } from './kid-button';
import { GameThumb, thumbInfo } from './game-thumb';
import { guButtonClass } from './gu/ui';
import { Chip, KidShell, ProgressBar, StatusBadge } from './kid/ui';

describe('KidButton', () => {
  it('shows the label next to a decorative icon', () => {
    const html = renderToStaticMarkup(<KidButton icon="plus" label="Make a game" />);
    expect(html).toMatch(/^<button type="button"/);
    expect(html).toContain('<span>Make a game</span>');
    expect(html).toContain('aria-hidden="true"');
  });

  it('is at least a 44px touch target, and main actions 56px', () => {
    for (const size of ['small', 'normal', 'large'] as const) {
      const html = renderToStaticMarkup(<KidButton icon="play" label="Play" size={size} />);
      expect(html).toContain('min-w-target-sm');
      expect(html).toMatch(/min-h-(target-sm|target|\[3\.25rem\])[\s"]/);
    }
    expect(renderToStaticMarkup(<KidButton label="Go" size="large" />)).toContain('min-h-target ');
  });

  it('can be text only (a label is always required)', () => {
    const html = renderToStaticMarkup(<KidButton label="Play again" variant="outline" wide />);
    expect(html).not.toContain('<svg');
    expect(html).toContain('w-full');
    expect(html).toContain('Play again');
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

  it('offers to switch player when a kid is picked', () => {
    const html = renderToStaticMarkup(<HomeView signedIn kids={[]} kid={kids[0]} />);
    expect(html).toContain('Switch player');
  });
});

describe('kid building blocks', () => {
  it('plan chips show done, missing and extra ideas', () => {
    expect(renderToStaticMarkup(<Chip tone="done">Hero: dragon</Chip>)).toContain('<svg');
    expect(renderToStaticMarkup(<Chip tone="missing">How you win: ?</Chip>)).toContain(
      'border-dashed',
    );
    expect(renderToStaticMarkup(<Chip tone="extra">Extra</Chip>)).toContain('bg-amber-bg');
  });

  it('status badges use plain words', () => {
    expect(renderToStaticMarkup(<StatusBadge status="launched" />)).toContain('Launched');
    expect(renderToStaticMarkup(<StatusBadge status="sneak-peek" />)).toContain('Sneak peek');
  });

  it('progress bars are readable by screen readers and clamp', () => {
    const html = renderToStaticMarkup(<ProgressBar value={7} max={5} label="Launches used" />);
    expect(html).toContain('role="progressbar"');
    expect(html).toContain('aria-label="Launches used"');
    expect(html).toContain('width:100%');
  });
});

describe('GameThumb', () => {
  it('draws the same game the same way, colored by movement and look', () => {
    const draft = {
      specVersion: 1 as const,
      core: {
        movement: { value: 'flying' as const, source: 'kid' as const, locked: false },
        hero: { look: { value: 'pink with wings', source: 'kid' as const, locked: false } },
      },
      flavor: {},
      notes: [],
    };
    const a = renderToStaticMarkup(<GameThumb info={thumbInfo(draft, 'g1')} />);
    expect(a).toBe(renderToStaticMarkup(<GameThumb info={thumbInfo(draft, 'g1')} />));
    expect(a).toContain('#24305e');
    expect(a).toContain('#ff8ccf');
    expect(a).toContain('aria-hidden="true"');
    expect(renderToStaticMarkup(<GameThumb info={thumbInfo(undefined, 'g2')} />)).toContain(
      '#2a2d4f',
    );
  });

  it('shows the real game when there is a cover picture', () => {
    const html = renderToStaticMarkup(
      <GameThumb info={{ seed: 'g1', image: '/bundles/a/b/cover.png' }} />,
    );
    expect(html).toContain('<img');
    expect(html).toContain('src="/bundles/a/b/cover.png"');
    expect(html).not.toContain('<svg');
  });
});

describe('grown-up building blocks', () => {
  it('pill buttons are 44px+ tall', () => {
    for (const v of ['solid', 'outline', 'plain', 'orange'] as const)
      expect(guButtonClass(v)).toContain('min-h-target-sm');
  });
});

describe('ReadAloud', () => {
  it('renders nothing on the server (it appears once the browser says speech works)', () => {
    expect(renderToStaticMarkup(<ReadAloud text="Hi!" />)).toBe('');
  });
});

describe('KidShell on computers', () => {
  it('has a sidebar nav on large screens and the bottom nav only on small ones', () => {
    const html = renderToStaticMarkup(<KidShell nav="games">x</KidShell>);
    expect(html).toMatch(/<aside class="[^"]*hidden[^"]*lg:flex/);
    expect(html).toMatch(/<nav aria-label="Main" class="[^"]*sticky bottom-0[^"]*lg:hidden/);
    expect(html).toContain('lg:max-w-[1180px]');
  });

  it('can be narrow, and has no sidebar before a kid is picked', () => {
    const html = renderToStaticMarkup(
      <KidShell width="narrow" sideNav={false}>
        x
      </KidShell>,
    );
    expect(html).not.toContain('<aside');
    expect(html).toContain('lg:max-w-[760px]');
  });
});
