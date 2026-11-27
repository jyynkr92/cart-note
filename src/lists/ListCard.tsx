import { Globe, ShoppingBasket, Store } from 'lucide-react-native';
import { Pressable, View } from 'react-native';
import { Card } from '@/components/ui/card';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import type { List } from './list-api';

/** inbox가 항상 맨 위, 나머지는 sort_order(같으면 생성 순). */
export function sortLists(lists: List[]): List[] {
  return [...lists].sort((a, b) => {
    if ((a.kind === 'inbox') !== (b.kind === 'inbox')) return a.kind === 'inbox' ? -1 : 1;
    return a.sort_order - b.sort_order || a.created_at.localeCompare(b.created_at);
  });
}

/** ids에서 from 자리의 id를 빼서 to 자리에 넣은 새 배열(끌어 놓은 뒤의 순서). */
export function moveId(ids: string[], from: number, to: number): string[] {
  const next = [...ids];
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved);
  return next;
}

const KIND_MARK: Record<Exclude<List['kind'], 'inbox'>, { icon: typeof Store; label: string }> = {
  store: { icon: Store, label: '마트' },
  online: { icon: Globe, label: '온라인' },
};

/** 끌기를 못 쓰는 VoiceOver·TalkBack 사용자를 위한 한 칸 옮기기. 옮길 수 없는 방향은 false. */
export type MoveActions = { up: boolean; down: boolean; onMove: (delta: -1 | 1) => void };

export function ListCard({
  list,
  onPress,
  onLongPress,
  move,
}: {
  list: List;
  onPress: () => void;
  onLongPress?: () => void;
  move?: MoveActions;
}) {
  const inbox = list.kind === 'inbox';
  const mark = list.kind === 'inbox' ? null : KIND_MARK[list.kind];
  const actions = move
    ? [
        ...(move.up ? [{ name: 'moveUp', label: '위로 옮기기' }] : []),
        ...(move.down ? [{ name: 'moveDown', label: '아래로 옮기기' }] : []),
      ]
    : undefined;
  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      accessibilityRole="button"
      accessibilityActions={actions}
      onAccessibilityAction={(e) => {
        if (e.nativeEvent.actionName === 'moveUp') move?.onMove(-1);
        else if (e.nativeEvent.actionName === 'moveDown') move?.onMove(1);
      }}>
      <Card
        testID={inbox ? 'inbox-card' : undefined}
        className={
          inbox
            ? 'flex-row items-center justify-between border-brand-border bg-brand-soft px-4 py-4 dark:border-brand/40 dark:bg-brand/15'
            : 'flex-row items-center justify-between px-4 py-4'
        }>
        <View className="flex-1 flex-row items-center gap-2">
          {inbox ? <Icon as={ShoppingBasket} className="size-5 text-brand" /> : null}
          {mark ? (
            <View accessible accessibilityRole="image" accessibilityLabel={mark.label}>
              <Icon as={mark.icon} className="size-4 text-muted-foreground" />
            </View>
          ) : null}
          {inbox ? (
            <View className="flex-1">
              <Text testID="list-card-name" className="text-base font-semibold">
                {list.name}
              </Text>
              <Text className="text-xs text-muted-foreground">장소 관계없이 사야할것 모음</Text>
            </View>
          ) : (
            <Text testID="list-card-name" className="text-base font-semibold">
              {list.name}
            </Text>
          )}
          {list.kind === 'store' && list.has_location ? <Text>📍</Text> : null}
        </View>
        <Text className="text-muted-foreground">{list.unfinished_count ?? 0}개 남음</Text>
      </Card>
    </Pressable>
  );
}
