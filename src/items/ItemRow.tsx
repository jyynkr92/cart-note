import * as Haptics from 'expo-haptics';
import { Pencil, Trash2 } from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  type AccessibilityActionEvent,
  type LayoutChangeEvent,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import {
  GestureDetector,
  type PanGestureConfig,
  usePanGesture,
} from 'react-native-gesture-handler';
import Animated, {
  ReduceMotion,
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { Checkbox } from '@/components/ui/checkbox';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';
import type { Item } from './item-api';
import { ACTION_WIDTH, isPastFullSwipe, releaseTarget } from './swipe-delete';

/** 끝까지 밀어 지운 줄이 (지우기가 실패해) 그대로 남아 있으면 이만큼 뒤에 되돌린다(ms). */
const RESTORE_AFTER_DELETE_MS = 1000;
/** 열고 닫는 스냅(ReanimatedSwipeable 기본값과 같다). */
const SNAP_SPRING = {
  mass: 2,
  damping: 1000,
  stiffness: 700,
  overshootClamping: true,
  reduceMotion: ReduceMotion.System,
};

/** 줄 본문의 접근성 동작(VoiceOver 로터/TalkBack 동작 메뉴). 휴지통 버튼과 같은 이름이다. */
const DELETE_ACTIONS = [{ name: 'delete', label: '삭제' }];

function fullSwipeHaptic() {
  void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
}

type Props = {
  item: Item;
  onToggle: (item: Item) => void;
  onEdit: (item: Item) => void;
  onDelete: (item: Item) => void;
  /** 선택 모드 여부. 켜져 있으면 탭은 선택 토글이고 연필(편집)은 숨고 체크박스/스와이프 삭제는 꺼진다. */
  selecting?: boolean;
  selected?: boolean;
  onLongPress?: (item: Item) => void;
  onSelectToggle?: (item: Item) => void;
};

/**
 * 항목 한 줄. 왼쪽으로 짧게 밀면 휴지통 버튼이 드러나고, 줄 폭의 절반 넘게 밀어 놓으면 확인 없이 바로 지운다
 * (iOS Mail과 같은 동작). 길게 누르면 선택 모드가 시작된다.
 *
 * ReanimatedSwipeable은 놓는 순간의 거리를 알려 주지 않아 "넘었다가 돌아와 놓기"를 가릴 수 없으므로
 * 이 줄은 Pan 제스처를 직접 쓴다.
 */
export function ItemRow({
  item,
  onToggle,
  onEdit,
  onDelete,
  selecting = false,
  selected = false,
  onLongPress,
  onSelectToggle,
}: Props) {
  const rowWidth = useSharedValue(0);
  const translateX = useSharedValue(0);
  const dragStart = useSharedValue(0);
  /** 휴지통이 열려 있는지(열린 줄의 내용을 누르면 닫는다). */
  const isOpen = useSharedValue(false);

  // 제스처(worklet)는 만들 때의 함수를 붙잡으므로, 최신 item/onDelete는 ref로 읽는다.
  const deleteRef = useRef(() => onDelete(item));
  useEffect(() => {
    deleteRef.current = () => onDelete(item);
  });
  const restoreTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  // 줄이 이미 사라졌으면(낙관적 삭제로 언마운트) 되돌리기 타이머를 걸지 않는다.
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      clearTimeout(restoreTimer.current);
    };
  }, []);
  // 지우기를 시작한 줄은 되돌아오기 전까지 onDelete를 한 번만 부른다(밀린 휴지통 버튼이 손가락 밑에 남아 있어도).
  const deleting = useRef(false);
  useEffect(() => {
    deleting.current = false;
  }, [item.id]);

  const deleteOnce = useCallback(() => {
    if (deleting.current) return false;
    deleting.current = true;
    deleteRef.current();
    return true;
  }, []);

  const deleteByFullSwipe = useCallback(() => {
    deleteOnce();
    if (!alive.current) return;
    clearTimeout(restoreTimer.current);
    restoreTimer.current = setTimeout(() => {
      deleting.current = false;
      translateX.set(withSpring(0, SNAP_SPRING));
      isOpen.set(false);
    }, RESTORE_AFTER_DELETE_MS);
  }, [deleteOnce, translateX, isOpen]);

  // 휴지통 버튼: 지우기가 실패해 줄이 남아 있으면 잠시 뒤 다시 누를 수 있게 푼다.
  const deleteByButton = useCallback(() => {
    if (!deleteOnce() || !alive.current) return;
    clearTimeout(restoreTimer.current);
    restoreTimer.current = setTimeout(() => {
      deleting.current = false;
    }, RESTORE_AFTER_DELETE_MS);
  }, [deleteOnce]);

  const close = useCallback(() => {
    translateX.set(withSpring(0, SNAP_SPRING));
    isOpen.set(false);
  }, [translateX, isOpen]);

  useEffect(() => {
    if (selecting) close();
  }, [selecting, close]);

  // 닫힌 줄의 휴지통은 화면 밖이라 VoiceOver/TalkBack에 보이지 않게 한다(지우기는 줄의 접근성 동작으로 한다).
  const [open, setOpen] = useState(false);
  useAnimatedReaction(
    () => isOpen.get(),
    (now, prev) => {
      if (prev !== null && now !== prev) scheduleOnRN(setOpen, now);
    }
  );

  const onAccessibilityAction = useCallback(
    (e: AccessibilityActionEvent) => {
      if (e.nativeEvent.actionName === 'delete') deleteByButton();
    },
    [deleteByButton]
  );

  useAnimatedReaction(
    () => isPastFullSwipe(translateX.get(), rowWidth.get()),
    (now, prev) => {
      if (now && !prev) scheduleOnRN(fullSwipeHaptic);
    }
  );

  const panConfig = useMemo<PanGestureConfig>(
    () => ({
      enabled: !selecting,
      // 가로로 10pt 움직여야 시작하고, 그 전에 세로로 10pt 움직이면 스크롤에 양보한다.
      activeOffsetX: [-10, 10],
      failOffsetY: [-10, 10],
      onActivate: () => {
        'worklet';
        dragStart.set(translateX.get());
      },
      onUpdate: (e) => {
        'worklet';
        const width = rowWidth.get();
        const min = -(width > 0 ? width : ACTION_WIDTH);
        translateX.set(Math.min(0, Math.max(min, dragStart.get() + e.translationX)));
      },
      onDeactivate: (e) => {
        'worklet';
        const width = rowWidth.get();
        const target = releaseTarget(translateX.get(), e.velocityX, width, e.canceled);
        if (target === 'delete') {
          isOpen.set(false);
          translateX.set(
            withTiming(-width, { duration: 160, reduceMotion: ReduceMotion.System }, (finished) => {
              if (finished) scheduleOnRN(deleteByFullSwipe);
            })
          );
          return;
        }
        const shouldOpen = target === 'open';
        translateX.set(
          withSpring(shouldOpen ? -ACTION_WIDTH : 0, { ...SNAP_SPRING, velocity: e.velocityX })
        );
        isOpen.set(shouldOpen);
      },
    }),
    [selecting, dragStart, translateX, rowWidth, isOpen, deleteByFullSwipe]
  );
  const pan = usePanGesture(panConfig);

  const contentStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.get() }],
  }));
  const closeOverlayStyle = useAnimatedStyle(() => ({
    pointerEvents: isOpen.get() ? 'auto' : 'none',
  }));
  // 빨간 영역은 민 만큼 넓어지고(쉴 때 64), 휴지통은 그 왼쪽 끝에 붙어 따라간다.
  const actionStyle = useAnimatedStyle(() => ({
    width: Math.max(ACTION_WIDTH, -translateX.get()),
  }));

  const onRowLayout = useCallback(
    (e: LayoutChangeEvent) => {
      rowWidth.set(e.nativeEvent.layout.width);
    },
    [rowWidth]
  );

  return (
    <GestureDetector gesture={pan}>
      <View onLayout={onRowLayout} style={styles.container}>
        {selecting ? null : (
          <Animated.View
            style={[styles.action, actionStyle]}
            accessibilityElementsHidden={!open}
            importantForAccessibility={open ? 'auto' : 'no-hide-descendants'}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="삭제"
              onPress={deleteByButton}
              className="flex-1 flex-row bg-destructive">
              <View className="w-16 items-center justify-center">
                <Icon as={Trash2} className="size-5 text-white" />
              </View>
            </Pressable>
          </Animated.View>
        )}
        <Animated.View style={contentStyle}>
          <View
            className={cn(
              'flex-row items-center gap-3 px-4 py-3',
              selected ? 'bg-accent' : 'bg-background'
            )}>
            <Checkbox
              checked={item.is_done}
              disabled={selecting}
              onCheckedChange={() => onToggle(item)}
              aria-label={`${item.name} 완료`}
            />
            <Pressable
              className="flex-1"
              onPress={() => (selecting ? onSelectToggle?.(item) : onToggle(item))}
              onLongPress={() => onLongPress?.(item)}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              accessibilityActions={selecting ? undefined : DELETE_ACTIONS}
              onAccessibilityAction={selecting ? undefined : onAccessibilityAction}
              accessibilityHint={
                selecting ? '눌러서 선택' : item.is_done ? '눌러서 완료 해제' : '눌러서 완료 표시'
              }>
              <Text
                testID="item-name"
                className={cn('text-base', item.is_done && 'text-muted-foreground line-through')}>
                {item.name}
              </Text>
              {item.note ? (
                <Text className="text-sm text-muted-foreground">{item.note}</Text>
              ) : null}
            </Pressable>
            {selecting ? null : (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="편집"
                hitSlop={4}
                onPress={() => onEdit(item)}
                className="size-11 items-center justify-center">
                <Icon as={Pencil} className="size-5 text-muted-foreground" />
              </Pressable>
            )}
          </View>
          {/* 열린 줄의 내용을 누르면 (체크/편집 대신) 닫는다. ReanimatedSwipeable과 같은 동작. 닫혀 있으면 터치를 통과시킨다. */}
          <Animated.View style={[StyleSheet.absoluteFill, closeOverlayStyle]}>
            <Pressable accessible={false} onPress={close} style={StyleSheet.absoluteFill} />
          </Animated.View>
        </Animated.View>
      </View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  container: { overflow: 'hidden' },
  action: { position: 'absolute', top: 0, bottom: 0, right: 0 },
});
