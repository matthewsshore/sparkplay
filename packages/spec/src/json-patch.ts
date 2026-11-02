/**
 * A small JSON Patch (RFC 6902) implementation for edit mode: add, remove, replace, move, copy
 * and test. Patches apply to a copy; the input is never changed. Errors name the failing op.
 */

export type PatchOp =
  | { op: 'add' | 'replace' | 'test'; path: string; value: unknown }
  | { op: 'remove'; path: string }
  | { op: 'move' | 'copy'; from: string; path: string };

type Json = unknown;

/** Patches and documents are plain JSON (works without DOM or Node globals). */
const clone = <T>(value: T): T =>
  value === undefined ? value : (JSON.parse(JSON.stringify(value)) as T);
type Container = Record<string, Json> | Json[];

/** Splits a JSON Pointer ("/entities/star/size") into unescaped tokens. */
export function parsePointer(pointer: string): string[] {
  if (pointer === '') return [];
  if (!pointer.startsWith('/'))
    throw new Error(`"${pointer}" is not a JSON Pointer (start with /).`);
  return pointer
    .slice(1)
    .split('/')
    .map((t) => t.replace(/~1/g, '/').replace(/~0/g, '~'));
}

const isContainer = (v: Json): v is Container => typeof v === 'object' && v !== null;

function arrayIndex(arr: Json[], token: string, forAdd: boolean): number {
  if (forAdd && token === '-') return arr.length;
  if (!/^(0|[1-9]\d*)$/.test(token)) throw new Error(`"${token}" is not an array index.`);
  const i = Number(token);
  if (i > arr.length || (!forAdd && i === arr.length))
    throw new Error(`Index ${i} is past the end of the list (length ${arr.length}).`);
  return i;
}

/** The parent container and last token of a path. */
function locate(doc: Json, tokens: string[]): { parent: Container; key: string } {
  let node = doc;
  for (const token of tokens.slice(0, -1)) {
    if (!isContainer(node)) throw new Error(`Can't go into a ${typeof node} at "${token}".`);
    const next: Json = Array.isArray(node)
      ? node[arrayIndex(node, token, false)]
      : Object.hasOwn(node, token)
        ? node[token]
        : undefined;
    if (next === undefined) throw new Error(`"${token}" doesn't exist.`);
    node = next;
  }
  if (!isContainer(node)) throw new Error('The parent is not an object or a list.');
  return { parent: node, key: tokens[tokens.length - 1]! };
}

function get(doc: Json, pointer: string): Json {
  let node = doc;
  for (const token of parsePointer(pointer)) {
    if (!isContainer(node)) throw new Error(`"${pointer}" doesn't exist.`);
    node = Array.isArray(node)
      ? node[arrayIndex(node, token, false)]
      : Object.hasOwn(node, token)
        ? node[token]
        : undefined;
    if (node === undefined) throw new Error(`"${pointer}" doesn't exist.`);
  }
  return node;
}

function add(doc: Json, pointer: string, value: Json): Json {
  const tokens = parsePointer(pointer);
  if (tokens.length === 0) return value;
  const { parent, key } = locate(doc, tokens);
  if (Array.isArray(parent)) parent.splice(arrayIndex(parent, key, true), 0, value);
  else parent[key] = value;
  return doc;
}

function remove(doc: Json, pointer: string): Json {
  const tokens = parsePointer(pointer);
  if (tokens.length === 0) throw new Error("Can't remove the whole document.");
  const { parent, key } = locate(doc, tokens);
  if (Array.isArray(parent)) parent.splice(arrayIndex(parent, key, false), 1);
  else if (Object.hasOwn(parent, key)) delete parent[key];
  else throw new Error(`"${pointer}" doesn't exist.`);
  return doc;
}

const equal = (a: Json, b: Json) => JSON.stringify(a) === JSON.stringify(b);

/** Applies a patch to a deep copy of `doc`. Throws with the failing op's number and reason. */
export function applyPatch<T>(doc: T, patch: readonly PatchOp[]): T {
  let out: Json = clone(doc);
  patch.forEach((op, i) => {
    try {
      switch (op.op) {
        case 'add':
          out = add(out, op.path, clone(op.value));
          break;
        case 'remove':
          out = remove(out, op.path);
          break;
        case 'replace':
          get(out, op.path);
          out = add(remove(out, op.path), op.path, clone(op.value));
          break;
        case 'move': {
          if (op.path.startsWith(`${op.from}/`)) throw new Error("Can't move a value into itself.");
          const value = get(out, op.from);
          out = add(remove(out, op.from), op.path, value);
          break;
        }
        case 'copy':
          out = add(out, op.path, clone(get(out, op.from)));
          break;
        case 'test':
          if (!equal(get(out, op.path), op.value))
            throw new Error(`The value at "${op.path}" is not ${JSON.stringify(op.value)}.`);
          break;
      }
    } catch (error) {
      throw new Error(`Patch op ${i} (${op.op} ${op.path}): ${(error as Error).message}`, {
        cause: error,
      });
    }
  });
  return out as T;
}

/** Checks the shape of a patch (a list of ops with the right fields). */
export function validatePatch(json: unknown): { patch?: PatchOp[]; errors: string[] } {
  if (!Array.isArray(json)) return { errors: ['The patch must be a JSON list of operations.'] };
  const errors: string[] = [];
  json.forEach((raw, i) => {
    const op = (raw ?? {}) as Record<string, unknown>;
    const kinds = ['add', 'remove', 'replace', 'move', 'copy', 'test'];
    if (typeof op.op !== 'string' || !kinds.includes(op.op)) {
      errors.push(`op ${i}: "op" must be one of ${kinds.join(', ')}.`);
      return;
    }
    if (typeof op.path !== 'string') errors.push(`op ${i}: "path" must be a JSON Pointer string.`);
    if (['add', 'replace', 'test'].includes(op.op) && !('value' in op))
      errors.push(`op ${i}: "${op.op}" needs a "value".`);
    if (['move', 'copy'].includes(op.op) && typeof op.from !== 'string')
      errors.push(`op ${i}: "${op.op}" needs a "from" pointer.`);
  });
  return errors.length > 0 ? { errors } : { patch: json as PatchOp[], errors: [] };
}
