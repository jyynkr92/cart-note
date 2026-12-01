import { X } from 'lucide-react-native';
import { View } from 'react-native';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';

/** 처음 한 번 보이는 "길게 눌러 여러 개 선택" 안내. */
export function SelectionHint({ onDismiss }: { onDismiss: () => void }) {
  return (
    <View className="mt-2 flex-row items-center gap-2 rounded-lg bg-muted px-3">
      <Text className="flex-1 py-2 text-sm text-muted-foreground">
        항목을 길게 눌러 여러 개를 골라 옮기거나 지울 수 있어요
      </Text>
      <Button
        variant="ghost"
        size="icon"
        className="size-11"
        accessibilityLabel="안내 닫기"
        onPress={onDismiss}>
        <Icon as={X} className="size-4" />
      </Button>
    </View>
  );
}
