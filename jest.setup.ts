import { timeoutManager } from '@tanstack/react-query';
import { getVerifiedUserId, installSessionCheck, openSession } from '@/src/lib/session-gate';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

// expo-crypto는 네이티브 모듈이라 Jest에서는 Node의 crypto로 대체한다.
jest.mock('expo-crypto', () => ({ randomUUID: () => require('crypto').randomUUID() }));

// TanStack Query의 gc/재시도 타이머(최대 7일)가 Jest 프로세스 종료를 막지 않도록 unref한다.
const unref = <T>(t: T): T => {
  (t as { unref?: () => void }).unref?.();
  return t;
};
timeoutManager.setTimeoutProvider({
  setTimeout: (cb, ms) => unref(setTimeout(cb, ms)) as unknown as number,
  clearTimeout: (id) => clearTimeout(id as unknown as ReturnType<typeof setTimeout>),
  setInterval: (cb, ms) => unref(setInterval(cb, ms)) as unknown as number,
  clearInterval: (id) => clearInterval(id as unknown as ReturnType<typeof setInterval>),
});

// reanimated/worklets는 네이티브 모듈이 필요해 Jest에서는 최소한으로 대체한다.
jest.mock('react-native-reanimated', () => {
  const { View, Pressable } = require('react-native');
  const chain: any = new Proxy(() => chain, { get: () => chain });
  return {
    __esModule: true,
    default: { View, createAnimatedComponent: (c: unknown) => c },
    FadeIn: chain,
    FadeOut: chain,
    ReduceMotion: { System: 'system' },
    Pressable,
    // 밀어서 삭제(src/items/ItemRow.tsx)용. 애니메이션은 돌리지 않고 값만 둔다.
    useSharedValue: (v: unknown) => {
      let current = v;
      return { get: () => current, set: (n: unknown) => void (current = n) };
    },
    useAnimatedStyle: () => ({}),
    useAnimatedReaction: () => {},
    withSpring: (v: unknown) => v,
    withTiming: (v: unknown) => v,
  };
});
// 항목 줄의 밀어서 삭제 Pan 제스처(src/items/ItemRow.tsx)는 Jest에서 시뮬레이션하지 않는다(실제 모듈은 네이티브
// 바인딩과 reanimated 전체가 필요하다). 감지기는 자식을 그대로 그리고, 제스처는 빈 값이다. 줄은 늘 닫혀 있어
// 휴지통 버튼은 접근성 트리에서 숨는다. 테스트는 줄의 접근성 동작 'delete'로 지운다.
jest.mock('react-native-gesture-handler', () => ({
  GestureDetector: ({ children }: { children: unknown }) => children,
  GestureHandlerRootView: ({ children }: { children: unknown }) => children,
  usePanGesture: () => ({}),
}));
// 햅틱은 네이티브 모듈이라 Jest에서는 대체한다.
jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(),
  ImpactFeedbackStyle: { Medium: 'medium' },
}));
jest.mock(
  'lucide-react-native',
  () => new Proxy({ __esModule: true }, { get: (t, k) => (k in t ? (t as any)[k] : () => null) })
);
jest.mock('react-native-screens', () => ({ FullWindowOverlay: ({ children }: any) => children }));
jest.mock(
  'react-native-safe-area-context',
  () => require('react-native-safe-area-context/jest/mock').default
);

// bottom sheet는 reanimated/gesture-handler 위에서 돈다. Jest에서는 present/dismiss를 동기로 처리하는 목으로 대체한다
// (목과 사용자 닫기 helper는 test-utils/bottom-sheet.tsx).
jest.mock('@gorhom/bottom-sheet', () => jest.requireActual('@/test-utils/bottom-sheet'));
// 한 테스트에서 남긴 미루기(holdSheetDismissals)나 열린 모달 목록이 다음 테스트로 새지 않게 한다.
// 목 모듈이 불러와졌을 때만 등록돼 있다(test-utils/bottom-sheet.tsx).
afterEach(() => {
  (globalThis as { __resetBottomSheetMock?: () => void }).__resetBottomSheetMock?.();
});

// 끌어서 순서 바꾸기 목록도 reanimated/gesture-handler 위에서 돈다. Jest에서는 항목을 그대로 그리고
// onReorder를 테스트에서 부를 수 있는 목으로 대체한다(test-utils/reorderable-list.tsx).
jest.mock('react-native-worklets', () => ({
  scheduleOnRN: (fn: (...a: unknown[]) => unknown, ...args: unknown[]) => fn(...args),
}));
jest.mock('react-native-reorderable-list', () =>
  jest.requireActual('@/test-utils/reorderable-list')
);
afterEach(() => {
  (globalThis as { __resetReorderableListMock?: () => void }).__resetReorderableListMock?.();
});

// expo-clipboard는 네이티브 모듈이라 Jest에서는 대체한다.
jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn().mockResolvedValue(true) }));

// 위치/백그라운드 작업/알림은 네이티브 모듈이라 Jest에서는 대체한다(테스트에서 반환값을 바꿔 쓴다).
jest.mock('expo-location', () => ({
  GeofencingEventType: { Enter: 1, Exit: 2 },
  Accuracy: { Balanced: 3 },
  requestForegroundPermissionsAsync: jest.fn().mockResolvedValue({ status: 'granted' }),
  requestBackgroundPermissionsAsync: jest.fn().mockResolvedValue({ status: 'granted' }),
  getBackgroundPermissionsAsync: jest.fn().mockResolvedValue({ status: 'granted' }),
  getLastKnownPositionAsync: jest.fn().mockResolvedValue(null),
  getCurrentPositionAsync: jest.fn().mockResolvedValue(null),
  startGeofencingAsync: jest.fn().mockResolvedValue(undefined),
  stopGeofencingAsync: jest.fn().mockResolvedValue(undefined),
  hasStartedGeofencingAsync: jest.fn().mockResolvedValue(false),
}));
jest.mock('expo-task-manager', () => ({
  defineTask: jest.fn(),
  isTaskDefined: jest.fn().mockReturnValue(false),
}));
jest.mock('expo-notifications', () => ({
  AndroidImportance: { HIGH: 4 },
  setNotificationChannelAsync: jest.fn().mockResolvedValue(null),
  setNotificationHandler: jest.fn(),
  requestPermissionsAsync: jest.fn().mockResolvedValue({ status: 'granted' }),
  scheduleNotificationAsync: jest.fn().mockResolvedValue('n1'),
  addNotificationResponseReceivedListener: jest.fn(() => ({ remove: jest.fn() })),
  getLastNotificationResponseAsync: jest.fn().mockResolvedValue(null),
  clearLastNotificationResponse: jest.fn(),
}));

// 세션 게이트는 기본이 "세션 없음"(fail closed)이다. 테스트에서는 테스트 사용자로 게이트를 열고, 세션 확인은
// 게이트를 연 사용자를 돌려준다(세션 게이트 동작은 __tests__/lib/session-gate.test.ts가 직접 설치해 검증한다).
openSession('jest-user');
installSessionCheck(async () => getVerifiedUserId());
