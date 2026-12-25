import { describe, expect, test } from 'bun:test';
import { LAYOUTS } from '../../src/desktop/apps/settings/layouts';
import { byLastUse, shortNames } from '../../src/desktop/shell/input-sources';
import { actionFor } from '../../src/desktop/system/shortcuts';

describe('keyboard layouts in the top bar', () => {
  test('every layout has a short name; a variant can have one of its own', () => {
    for (const id of LAYOUTS.keys()) expect(shortNames([id])[0]).toMatch(/^[a-z]+(-[a-z]+)?$/);
    expect(['us', 'us+dvorak', 'us+rus', 'mm+zgt', 'in+eng'].map((id) => shortNames([id])[0])).toEqual(['en', 'en', 'ru', 'shn-zwg', 'en']);
  });

  test('the same short names get small numbers, in the order of the list', () => {
    expect(shortNames(['us', 'de', 'gb', 'us+dvorak'])).toEqual(['en₁', 'de', 'en₂', 'en₃']);
  });

  test('the last used come first, without those that are gone; new ones go to the end', () => {
    expect(byLastUse(['us', 'de', 'fr'], ['fr', 'es', 'us'])).toEqual(['fr', 'us', 'de']);
    expect(byLastUse(['us', 'de'], [''])).toEqual(['us', 'de']);
  });

  test('Super+Space, with Shift for the way back', () => {
    const space = { code: 'Space', metaKey: true, ctrlKey: false, altKey: false, shiftKey: false };
    expect(actionFor(space)).toBe('switch-input');
    expect(actionFor({ ...space, shiftKey: true })).toBe('switch-input-back');
  });
});
