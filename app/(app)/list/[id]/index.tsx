import { useQueryClient } from '@tanstack/react-query';
import { ChevronLeft, Ellipsis } from 'lucide-react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, BackHandler, Keyboard, ScrollView, View } from 'react-native';
import { Button } from '@/components/ui/button';
import {
  ConfirmSheet,
  MenuSheet,
  Sheet,
  SheetFooter,
  SheetHeader,
  SheetInput,
  SheetTitle,
  useLastWhileOpen,
} from '@/components/ui/sheet';
import { Icon } from '@/components/ui/icon';
import { Input } from '@/components/ui/input';
import { Text } from '@/components/ui/text';
import { useCurrentGroup } from '@/src/groups/use-groups';
import { ItemEditSheet } from '@/src/items/ItemEditSheet';
import { ItemRow } from '@/src/items/ItemRow';
import { MoveSheet } from '@/src/items/MoveSheet';
import { SELECTION_BAR_ESTIMATED_HEIGHT, SelectionBar } from '@/src/items/SelectionBar';
import { SelectionHint } from '@/src/items/SelectionHint';
import type { Item } from '@/src/items/item-api';
import { sortItems } from '@/src/items/sort-items';
import {
  useAddItem,
  useClearDone,
  useClearList,
  useDeleteItems,
  useItems,
  useMoveItems,
  useToggleItem,
  useUpdateItem,
} from '@/src/items/use-items';
import { useOnceHint } from '@/src/lib/once-hint';
import { qk } from '@/src/lib/query-keys';
import { MAX_LENGTH, normalizeName } from '@/src/lib/text';
import { useSelection } from '@/src/items/use-selection';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTopInset } from '@/src/lib/use-top-inset';
import { useDeleteList, useLists, useRenameList } from '@/src/lists/use-lists';

type Mode = 'rename' | 'clear' | 'delete' | 'deleteSelected' | 'move' | null;

export default function ListDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const paddingTop = useTopInset();
  const insets = useSafeAreaInsets();
  const { family, loading } = useCurrentGroup();
  const familyId = family?.id ?? null;
  const lists = useLists(familyId);
  const list = lists.data?.find((l) => l.id === id);
  const items = useItems(list?.id);
  const queryClient = useQueryClient();

  const addItem = useAddItem();
  const toggleItem = useToggleItem();
  const updateItem = useUpdateItem();
  const deleteItems = useDeleteItems();
  const moveItems = useMoveItems();
  const clearDone = useClearDone();
  const clearList = useClearList();
  const renameList = useRenameList();
  const deleteList = useDeleteList();

  const [text, setText] = useState('');
  const [editing, setEditing] = useState<Item | null>(null);
  const [mode, setMode] = useState<Mode>(null);
  // 이동 시트가 옮길 항목 id. 선택 모드의 이동과 편집 시트의 이동이 함께 쓴다.
  const [moveIds, setMoveIds] = useState<string[]>([]);
  // 편집 시트에서 이동을 누른 항목. 편집 시트가 다 닫힌 뒤에 이동 시트를 연다.
  const pendingMove = useRef<string | null>(null);
  // 닫는 시트의 onClosed가 이동 버튼과 같은 값을 보도록 이동할 수 있는 목록 수를 ref에 둔다.
  const moveTargetCount = useRef(0);
  const otherListCount = (lists.data ?? []).filter((l) => l.id !== id).length;
  useEffect(() => {
    moveTargetCount.current = otherListCount;
  });
  const [listName, setListName] = useState('');
  // 잰 선택 바 높이(아래 안전영역 포함). 재기 전에는 어림값을 쓴다.
  const [barHeight, setBarHeight] = useState<number | null>(null);
  // 삭제 직후 캐시에서 목록이 먼저 사라져도 "찾을 수 없어요"가 깜빡이지 않게 한다.
  const [deleting, setDeleting] = useState(false);

  const selection = useSelection();
  const { retain, clear: clearSelection } = selection;
  const hint = useOnceHint('hint.selectionMode.seen');
  const { dismiss: dismissHint } = hint;
  const itemIds = items.data?.map((i) => i.id);

  // 선택한 항목이 사라지면(예: 실시간 삭제) 선택에서 뺀다. 목록이 바뀌면 선택을 초기화한다.
  useEffect(() => {
    if (itemIds) retain(itemIds);
  }, [itemIds?.join(','), retain]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    clearSelection();
    setMoveIds([]);
    pendingMove.current = null;
    setMode((m) => (m === 'move' || m === 'deleteSelected' ? null : m));
  }, [id, clearSelection]);
  // 선택이 비면(예: 실시간 삭제) 선택 항목용 이동/삭제 대화상자도 닫는다.
  useEffect(() => {
    if (!selection.active) setMode((m) => (m === 'move' || m === 'deleteSelected' ? null : m));
  }, [selection.active]);
  // 선택 모드를 써 봤으면 첫 사용 안내는 다시 보이지 않는다.
  useEffect(() => {
    if (selection.active) {
      dismissHint();
      // 입력창이 포커스를 쥔 채 선택 모드가 되면 키보드가 아래 바를 가린다.
      Keyboard.dismiss();
    }
  }, [selection.active, dismissHint]);
  // 하드웨어 뒤로가기는 선택 모드부터 끝낸다.
  useEffect(() => {
    if (!selection.active) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      clearSelection();
      return true;
    });
    return () => sub.remove();
  }, [selection.active, clearSelection]);

  // 현재 목록에 실제로 있는 항목만 보낸다.
  const selectedIds = (items.data ?? [])
    .filter((i) => selection.selected.has(i.id))
    .map((i) => i.id);
  // 삭제를 확인하면 선택을 비우며 시트를 닫는다. 닫는 동안에는 확인했던 개수를 보인다.
  const deleteCount = useLastWhileOpen(selectedIds.length, mode === 'deleteSelected');

  const goHome = () => router.replace('/');
  const wrap = (children: React.ReactNode) => (
    <View className="flex-1 bg-background px-4" style={{ paddingTop }}>
      {children}
    </View>
  );

  if (deleting) {
    return (
      <View className="flex-1 items-center justify-center bg-background">
        <ActivityIndicator />
      </View>
    );
  }
  if (family && lists.isPending && lists.fetchStatus === 'paused') {
    return wrap(<OfflineState />);
  }
  if (!family || (lists.isPending && !lists.isError)) {
    return !family && !loading ? (
      <View className="flex-1 bg-background" />
    ) : (
      <View className="flex-1 items-center justify-center bg-background">
        <ActivityIndicator />
      </View>
    );
  }
  if (!lists.data) {
    return wrap(<ErrorState onRetry={() => void lists.refetch()} />);
  }
  if (!list) {
    return wrap(
      <View className="flex-1 items-center justify-center gap-4">
        <Text>목록을 찾을 수 없어요</Text>
        <Button onPress={goHome}>
          <Text>홈으로</Text>
        </Button>
      </View>
    );
  }

  const listId = list.id;
  const { open, done } = sortItems(items.data ?? []);
  const renameTrimmed = normalizeName(listName);

  function submit() {
    if (!familyId) return;
    addItem.mutate({ listId, familyId, name: text });
    setText('');
  }

  // 닫는 중인 편집 시트를 다른 항목으로 다시 열면 onClosed가 오지 않으므로, 앞 항목의 이동 예약을 버린다.
  function editItem(it: Item) {
    pendingMove.current = null;
    setEditing(it);
  }

  const moveTargets = (lists.data ?? []).filter((l) => l.id !== listId);

  function confirmMove(toListId: string) {
    // 현재 목록에 아직 있는 항목만 보낸다.
    const present = new Set((items.data ?? []).map((i) => i.id));
    const ids = moveIds.filter((i) => present.has(i));
    if (ids.length > 0) moveItems.mutate({ fromListId: listId, toListId, ids });
    selection.clear();
    setMoveIds([]);
    setMode(null);
  }

  function confirmDeleteSelected() {
    if (selectedIds.length > 0) deleteItems.mutate({ listId, ids: selectedIds });
    selection.clear();
    setMode(null);
  }

  function openRename() {
    setListName(list!.name);
    setMode('rename');
  }

  function saveRename() {
    if (!renameTrimmed || !familyId) return;
    renameList.mutate({ id: listId, familyId, name: renameTrimmed });
    setMode(null);
  }

  function confirmClear() {
    clearList.mutate({ listId });
    setMode(null);
  }

  function confirmDelete() {
    setMode(null);
    if (!familyId) return;
    setDeleting(true);
    deleteList.mutate({ id: listId, familyId });
    goHome();
  }

  return wrap(
    <>
      {selection.active ? (
        <View className="flex-row items-center justify-between gap-2 pb-3">
          <Text className="flex-1 text-xl font-bold">{`${selectedIds.length}개 선택됨`}</Text>
          <Button variant="ghost" accessibilityLabel="선택 취소" onPress={selection.clear}>
            <Text>취소</Text>
          </Button>
        </View>
      ) : (
        <View className="flex-row items-center justify-between gap-2 pb-3">
          <View className="flex-1 flex-row items-center gap-1">
            <Button
              variant="ghost"
              size="icon"
              className="size-11"
              accessibilityLabel="뒤로"
              onPress={() => router.back()}>
              <Icon as={ChevronLeft} className="size-6" />
            </Button>
            <Text className="flex-1 text-xl font-bold" numberOfLines={1}>
              {list.name}
            </Text>
          </View>
          <MenuSheet
            trigger={(show) => (
              <Button
                variant="ghost"
                size="icon"
                className="size-11"
                accessibilityLabel="목록 메뉴"
                onPress={show}>
                <Icon as={Ellipsis} className="size-6" />
              </Button>
            )}
            items={[
              {
                label: '완료 항목 지우기',
                disabled: done.length === 0,
                onPress: () => clearDone.mutate({ listId }),
              },
              {
                label: '목록 비우기',
                // 항목을 불러오기 전에는 지울 대상(id)을 알 수 없다.
                disabled: !items.data?.length,
                onPress: () => setMode('clear'),
              },
              'separator',
              { label: '이름 변경', onPress: openRename },
              ...(list.kind === 'store'
                ? [
                    {
                      label: '지점 관리',
                      onPress: () =>
                        router.push({ pathname: '/list/[id]/locations', params: { id: listId } }),
                    },
                  ]
                : []),
              ...(list.kind !== 'inbox'
                ? [{ label: '목록 삭제', onPress: () => setMode('delete') }]
                : []),
            ]}
          />
        </View>
      )}

      <Input
        placeholder="항목 추가"
        value={text}
        onChangeText={setText}
        onSubmitEditing={submit}
        maxLength={MAX_LENGTH.itemName}
        // 'submit'이면 제출 후에도 키보드/포커스가 유지돼 연속으로 입력할 수 있다.
        submitBehavior="submit"
        returnKeyType="done"
        // 선택 중에는 입력을 막아 키보드가 아래 선택 바를 다시 가리지 않게 한다.
        editable={!selection.active}
      />

      {hint.visible && (items.data?.length ?? 0) > 0 && !selection.active ? (
        <SelectionHint onDismiss={dismissHint} />
      ) : null}

      {items.isPending && items.fetchStatus === 'paused' ? (
        <OfflineState />
      ) : items.isError && !items.data ? (
        <ErrorState onRetry={() => void items.refetch()} />
      ) : items.isPending ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator />
        </View>
      ) : (
        <ScrollView
          testID="item-list"
          className="mt-2"
          contentContainerStyle={{
            paddingBottom: selection.active
              ? (barHeight ?? SELECTION_BAR_ESTIMATED_HEIGHT + insets.bottom) + 16
              : 24,
          }}
          keyboardShouldPersistTaps="handled">
          {open.map((i) => (
            <ItemRow
              key={i.id}
              item={i}
              onToggle={(it) => toggleItem.mutate({ item: it })}
              onEdit={editItem}
              onDelete={(it) => deleteItems.mutate({ listId, ids: [it.id] })}
              selecting={selection.active}
              selected={selection.selected.has(i.id)}
              onLongPress={(it) => selection.start(it.id)}
              onSelectToggle={(it) => selection.toggle(it.id)}
            />
          ))}
          {done.length > 0 ? (
            <View className="mt-4">
              <Text className="px-4 pb-1 text-sm font-medium text-muted-foreground">
                {`완료됨 (${done.length})`}
              </Text>
              {done.map((i) => (
                <ItemRow
                  key={i.id}
                  item={i}
                  onToggle={(it) => toggleItem.mutate({ item: it })}
                  onEdit={editItem}
                  onDelete={(it) => deleteItems.mutate({ listId, ids: [it.id] })}
                  selecting={selection.active}
                  selected={selection.selected.has(i.id)}
                  onLongPress={(it) => selection.start(it.id)}
                  onSelectToggle={(it) => selection.toggle(it.id)}
                />
              ))}
            </View>
          ) : null}
        </ScrollView>
      )}

      {selection.active ? (
        <SelectionBar
          onMove={() => {
            setMoveIds(selectedIds);
            setMode('move');
          }}
          onDelete={() => setMode('deleteSelected')}
          onHeight={setBarHeight}
        />
      ) : null}

      <ItemEditSheet
        item={editing}
        onClose={() => setEditing(null)}
        onSave={(input) => {
          updateItem.mutate(input);
          setEditing(null);
        }}
        onMove={
          moveTargets.length > 0
            ? (it) => {
                pendingMove.current = it.id;
                setEditing(null);
              }
            : undefined
        }
        onClosed={() => {
          const id = pendingMove.current;
          pendingMove.current = null;
          // 닫는 애니메이션 도중에 항목이 사라졌을 수 있으니 렌더 값이 아니라 지금 캐시를 본다.
          const current = queryClient.getQueryData<Item[]>(qk.items(listId));
          // 그사이 다른 목록이 모두 지워졌으면 빈 이동 시트를 열지 않는다.
          if (id && moveTargetCount.current > 0 && current?.some((i) => i.id === id)) {
            setMoveIds([id]);
            setMode('move');
          }
        }}
      />

      <MoveSheet
        open={mode === 'move'}
        lists={moveTargets}
        onClose={() => setMode(null)}
        onSelect={confirmMove}
      />

      <ConfirmSheet
        open={mode === 'deleteSelected'}
        title="항목 삭제"
        description={`${deleteCount}개 항목을 삭제할까요?`}
        confirmLabel="삭제"
        destructive
        onConfirm={confirmDeleteSelected}
        onCancel={() => setMode(null)}
      />

      <Sheet open={mode === 'rename'} onOpenChange={(o) => !o && setMode(null)}>
        <SheetHeader>
          <SheetTitle>목록 이름 변경</SheetTitle>
        </SheetHeader>
        <SheetInput
          placeholder="목록 이름"
          value={listName}
          onChangeText={setListName}
          maxLength={MAX_LENGTH.listName}
          autoFocus
        />
        <SheetFooter>
          <Button onPress={saveRename} disabled={!renameTrimmed}>
            <Text>저장</Text>
          </Button>
        </SheetFooter>
      </Sheet>

      <ConfirmSheet
        open={mode === 'clear'}
        title="목록 비우기"
        description="목록의 모든 항목을 삭제할까요?"
        confirmLabel="비우기"
        destructive
        onConfirm={confirmClear}
        onCancel={() => setMode(null)}
      />

      <ConfirmSheet
        open={mode === 'delete'}
        title="목록 삭제"
        description={`'${list.name}' 목록과 모든 항목이 삭제돼요.`}
        confirmLabel="삭제"
        destructive
        onConfirm={confirmDelete}
        onCancel={() => setMode(null)}
      />
    </>
  );
}

function OfflineState() {
  return (
    <View className="flex-1 items-center justify-center">
      <Text>오프라인이라 불러올 수 없어요</Text>
    </View>
  );
}

function ErrorState({ onRetry }: { onRetry: () => void }) {
  return (
    <View className="flex-1 items-center justify-center gap-4">
      <Text>불러오지 못했어요</Text>
      <Button onPress={onRetry}>
        <Text>다시 시도</Text>
      </Button>
    </View>
  );
}
