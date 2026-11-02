import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { gameManifestJsonSchema, gameSpecJsonSchema } from './json-schema.js';

const schemaDir = join(import.meta.dirname, '..', 'schema');
const read = (name: string): unknown => JSON.parse(readFileSync(join(schemaDir, name), 'utf8'));

// `pnpm --filter @sparkplay/spec schema` regenerates the checked-in files.
if (process.env.SPARK_WRITE_SCHEMAS === '1') {
  mkdirSync(schemaDir, { recursive: true });
  const write = (name: string, schema: unknown) =>
    writeFileSync(join(schemaDir, name), `${JSON.stringify(schema, null, 2)}\n`);
  write('game-manifest.schema.json', gameManifestJsonSchema());
  write('game-spec.schema.json', gameSpecJsonSchema());
}

describe('JSON Schema export', () => {
  it('describes the manifest, including behaviors and hooks', () => {
    const schema = gameManifestJsonSchema();
    const text = JSON.stringify(schema);
    expect(schema.title).toBe('Sparkplay Game Manifest');
    expect(text).toContain('"platformer"');
    expect(text).toContain('"defeatable"');
    expect(text).toContain('"additionalProperties":false');
  });

  it('checked-in schema files are up to date (run `pnpm --filter @sparkplay/spec schema`)', () => {
    expect(read('game-manifest.schema.json')).toEqual(gameManifestJsonSchema());
    expect(read('game-spec.schema.json')).toEqual(gameSpecJsonSchema());
  });
});
