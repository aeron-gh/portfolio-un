import { expect, test } from 'bun:test';
import { ACCESS, ACCESS_KEY, loadAccess } from '../../src/desktop/system/access';

const store = (value: string | null) => ({ getItem: (k: string) => (k === ACCESS_KEY ? value : null), setItem: () => {} });

test('nothing saved, or a damaged save, gives the defaults', () => {
  for (const value of [null, '{', '7', 'null', '[]']) expect(loadAccess(store(value))).toEqual(ACCESS);
  expect(loadAccess(null)).toEqual(ACCESS);
});

test('keeps what fits and drops the rest', () => {
  const a = loadAccess(store(JSON.stringify({ zoom: true, textScale: 1.25, cursorSize: 'big', gone: 1 })));
  expect(a).toEqual({ ...ACCESS, zoom: true, textScale: 1.25 });
});
