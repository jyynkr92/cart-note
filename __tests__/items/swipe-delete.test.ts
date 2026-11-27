import { FULL_SWIPE_RATIO, isPastFullSwipe } from '@/src/items/swipe-delete';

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
