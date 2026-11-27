import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { ItemRow } from '@/src/items/ItemRow';
import type { Item } from '@/src/items/item-api';

const item = { id: 'i1', name: '우유', note: null, is_done: false } as unknown as Item;

// 줄 본문(이름을 누르는 버튼)에 달린 접근성 동작으로 지운다. Jest에서는 제스처가 돌지 않아 줄이 늘 닫혀 있다.
const row = () => screen.getByRole('button', { name: '우유' });
const fireDeleteAction = () =>
  fireEvent(row(), 'accessibilityAction', { nativeEvent: { actionName: 'delete' } });

describe('ItemRow accessibility', () => {
  it('hides the trash button from the accessibility tree while the row is closed', async () => {
    await render(
      <ItemRow item={item} onToggle={jest.fn()} onEdit={jest.fn()} onDelete={jest.fn()} />
    );
    expect(screen.queryByRole('button', { name: '삭제' })).toBeNull();
    expect(screen.getByRole('button', { name: '삭제', includeHiddenElements: true })).toBeTruthy();
  });

  it('offers a 삭제 accessibility action on the row that calls onDelete', async () => {
    const onDelete = jest.fn();
    await render(
      <ItemRow item={item} onToggle={jest.fn()} onEdit={jest.fn()} onDelete={onDelete} />
    );
    expect(row().props.accessibilityActions).toEqual([{ name: 'delete', label: '삭제' }]);
    await fireDeleteAction();
    expect(onDelete).toHaveBeenCalledTimes(1);
    expect(onDelete).toHaveBeenCalledWith(item);
  });

  it('has no delete action while selecting', async () => {
    const onDelete = jest.fn();
    await render(
      <ItemRow item={item} onToggle={jest.fn()} onEdit={jest.fn()} onDelete={onDelete} selecting />
    );
    expect(row().props.accessibilityActions ?? []).toEqual([]);
    await fireDeleteAction();
    expect(onDelete).not.toHaveBeenCalled();
  });
});

describe('ItemRow delete guard', () => {
  afterEach(() => jest.useRealTimers());

  it('calls onDelete once even if delete is triggered twice', async () => {
    const onDelete = jest.fn();
    await render(
      <ItemRow item={item} onToggle={jest.fn()} onEdit={jest.fn()} onDelete={onDelete} />
    );
    await fireDeleteAction();
    await fireDeleteAction();
    expect(onDelete).toHaveBeenCalledTimes(1);
  });

  it('allows deleting again once the row is shown with a different item', async () => {
    const onDelete = jest.fn();
    const props = { onToggle: jest.fn(), onEdit: jest.fn(), onDelete };
    const { rerender } = await render(<ItemRow item={item} {...props} />);
    await fireDeleteAction();
    await rerender(<ItemRow item={{ ...item, id: 'i2' }} {...props} />);
    await fireDeleteAction();
    expect(onDelete).toHaveBeenCalledTimes(2);
  });

  it('allows retrying 1s after a delete that left the row in place', async () => {
    jest.useFakeTimers();
    const onDelete = jest.fn();
    await render(
      <ItemRow item={item} onToggle={jest.fn()} onEdit={jest.fn()} onDelete={onDelete} />
    );
    await fireDeleteAction();
    await act(async () => {
      jest.advanceTimersByTime(999);
    });
    await fireDeleteAction();
    expect(onDelete).toHaveBeenCalledTimes(1);
    await act(async () => {
      jest.advanceTimersByTime(1);
    });
    await fireDeleteAction();
    expect(onDelete).toHaveBeenCalledTimes(2);
  });
});
