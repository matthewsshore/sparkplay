import { describe, expect, it } from 'vitest';
import { applyPatch, parsePointer, validatePatch } from './json-patch.js';

const doc = { a: { b: 1, 'x/y': 2, 'm~n': 3 }, list: [1, 2, 3] };

describe('applyPatch', () => {
  it('adds, removes and replaces without changing the input', () => {
    const out = applyPatch(doc, [
      { op: 'add', path: '/a/c', value: { d: true } },
      { op: 'replace', path: '/a/b', value: 5 },
      { op: 'remove', path: '/list/0' },
      { op: 'add', path: '/list/-', value: 4 },
      { op: 'add', path: '/list/0', value: 0 },
    ]);
    expect(out).toEqual({ a: { b: 5, c: { d: true }, 'x/y': 2, 'm~n': 3 }, list: [0, 2, 3, 4] });
    expect(doc.list).toEqual([1, 2, 3]);
  });

  it('handles escaped pointers, move, copy and test', () => {
    expect(parsePointer('/a/x~1y/m~0n')).toEqual(['a', 'x/y', 'm~n']);
    const out = applyPatch(doc, [
      { op: 'test', path: '/a/x~1y', value: 2 },
      { op: 'move', from: '/a/m~0n', path: '/moved' },
      { op: 'copy', from: '/list', path: '/a/list' },
    ]);
    expect(out).toMatchObject({ moved: 3, a: { list: [1, 2, 3] } });
    expect('m~n' in (out as { a: object }).a).toBe(false);
  });

  it('names the failing op', () => {
    expect(() => applyPatch(doc, [{ op: 'replace', path: '/a/nope', value: 1 }])).toThrow(
      /Patch op 0 \(replace \/a\/nope\): .*doesn't exist/,
    );
    expect(() => applyPatch(doc, [{ op: 'remove', path: '/list/3' }])).toThrow(/past the end/);
    expect(() => applyPatch(doc, [{ op: 'test', path: '/a/b', value: 2 }])).toThrow(/is not 2/);
    expect(() => applyPatch(doc, [{ op: 'add', path: 'a', value: 2 }])).toThrow(/JSON Pointer/);
  });
});

describe('validatePatch', () => {
  it('accepts a list of ops and explains bad ones', () => {
    expect(validatePatch([{ op: 'remove', path: '/a' }]).errors).toEqual([]);
    expect(validatePatch({ op: 'remove' }).errors[0]).toMatch(/JSON list/);
    expect(
      validatePatch([
        { op: 'jump', path: '/a' },
        { op: 'add', path: '/a' },
        { op: 'move', path: '/b' },
      ]).errors,
    ).toEqual([
      expect.stringMatching(/^op 0: "op" must be one of/),
      'op 1: "add" needs a "value".',
      'op 2: "move" needs a "from" pointer.',
    ]);
  });
});
