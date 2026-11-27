import { ArrowRightLeft, Trash2 } from 'lucide-react-native';
import { type LayoutChangeEvent, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';

/**
 * 처음 재기 전 바 높이 어림값(아래 안전영역 제외): pt-3(12) + 버튼 h-11(44) + 아래 여백 12 + 위 테두리 1.
 * 실제 높이는 onHeight로 받는다(글자 크기 설정 등으로 달라진다).
 */
export const SELECTION_BAR_ESTIMATED_HEIGHT = 69;

type Props = {
  onMove: () => void;
  onDelete: () => void;
  /** 잰 바 높이(아래 안전영역 포함). 목록 아래 여백이 이 값을 쓴다. */
  onHeight?: (height: number) => void;
};

/** 선택 모드에서 화면 아래에 고정되는 이동/삭제 버튼. */
export function SelectionBar({ onMove, onDelete, onHeight }: Props) {
  const insets = useSafeAreaInsets();
  return (
    <View
      testID="selection-bar"
      onLayout={(e: LayoutChangeEvent) => onHeight?.(e.nativeEvent.layout.height)}
      className="absolute inset-x-0 bottom-0 flex-row gap-3 border-t border-border bg-background px-4 pt-3"
      style={{ paddingBottom: insets.bottom + 12 }}>
      <Button
        size="lg"
        className="flex-1 flex-row gap-2"
        accessibilityLabel="선택 항목 이동"
        onPress={onMove}>
        <Icon as={ArrowRightLeft} className="size-4 text-primary-foreground" />
        <Text>이동</Text>
      </Button>
      <Button
        size="lg"
        variant="outline"
        className="flex-1 flex-row gap-2 border-destructive/30 bg-destructive/10 dark:bg-destructive/20"
        accessibilityLabel="선택 항목 삭제"
        onPress={onDelete}>
        {/* 옅은 빨강 배경 위 글자는 라이트에서 더 진한 빨강으로 대비를 맞춘다(다크는 기존 색이 읽힌다). */}
        <Icon as={Trash2} className="size-4 text-red-700 dark:text-destructive" />
        <Text className="text-red-700 dark:text-destructive">삭제</Text>
      </Button>
    </View>
  );
}
