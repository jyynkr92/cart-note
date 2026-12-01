import { QueryClient, QueryClientProvider, onlineManager } from '@tanstack/react-query';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { BackHandler, Keyboard, StyleSheet } from 'react-native';
import type { ReactElement } from 'react';
import ListDetail from '@/app/(app)/list/[id]/index';
import { fetchMyFamilies, fetchFamilyMembers, type Family } from '@/src/groups/group-api';
import { resetCurrentGroupStore } from '@/src/groups/current-group-store';
import { deleteItems, fetchItems, moveItems, updateItem, type Item } from '@/src/items/item-api';
import { fetchLists, type List } from '@/src/lists/list-api';
import { createQueryClient } from '@/src/lib/query-client';
import { qk } from '@/src/lib/query-keys';
import {
  closingSheetCount,
  dismissSheetByUser,
  holdSheetDismissals,
} from '@/test-utils/bottom-sheet';
import { disposeClient } from '@/test-utils/dispose-client';

let mockParams: { id: string } = { id: 'l1' };
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), back: jest.fn() }),
  useLocalSearchParams: () => mockParams,
}));
jest.mock('@/src/lib/supabase', () => ({ supabase: {} }));
jest.mock('@/src/lib/toast', () => ({ toast: { error: jest.fn() } }));
jest.mock('@/src/groups/group-api', () => ({
  fetchMyFamilies: jest.fn(),
  fetchFamilyMembers: jest.fn(),
  renameFamily: jest.fn(),
  createFamily: jest.fn(),
}));
jest.mock('@/src/lists/list-api', () => ({
  fetchLists: jest.fn(),
  insertList: jest.fn(),
  renameList: jest.fn(),
  deleteList: jest.fn(),
}));
jest.mock('@/src/items/item-api', () => ({
  fetchItems: jest.fn(),
  insertItem: jest.fn(),
  updateItem: jest.fn(),
  deleteItems: jest.fn(),
  clearDoneItems: jest.fn(),
  clearListItems: jest.fn(),
  moveItems: jest.fn(),
}));

const G1: Family = {
  id: 'g1',
  name: '우리집',
  invite_code: '12345678',
  invite_code_expires_at: '2099-01-01T00:00:00Z',
  created_at: '2026-01-01T00:00:00Z',
  created_by: 'u1',
};
const list = (o: Partial<List> & Pick<List, 'id' | 'name'>): List => ({
  family_id: 'g1',
  kind: 'store',
  sort_order: 0,
  created_at: '2026-01-01T00:00:00Z',
  ...o,
});
const item = (o: Partial<Item> & Pick<Item, 'id' | 'name'>): Item => ({
  list_id: 'l1',
  family_id: 'g1',
  note: null,
  is_done: false,
  done_at: null,
  sort_order: 0,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
  created_by: 'u1',
  ...o,
});

const lists = fetchLists as jest.Mock;
const items = fetchItems as jest.Mock;

let client: QueryClient;
const tree = (ui: ReactElement) => <QueryClientProvider client={client}>{ui}</QueryClientProvider>;
const renderWithClient = (ui: ReactElement) => render(tree(ui));

async function longPress(name: string) {
  await fireEvent(await screen.findByText(name), 'longPress');
}

beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
  resetCurrentGroupStore();
  onlineManager.setOnline(true);
  mockParams = { id: 'l1' };
  client = createQueryClient();
  (fetchMyFamilies as jest.Mock).mockResolvedValue([G1]);
  (fetchFamilyMembers as jest.Mock).mockResolvedValue([{}]);
  lists.mockResolvedValue([
    list({ id: 'inbox', name: '사야할것', kind: 'inbox' }),
    list({ id: 'l1', name: '이마트' }),
    list({ id: 'l2', name: '쿠팡', kind: 'online' }),
  ]);
  items.mockResolvedValue([
    item({ id: 'i1', name: '우유' }),
    item({ id: 'i2', name: '빵' }),
    item({ id: 'i3', name: '계란', is_done: true, done_at: '2026-01-02T00:00:00Z' }),
  ]);
});
afterEach(async () => {
  await cleanup();
  disposeClient(client);
});

describe('selection mode', () => {
  it('starts on long press, shows the count and toggles other rows by tapping', async () => {
    await renderWithClient(<ListDetail />);
    await longPress('우유');
    expect(await screen.findByText('1개 선택됨')).toBeTruthy();
    await fireEvent.press(screen.getByText('빵'));
    expect(await screen.findByText('2개 선택됨')).toBeTruthy();
    // 선택 모드의 탭은 편집 시트를 열지 않는다.
    expect(screen.queryByPlaceholderText('항목 이름')).toBeNull();
    await fireEvent.press(screen.getByText('빵'));
    expect(await screen.findByText('1개 선택됨')).toBeTruthy();
  });

  it('hides the 편집 button while selecting and tapping a name toggles selection, not done', async () => {
    await renderWithClient(<ListDetail />);
    expect((await screen.findAllByRole('button', { name: '편집' })).length).toBeGreaterThan(0);
    await longPress('우유');
    await screen.findByText('1개 선택됨');
    expect(screen.queryByRole('button', { name: '편집' })).toBeNull();
    await fireEvent.press(screen.getByText('빵'));
    expect(await screen.findByText('2개 선택됨')).toBeTruthy();
    expect(updateItem).not.toHaveBeenCalled();
  });

  it('ends when the last item is deselected', async () => {
    await renderWithClient(<ListDetail />);
    await longPress('우유');
    await fireEvent.press(await screen.findByText('우유'));
    await waitFor(() => expect(screen.queryByText(/개 선택됨/)).toBeNull());
    expect(screen.getByText('이마트')).toBeTruthy();
    // 평소처럼 편집 버튼을 누르면 편집 시트가 열린다.
    await fireEvent.press(screen.getAllByRole('button', { name: '편집' })[0]);
    expect(await screen.findByPlaceholderText('항목 이름')).toBeTruthy();
  });

  it('adds to the selection on another long press instead of restarting it', async () => {
    await renderWithClient(<ListDetail />);
    await longPress('우유');
    await screen.findByText('1개 선택됨');
    await longPress('빵');
    expect(await screen.findByText('2개 선택됨')).toBeTruthy();
  });

  it('ends selection mode on the hardware back button', async () => {
    let handler: (() => boolean) | undefined;
    // RN 목의 addEventListener는 jest.fn이라 mockRestore 대신 한 번만 바꾼다.
    jest.spyOn(BackHandler, 'addEventListener').mockImplementationOnce((_, h) => {
      handler = h as () => boolean;
      return { remove: jest.fn() };
    });
    await renderWithClient(<ListDetail />);
    await longPress('우유');
    await screen.findByText('1개 선택됨');
    let handled: boolean | undefined;
    await act(async () => {
      handled = handler?.();
    });
    expect(handled).toBe(true);
    await waitFor(() => expect(screen.queryByText(/개 선택됨/)).toBeNull());
  });

  it('can select finished items too', async () => {
    await renderWithClient(<ListDetail />);
    await longPress('계란');
    expect(await screen.findByText('1개 선택됨')).toBeTruthy();
  });

  it('disables the checkbox and the swipe delete while selecting', async () => {
    await renderWithClient(<ListDetail />);
    await longPress('우유');
    await screen.findByText('1개 선택됨');
    expect(screen.getByRole('checkbox', { name: '우유 완료' })).toBeDisabled();
    expect(
      screen.queryAllByRole('button', { name: '삭제', includeHiddenElements: true })
    ).toHaveLength(0);
    expect(screen.getByRole('button', { name: '우유' }).props.accessibilityActions).toBeUndefined();
    expect(updateItem).not.toHaveBeenCalled();
  });

  it('clears the selection with 취소', async () => {
    await renderWithClient(<ListDetail />);
    await longPress('우유');
    await fireEvent.press(await screen.findByRole('button', { name: '선택 취소' }));
    await waitFor(() => expect(screen.queryByText(/개 선택됨/)).toBeNull());
  });

  it('drops an item that disappears while selected', async () => {
    await renderWithClient(<ListDetail />);
    await longPress('우유');
    await fireEvent.press(await screen.findByText('빵'));
    await screen.findByText('2개 선택됨');
    items.mockResolvedValue([item({ id: 'i2', name: '빵' })]);
    await client.invalidateQueries({ queryKey: qk.items('l1') });
    expect(await screen.findByText('1개 선택됨')).toBeTruthy();
  });

  it('resets when the list changes', async () => {
    const view = await renderWithClient(<ListDetail />);
    await longPress('우유');
    await screen.findByText('1개 선택됨');
    mockParams = { id: 'l2' };
    items.mockResolvedValue([]);
    await view.rerender(tree(<ListDetail />));
    await waitFor(() => expect(screen.queryByText(/개 선택됨/)).toBeNull());
    expect(await screen.findByText('쿠팡')).toBeTruthy();
  });
});

describe('move', () => {
  it('offers the other lists of the group, excluding the current one', async () => {
    await renderWithClient(<ListDetail />);
    await longPress('우유');
    await fireEvent.press(await screen.findByRole('button', { name: '선택 항목 이동' }));
    expect(await screen.findByRole('button', { name: '사야할것' })).toBeTruthy();
    expect(screen.getByRole('button', { name: '쿠팡' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: '이마트' })).toBeNull();
  });

  it('moves the selected items to the chosen list and leaves selection mode', async () => {
    await renderWithClient(<ListDetail />);
    await longPress('우유');
    await fireEvent.press(await screen.findByText('계란'));
    await fireEvent.press(await screen.findByRole('button', { name: '선택 항목 이동' }));
    await fireEvent.press(await screen.findByRole('button', { name: '쿠팡' }));
    await waitFor(() => expect(moveItems).toHaveBeenCalledWith('l2', ['i1', 'i3'], 'l1'));
    await waitFor(() => expect(screen.queryByText(/개 선택됨/)).toBeNull());
    expect(screen.queryByRole('button', { name: '쿠팡' })).toBeNull();
  });

  it('says so when there is no other list to move to', async () => {
    lists.mockResolvedValue([list({ id: 'l1', name: '이마트' })]);
    await renderWithClient(<ListDetail />);
    await longPress('우유');
    await fireEvent.press(await screen.findByRole('button', { name: '선택 항목 이동' }));
    expect(await screen.findByText('이동할 수 있는 목록이 없어요')).toBeTruthy();
  });

  it('closes the move sheet when the selected items disappear', async () => {
    await renderWithClient(<ListDetail />);
    await longPress('우유');
    await fireEvent.press(await screen.findByRole('button', { name: '선택 항목 이동' }));
    expect(await screen.findByRole('button', { name: '쿠팡' })).toBeTruthy();
    items.mockResolvedValue([item({ id: 'i2', name: '빵' })]);
    await client.invalidateQueries({ queryKey: qk.items('l1') });
    await waitFor(() => expect(screen.queryByRole('button', { name: '쿠팡' })).toBeNull());
    expect(moveItems).not.toHaveBeenCalled();
  });

  it('moves only the selected items still in the list when one vanished before picking', async () => {
    await renderWithClient(<ListDetail />);
    await longPress('우유');
    await fireEvent.press(await screen.findByText('빵'));
    await fireEvent.press(await screen.findByRole('button', { name: '선택 항목 이동' }));
    expect(await screen.findByRole('button', { name: '쿠팡' })).toBeTruthy();
    items.mockResolvedValue([item({ id: 'i2', name: '빵' })]);
    await client.invalidateQueries({ queryKey: qk.items('l1') });
    await waitFor(() => expect(screen.queryByText('우유')).toBeNull());
    await fireEvent.press(screen.getByRole('button', { name: '쿠팡' }));
    await waitFor(() => expect(moveItems).toHaveBeenCalledWith('l2', ['i2'], 'l1'));
  });

  it('does not move when the only selected item vanished and a list is picked while the sheet closes', async () => {
    await renderWithClient(<ListDetail />);
    await longPress('우유');
    await fireEvent.press(await screen.findByRole('button', { name: '선택 항목 이동' }));
    expect(await screen.findByRole('button', { name: '쿠팡' })).toBeTruthy();
    const release = holdSheetDismissals();
    items.mockResolvedValue([item({ id: 'i2', name: '빵' })]);
    await act(async () => {
      await client.invalidateQueries({ queryKey: qk.items('l1') });
    });
    await waitFor(() => expect(screen.queryByText(/개 선택됨/)).toBeNull());
    // 닫는 중에도 그려져 있는 목록 버튼을 누른다.
    expect(closingSheetCount()).toBe(1);
    await fireEvent.press(screen.getByRole('button', { name: '쿠팡' }));
    await release();
    // mutation은 비동기로 나가므로 큐가 빌 때까지 기다린 뒤 확인한다.
    await waitFor(() => expect(client.isMutating()).toBe(0));
    expect(client.getMutationCache().getAll()).toHaveLength(0);
    expect(moveItems).not.toHaveBeenCalled();
  });

  it('keeps the selection and moves nothing when the move sheet is dismissed', async () => {
    await renderWithClient(<ListDetail />);
    await longPress('우유');
    await fireEvent.press(await screen.findByRole('button', { name: '선택 항목 이동' }));
    expect(await screen.findByRole('button', { name: '쿠팡' })).toBeTruthy();
    await dismissSheetByUser();
    await waitFor(() => expect(screen.queryByRole('button', { name: '쿠팡' })).toBeNull());
    expect(moveItems).not.toHaveBeenCalled();
    expect(screen.getByText('1개 선택됨')).toBeTruthy();
    // 다시 열면 같은 선택으로 옮길 수 있다.
    await fireEvent.press(screen.getByRole('button', { name: '선택 항목 이동' }));
    await fireEvent.press(await screen.findByRole('button', { name: '쿠팡' }));
    await waitFor(() => expect(moveItems).toHaveBeenCalledWith('l2', ['i1'], 'l1'));
  });

  it('moves from the inbox to other lists without offering itself', async () => {
    mockParams = { id: 'inbox' };
    items.mockResolvedValue([item({ id: 'i1', name: '우유', list_id: 'inbox' })]);
    await renderWithClient(<ListDetail />);
    await longPress('우유');
    await fireEvent.press(await screen.findByRole('button', { name: '선택 항목 이동' }));
    expect(await screen.findByRole('button', { name: '이마트' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: '사야할것' })).toBeNull();
  });
});

const HINT = '항목을 길게 눌러 여러 개를 골라 옮기거나 지울 수 있어요';

describe('selection bar and hint', () => {
  it('shows 이동 and 삭제 at the bottom while selecting and only 취소 in the header', async () => {
    await renderWithClient(<ListDetail />);
    expect(screen.queryByRole('button', { name: '선택 항목 이동' })).toBeNull();
    await longPress('우유');
    await screen.findByText('1개 선택됨');
    expect(screen.getByRole('button', { name: '선택 항목 이동' })).toBeTruthy();
    expect(screen.getByRole('button', { name: '선택 항목 삭제' })).toBeTruthy();
    expect(screen.getByRole('button', { name: '선택 취소' })).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: '선택 취소' }));
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: '선택 항목 이동' })).toBeNull()
    );
  });

  it('pads the item list while selecting so the bar does not cover the last item', async () => {
    await renderWithClient(<ListDetail />);
    await screen.findByText('우유');
    const bottom = () => {
      const style = StyleSheet.flatten(screen.getByTestId('item-list').props.contentContainerStyle);
      return style?.paddingBottom as number;
    };
    const normal = bottom();
    await longPress('우유');
    await screen.findByText('1개 선택됨');
    // 처음 잴 때까지는 어림값으로도 바가 마지막 항목을 가리지 않게 띄운다.
    expect(bottom()).toBeGreaterThan(normal);
    // 잰 바 높이(아래 안전영역 포함) + 여유 16.
    await fireEvent(screen.getByTestId('selection-bar'), 'layout', {
      nativeEvent: { layout: { x: 0, y: 0, width: 390, height: 100 } },
    });
    expect(bottom()).toBe(116);
  });

  it('disables the 항목 추가 input while selecting so the keyboard cannot come back', async () => {
    await renderWithClient(<ListDetail />);
    await screen.findByText('우유');
    expect(screen.getByPlaceholderText('항목 추가').props.editable).not.toBe(false);
    await longPress('우유');
    await screen.findByText('1개 선택됨');
    expect(screen.getByPlaceholderText('항목 추가').props.editable).toBe(false);
    await fireEvent.press(screen.getByRole('button', { name: '선택 취소' }));
    await waitFor(() => expect(screen.queryByText(/개 선택됨/)).toBeNull());
    expect(screen.getByPlaceholderText('항목 추가').props.editable).not.toBe(false);
  });

  it('does not show the hint when the list is empty', async () => {
    items.mockResolvedValue([]);
    await renderWithClient(<ListDetail />);
    await waitFor(() => expect(client.getQueryData(qk.items('l1'))).toEqual([]));
    await waitFor(() =>
      expect(AsyncStorage.getItem).toHaveBeenCalledWith('hint.selectionMode.seen')
    );
    await act(async () => {
      await new Promise((r) => setTimeout(r, 0));
    });
    expect(screen.queryByText(HINT)).toBeNull();
  });

  it('dismisses the keyboard when selection mode starts', async () => {
    const dismiss = jest.spyOn(Keyboard, 'dismiss');
    await renderWithClient(<ListDetail />);
    await screen.findByText('우유');
    dismiss.mockClear();
    await longPress('우유');
    await screen.findByText('1개 선택됨');
    expect(dismiss).toHaveBeenCalled();
    dismiss.mockRestore();
  });

  it('shows the long-press hint once, and hides it after dismiss', async () => {
    await renderWithClient(<ListDetail />);
    expect(await screen.findByText(HINT)).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: '안내 닫기' }));
    expect(screen.queryByText(HINT)).toBeNull();
    expect(AsyncStorage.setItem).toHaveBeenCalledWith('hint.selectionMode.seen', '1');
  });

  it('hides the hint after entering selection mode', async () => {
    await renderWithClient(<ListDetail />);
    expect(await screen.findByText(HINT)).toBeTruthy();
    await longPress('우유');
    await screen.findByText('1개 선택됨');
    await fireEvent.press(screen.getByRole('button', { name: '선택 취소' }));
    await waitFor(() => expect(screen.queryByText(/개 선택됨/)).toBeNull());
    expect(screen.queryByText(HINT)).toBeNull();
    expect(AsyncStorage.setItem).toHaveBeenCalledWith('hint.selectionMode.seen', '1');
  });

  it('does not show the hint when it was seen before', async () => {
    await AsyncStorage.setItem('hint.selectionMode.seen', '1');
    await renderWithClient(<ListDetail />);
    await screen.findByText('우유');
    expect(screen.queryByText(HINT)).toBeNull();
  });
});

describe('move from the edit sheet', () => {
  const pressEdit = async (newName?: string) => {
    await fireEvent.press((await screen.findAllByRole('button', { name: '편집' }))[0]);
    if (newName !== undefined)
      await fireEvent.changeText(await screen.findByPlaceholderText('항목 이름'), newName);
    await fireEvent.press(await screen.findByRole('button', { name: '다른 목록으로 이동' }));
  };

  it('moves one item from the edit sheet after the sheet closes', async () => {
    await renderWithClient(<ListDetail />);
    await pressEdit();
    expect(await screen.findByRole('button', { name: '쿠팡' })).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: '쿠팡' }));
    await waitFor(() => expect(moveItems).toHaveBeenCalledWith('l2', ['i1'], 'l1'));
    // 고친 것이 없으면 저장하지 않는다.
    expect(updateItem).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.queryByRole('button', { name: '쿠팡' })).toBeNull());
  });

  it('saves the edited name before moving, then continues the move', async () => {
    await renderWithClient(<ListDetail />);
    await pressEdit(' 새 이름 ');
    await waitFor(() =>
      expect(updateItem).toHaveBeenCalledWith('i1', { name: '새 이름', note: null })
    );
    expect(await screen.findByRole('button', { name: '쿠팡' })).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: '쿠팡' }));
    await waitFor(() => expect(moveItems).toHaveBeenCalledWith('l2', ['i1'], 'l1'));
  });

  it('does not open the move sheet when the item vanished while the edit sheet closed', async () => {
    await renderWithClient(<ListDetail />);
    await fireEvent.press((await screen.findAllByRole('button', { name: '편집' }))[0]);
    const move = await screen.findByRole('button', { name: '다른 목록으로 이동' });
    const release = holdSheetDismissals();
    await fireEvent.press(move);
    items.mockResolvedValue([item({ id: 'i2', name: '빵' })]);
    await act(async () => {
      await client.invalidateQueries({ queryKey: qk.items('l1') });
    });
    await waitFor(() => expect(client.getQueryData<Item[]>(qk.items('l1'))).toHaveLength(1));
    await release();
    expect(screen.queryByRole('button', { name: '쿠팡' })).toBeNull();
    expect(moveItems).not.toHaveBeenCalled();
  });

  it('does not open the move sheet when every other list was removed while the edit sheet closed', async () => {
    await renderWithClient(<ListDetail />);
    await fireEvent.press((await screen.findAllByRole('button', { name: '편집' }))[0]);
    const move = await screen.findByRole('button', { name: '다른 목록으로 이동' });
    const release = holdSheetDismissals();
    await fireEvent.press(move);
    lists.mockResolvedValue([list({ id: 'l1', name: '이마트' })]);
    await act(async () => {
      await client.invalidateQueries({ queryKey: qk.lists('g1') });
    });
    await waitFor(() => expect(client.getQueryData<List[]>(qk.lists('g1'))).toHaveLength(1));
    // 닫는 시트의 내용은 그대로라서 화면으로는 알 수 없다. 새 목록으로 다시 그려지고 effect가 돌 때까지 비워 준다.
    await act(async () => {
      await new Promise((r) => setTimeout(r, 0));
    });
    await release();
    expect(screen.queryByRole('button', { name: '쿠팡' })).toBeNull();
    expect(screen.queryByText('이동할 수 있는 목록이 없어요')).toBeNull();
    expect(moveItems).not.toHaveBeenCalled();
  });

  it('does not open the move sheet for A when the edit sheet is reopened for B mid-close', async () => {
    await renderWithClient(<ListDetail />);
    const edits = await screen.findAllByRole('button', { name: '편집' });
    await fireEvent.press(edits[0]);
    const move = await screen.findByRole('button', { name: '다른 목록으로 이동' });
    const release = holdSheetDismissals();
    await fireEvent.press(move);
    await fireEvent.press(screen.getAllByRole('button', { name: '편집' })[1]);
    await release();
    expect(screen.queryByRole('button', { name: '쿠팡' })).toBeNull();
    if (screen.queryByPlaceholderText('항목 이름')) await dismissSheetByUser();
    expect(screen.queryByRole('button', { name: '쿠팡' })).toBeNull();
    expect(moveItems).not.toHaveBeenCalled();
  });

  it('hides the move button when there is no other list', async () => {
    lists.mockResolvedValue([list({ id: 'l1', name: '이마트' })]);
    await renderWithClient(<ListDetail />);
    await fireEvent.press((await screen.findAllByRole('button', { name: '편집' }))[0]);
    await screen.findByPlaceholderText('항목 이름');
    expect(screen.queryByRole('button', { name: '다른 목록으로 이동' })).toBeNull();
  });
});

describe('delete selected', () => {
  it('deletes only after confirming, then leaves selection mode', async () => {
    await renderWithClient(<ListDetail />);
    await longPress('우유');
    await fireEvent.press(await screen.findByText('빵'));
    await fireEvent.press(await screen.findByRole('button', { name: '선택 항목 삭제' }));
    expect(await screen.findByText('2개 항목을 삭제할까요?')).toBeTruthy();
    expect(deleteItems).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByRole('button', { name: '삭제' }));
    await waitFor(() => expect(deleteItems).toHaveBeenCalledWith(['i1', 'i2']));
    await waitFor(() => expect(screen.queryByText(/개 선택됨/)).toBeNull());
  });

  it('keeps the original count in the confirmation while it closes', async () => {
    await renderWithClient(<ListDetail />);
    await longPress('우유');
    await fireEvent.press(await screen.findByText('빵'));
    await fireEvent.press(await screen.findByRole('button', { name: '선택 항목 삭제' }));
    expect(await screen.findByText('2개 항목을 삭제할까요?')).toBeTruthy();
    const release = holdSheetDismissals();
    await fireEvent.press(screen.getByRole('button', { name: '삭제' }));
    expect(closingSheetCount()).toBe(1);
    expect(screen.getByText('2개 항목을 삭제할까요?')).toBeTruthy();
    expect(screen.queryByText('0개 항목을 삭제할까요?')).toBeNull();
    await release();
    expect(screen.queryByText(/개 항목을 삭제할까요/)).toBeNull();
  });

  it('closes the confirmation when the selected items disappear', async () => {
    await renderWithClient(<ListDetail />);
    await longPress('우유');
    await fireEvent.press(await screen.findByRole('button', { name: '선택 항목 삭제' }));
    expect(await screen.findByText('1개 항목을 삭제할까요?')).toBeTruthy();
    items.mockResolvedValue([item({ id: 'i2', name: '빵' })]);
    await client.invalidateQueries({ queryKey: qk.items('l1') });
    await waitFor(() => expect(screen.queryByText(/개 항목을 삭제할까요/)).toBeNull());
    expect(deleteItems).not.toHaveBeenCalled();
  });

  it('keeps the selection when the confirmation is cancelled', async () => {
    await renderWithClient(<ListDetail />);
    await longPress('우유');
    await fireEvent.press(await screen.findByRole('button', { name: '선택 항목 삭제' }));
    await fireEvent.press(await screen.findByRole('button', { name: '취소' }));
    await waitFor(() => expect(screen.queryByText('1개 항목을 삭제할까요?')).toBeNull());
    expect(deleteItems).not.toHaveBeenCalled();
    expect(screen.getByText('1개 선택됨')).toBeTruthy();
  });
});
