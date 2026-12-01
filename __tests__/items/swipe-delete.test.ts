import { FULL_SWIPE_RATIO, isPastFullSwipe, releaseTarget } from '@/src/items/swipe-delete';

describe('isPastFullSwipe', () => {
  it('uses half of the row as the threshold', () => expect(FULL_SWIPE_RATIO).toBe(0.5));
  it('is not past the full swipe below half the row', () =>
    expect(isPastFullSwipe(-149, 300)).toBe(false));
  it('is past at exactly half and beyond', () => {
    expect(isPastFullSwipe(-150, 300)).toBe(true);
    expect(isPastFullSwipe(-290, 300)).toBe(true);
  });
  it('only looks at the release distance (went past, came back)', () =>
    expect(isPastFullSwipe(-60, 300)).toBe(false));
  it('is never past for an unmeasured row', () => expect(isPastFullSwipe(-500, 0)).toBe(false));
  it('ignores a right swipe', () => expect(isPastFullSwipe(200, 300)).toBe(false));
});

describe('releaseTarget', () => {
  const W = 300;
  it.each([
    ['canceled past half → close', -200, 0, W, true, 'close'],
    ['canceled while open → close', -64, 0, W, true, 'close'],
    ['at half → delete', -150, 0, W, false, 'delete'],
    ['far past half → delete', -290, 0, W, false, 'delete'],
    ['went past and came back to the open area → open', -60, 0, W, false, 'open'],
    ['went past and came back near the start → close', -20, 0, W, false, 'close'],
    ['fast toss short of half never deletes (opens)', -100, -5000, W, false, 'open'],
    ['small drag → close', -10, 0, W, false, 'close'],
    ['just past the open threshold → open', -33, 0, W, false, 'open'],
    ['exactly at the open threshold → close', -32, 0, W, false, 'close'],
    ['short drag tossed left → open', -10, -600, W, false, 'open'],
    ['open row tossed right → close', -64, 2000, W, false, 'close'],
    ['unmeasured row never deletes', -64, 0, 0, false, 'open'],
  ] as const)('%s', (_label, x, v, width, canceled, expected) =>
    expect(releaseTarget(x, v, width, canceled)).toBe(expected)
  );
});
