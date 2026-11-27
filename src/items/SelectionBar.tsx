import { ArrowRightLeft, Trash2 } from 'lucide-react-native';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';

/** 선택 모드에서 화면 아래에 고정되는 이동/삭제 버튼. */
export function SelectionBar({ onMove, onDelete }: { onMove: () => void; onDelete: () => void }) {
  const insets = useSafeAreaInsets();
  return (
    <View
      className="absolute inset-x-0 bottom-0 flex-row gap-3 border-t border-border bg-background px-4 pt-3"
      style={{ paddingBottom: insets.bottom + 12 }}>
      <Button
        className="flex-1 flex-row gap-2"
        accessibilityLabel="선택 항목 이동"
        onPress={onMove}>
        <Icon as={ArrowRightLeft} className="size-4 text-primary-foreground" />
        <Text>이동</Text>
      </Button>
      <Button
        variant="outline"
        className="flex-1 flex-row gap-2"
        accessibilityLabel="선택 항목 삭제"
        onPress={onDelete}>
        <Icon as={Trash2} className="size-4 text-destructive" />
        <Text className="text-destructive">삭제</Text>
      </Button>
    </View>
  );
}
