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
