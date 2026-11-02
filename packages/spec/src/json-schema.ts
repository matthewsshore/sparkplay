/**
 * JSON Schemas for the Game Spec and Game Manifest, for tools and models that take JSON Schema
 * (e.g. structured output). They describe the shape only: cross-reference checks (ids that
 * must exist, the player spawned once, ...) still need `validateGameManifest`.
 */
import { z } from 'zod';
import { ManifestShapeSchema } from './game-manifest.js';
import { GameSpecSchema } from './game-spec.js';

export function gameManifestJsonSchema(): Record<string, unknown> {
  return {
    ...z.toJSONSchema(ManifestShapeSchema, { target: 'draft-2020-12', io: 'input' }),
    title: 'Sparkplay Game Manifest',
    description:
      'Shape of a Sparkplay game manifest. Also run validateGameManifest for cross-reference checks.',
  };
}

export function gameSpecJsonSchema(): Record<string, unknown> {
  return {
    ...z.toJSONSchema(GameSpecSchema, { target: 'draft-2020-12', io: 'input' }),
    title: 'Sparkplay Game Spec',
  };
}
