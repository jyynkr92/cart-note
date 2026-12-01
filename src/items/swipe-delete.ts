/** 줄 실제 폭에서 이만큼 넘게 밀면 "끝까지 밀기"(놓으면 바로 삭제)로 본다. */
export const FULL_SWIPE_RATIO = 0.5;

/**
 * 왼쪽으로 민 거리(`translationX`, 음수)가 줄 폭의 절반 이상인지. 폭을 아직 재지 못했으면(0) 넘지 않은 것으로 본다.
 * 놓는 순간의 거리만 보므로, 넘었다가 다시 돌아와 놓으면 false다. UI 스레드(worklet)에서도 부른다.
 */
export function isPastFullSwipe(translationX: number, rowWidth: number): boolean {
  'worklet';
  return rowWidth > 0 && -translationX >= rowWidth * FULL_SWIPE_RATIO;
}

/** 짧게 밀어 열었을 때 드러나는 휴지통 영역 폭(pt). */
export const ACTION_WIDTH = 64;
/** 놓을 때 속도를 얼마나 거리로 쳐 줄지(ReanimatedSwipeable과 같은 값). */
export const DRAG_TOSS = 0.05;

/**
 * 손을 놓았을 때 줄이 갈 곳. 취소된 제스처는 닫는다. 놓는 순간 줄 폭의 절반 넘게 밀려 있으면 지운다(속도로는 지우지 않는다).
 * 그 밖에는 속도를 조금 더한 위치가 휴지통 폭의 절반을 넘으면 열고, 아니면 닫는다. UI 스레드(worklet)에서 부른다.
 */
export function releaseTarget(
  x: number,
  velocityX: number,
  width: number,
  canceled: boolean
): 'delete' | 'open' | 'close' {
  'worklet';
  if (canceled) return 'close';
  if (isPastFullSwipe(x, width)) return 'delete';
  return x + DRAG_TOSS * velocityX < -ACTION_WIDTH / 2 ? 'open' : 'close';
}
