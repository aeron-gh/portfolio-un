import { expect, test } from 'bun:test';
import { centre } from '../../src/desktop/apps/adw/center-layout';

// Files' header on a real Nautilus 50: start 80 (Back, Forward, margin), end 177, a title 817 wide at most.
test('an 890px window: the title shrinks to the room left and is pushed off the end', () => {
  expect(centre(696, 80, 177, 817)).toEqual({ pos: 80, width: 439 });
});

test('maximised: the title keeps its natural width, centred in the box', () => {
  expect(centre(1599, 80, 183, 817)).toEqual({ pos: 391, width: 817 });
});

test('a wide start side pushes the title right', () => {
  expect(centre(1000, 400, 50, 300)).toEqual({ pos: 400, width: 300 });
});

test('no room at all: the title gets nothing', () => {
  expect(centre(100, 60, 60, 300)).toEqual({ pos: 60, width: 0 });
});
