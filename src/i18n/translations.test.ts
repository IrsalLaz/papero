import { describe, expect, it } from 'vitest';
import en from './en.json';
import id from './id.json';

function keysOf(value: unknown, prefix = ''): string[] {
  if (typeof value !== 'object' || value === null) return [prefix];
  return Object.entries(value).flatMap(([key, child]) =>
    keysOf(child, prefix ? `${prefix}.${key}` : key),
  );
}

describe('translations', () => {
  it('has the same keys in Indonesian and English', () => {
    expect(keysOf(en).sort()).toEqual(keysOf(id).sort());
  });

  it('has no empty strings', () => {
    const empty = (dict: unknown) =>
      keysOf(dict).filter((key) => {
        const leaf = key.split('.').reduce<unknown>((node, part) => {
          return (node as Record<string, unknown>)[part];
        }, dict);
        return typeof leaf === 'string' && leaf.trim() === '';
      });
    expect(empty(id)).toEqual([]);
    expect(empty(en)).toEqual([]);
  });
});
