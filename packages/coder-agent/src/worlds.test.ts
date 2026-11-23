import { describe, expect, it } from 'vitest';
import type { ModelLibrary } from './models.js';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { checkWorlds, generatedModel, partOf, resolveThing, worldsMarkdown } from './worlds.js';

const library: ModelLibrary = {
  packs: [
    {
      id: 'kit',
      catalog: {
        name: 'Kit',
        shared: [],
        models: [
          { id: 'crate', kinds: ['terrain'], words: ['crate', 'box', 'chair', 'table'] },
          { id: 'tree-large', kinds: ['terrain'], words: ['tree', 'oak'] },
          { id: 'tree-pine', kinds: ['terrain'], words: ['tree', 'pine'] },
        ],
      },
    },
  ],
};

describe('worlds extensibility test', () => {
  it('finds the model that is the thing itself, preferring more matching words', () => {
    expect(resolveThing('pine tree', library)).toEqual({ model: 'kit/tree-pine', real: true });
    expect(resolveThing('big tree', library)).toEqual({ model: 'kit/tree-large', real: true });
  });

  it('counts a model the catalog allows for games as a stand-in, not the real thing', () => {
    expect(resolveThing('chair', library)).toEqual({ model: 'kit/crate', real: false });
    expect(resolveThing('sofa', library)).toBeUndefined();
  });

  it('sorts things into the parts of a world', () => {
    expect(partOf('furniture beds')).toBe('furniture');
    expect(partOf('home sprout-cottage')).toBe('homes');
    expect(partOf('town/plaza')).toBe('places');
    expect(partOf('glade ground')).toBe('ground');
    expect(partOf('pets')).toBe('pets');
  });

  it('checks every benchmark world against the format and the real library', () => {
    const reports = checkWorlds();
    expect(reports[0]!.id).toBe('hometown');
    for (const r of reports) {
      expect(r.errors, r.id).toEqual([]);
      expect(r.coverage + r.standIn).toBeLessThanOrEqual(1);
    }
    const md = worldsMarkdown(reports, '2026-11-23');
    expect(md).toContain('| hometown |');
    expect(md).toContain("What the templates can't do");
  });
});

describe('picking the real model', () => {
  it('prefers a model named for the thing over one that only mentions it', () => {
    const lib: ModelLibrary = {
      packs: [
        {
          id: 'n',
          catalog: {
            name: 'N',
            shared: [],
            models: [
              { id: 'cliff-block-rock', kinds: ['terrain'], words: ['cliff', 'rock'] },
              { id: 'rock-large-a', kinds: ['hazard'], words: ['rock', 'boulder'] },
            ],
          },
        },
      ],
    };
    expect(resolveThing('rock', lib)).toEqual({ model: 'n/rock-large-a', real: true });
  });
});

describe('generated models in the extensibility test', () => {
  it('counts a generated model made for a thing as real art', () => {
    const dir = mkdtempSync(join(tmpdir(), 'gen-'));
    writeFileSync(join(dir, 'octopus.glb'), '');
    expect(generatedModel('octopus', dir)).toBe('octopus');
    expect(generatedModel('giant octopus', dir)).toBe('octopus');
    expect(generatedModel('sofa', dir)).toBeUndefined();
  });
});
