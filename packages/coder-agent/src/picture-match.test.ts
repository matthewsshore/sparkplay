import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { FakeModelClient } from '@sparkplay/model';
import { gamePicture, judgePictureMatch, parsePictureMatch } from './picture-match.js';
import { attachWorldLook } from './world-look.js';
import { GameManifestSchema } from '@sparkplay/spec';
import { readFileSync } from 'node:fs';
import { repoRoot } from './manual.js';

const temp = () => mkdtempSync(join(tmpdir(), 'match-'));

describe('the picture-match judge', () => {
  it('sends the picture first, then the frames, and reads the scores', async () => {
    const dir = temp();
    const file = (name: string) => {
      const f = join(dir, name);
      writeFileSync(f, name);
      return f;
    };
    const model = new FakeModelClient(
      () =>
        'Here you go: {"layout": 2, "things": 4, "style": 3, "colors": 5, "overall": 3, "why": "A flat box, not the island."}',
    );
    const match = await judgePictureMatch(model, file('picture.jpg'), [
      file('start.png'),
      file('playing.png'),
    ]);
    expect(match).toEqual({
      layout: 2,
      things: 4,
      style: 3,
      colors: 5,
      overall: 3,
      why: 'A flat box, not the island.',
    });
    const content = model.requests[0]!.messages[0]!.content as {
      type: string;
      mediaType?: string;
      data?: string;
    }[];
    expect(content.map((c) => c.mediaType ?? c.type)).toEqual([
      'text',
      'image/jpeg',
      'image/png',
      'image/png',
    ]);
    expect(Buffer.from(content[1]!.data!, 'base64').toString()).toBe('picture.jpg');
    await expect(judgePictureMatch(model, file('p.jpg'), [])).rejects.toThrow(/at least one/);
  });

  it('counts a missing or broken score as 0 and keeps scores within 0-10', () => {
    expect(parsePictureMatch('{"layout": 14, "overall": 6}')).toEqual({
      layout: 10,
      things: 0,
      style: 0,
      colors: 0,
      overall: 6,
      why: '',
    });
    expect(parsePictureMatch('no idea').overall).toBe(0);
  });

  it("keeps the picture a game was dressed from beside it (not in what's shipped)", () => {
    const dir = temp();
    const art = {
      backdrop: join(dir, 'b.jpg'),
      ground: join(dir, 'g.jpg'),
      picture: join(dir, 'world-1-2.png'),
    };
    for (const f of Object.values(art)) writeFileSync(f, 'x');
    const manifest = GameManifestSchema.parse(
      JSON.parse(
        readFileSync(join(repoRoot, 'games/reference/meadow-3d/src/manifest.json'), 'utf8'),
      ),
    );
    const game = join(dir, 'game');
    mkdirSync(game);
    expect(gamePicture(game)).toBeUndefined();
    attachWorldLook(manifest, game, art, {});
    expect(gamePicture(game)).toBe(join(game, 'look', 'picture.png'));
  });
});
