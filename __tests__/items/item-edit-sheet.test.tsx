import { fireEvent, render, screen } from '@testing-library/react-native';
import { ItemEditSheet } from '@/src/items/ItemEditSheet';
import { holdSheetDismissals } from '@/test-utils/bottom-sheet';
import type { Item } from '@/src/items/item-api';

const base = {
  list_id: 'l1',
  family_id: 'f1',
  done: false,
  created_at: '2026-01-01T00:00:00Z',
} as unknown as Item;
const itemA = { ...base, id: 'a', name: 'A 이름', note: 'A 메모' } as Item;
const itemB = { ...base, id: 'b', name: 'B 이름', note: null } as Item;

describe('ItemEditSheet', () => {
  it('switching from item A to item B shows B values', async () => {
    const { rerender } = await render(
      <ItemEditSheet item={itemA} onClose={jest.fn()} onSave={jest.fn()} />
    );
    expect(screen.getByDisplayValue('A 이름')).toBeTruthy();
    await rerender(<ItemEditSheet item={null} onClose={jest.fn()} onSave={jest.fn()} />);
    await rerender(<ItemEditSheet item={itemB} onClose={jest.fn()} onSave={jest.fn()} />);
    expect(screen.getByDisplayValue('B 이름')).toBeTruthy();
    expect(screen.queryByDisplayValue('A 이름')).toBeNull();
  });

  it('save sends trimmed name and note', async () => {
    const onSave = jest.fn();
    await render(<ItemEditSheet item={itemA} onClose={jest.fn()} onSave={onSave} />);
    await fireEvent.changeText(screen.getByDisplayValue('A 이름'), '  새 이름  ');
    await fireEvent.changeText(screen.getByDisplayValue('A 메모'), '  새 메모 ');
    await fireEvent.press(screen.getByRole('button', { name: '저장' }));
    expect(onSave).toHaveBeenCalledWith({ id: 'a', name: '새 이름', note: '새 메모' });
  });

  it('keeps showing the item while the sheet closes', async () => {
    const { rerender } = await render(
      <ItemEditSheet item={itemA} onClose={jest.fn()} onSave={jest.fn()} />
    );
    const release = holdSheetDismissals();
    await rerender(<ItemEditSheet item={null} onClose={jest.fn()} onSave={jest.fn()} />);
    expect(screen.getByDisplayValue('A 이름')).toBeTruthy();
    await release();
    expect(screen.queryByDisplayValue('A 이름')).toBeNull();
  });

  it('shows 다른 목록으로 이동 only when onMove is given and calls it with the shown item', async () => {
    const onMove = jest.fn();
    const onSave = jest.fn();
    const { rerender } = await render(
      <ItemEditSheet item={itemA} onClose={jest.fn()} onSave={onSave} onMove={onMove} />
    );
    await fireEvent.press(screen.getByRole('button', { name: '다른 목록으로 이동' }));
    expect(onMove).toHaveBeenCalledWith(itemA);
    expect(onSave).not.toHaveBeenCalled();
    await rerender(<ItemEditSheet item={null} onClose={jest.fn()} onSave={jest.fn()} />);
    await rerender(<ItemEditSheet item={itemA} onClose={jest.fn()} onSave={jest.fn()} />);
    expect(screen.queryByRole('button', { name: '다른 목록으로 이동' })).toBeNull();
  });

  it('saves changed name and note (normalized) before moving', async () => {
    const calls: string[] = [];
    const onSave = jest.fn(() => calls.push('save'));
    const onMove = jest.fn(() => calls.push('move'));
    await render(
      <ItemEditSheet item={itemA} onClose={jest.fn()} onSave={onSave} onMove={onMove} />
    );
    await fireEvent.changeText(screen.getByDisplayValue('A 이름'), '  새 이름  ');
    await fireEvent.changeText(screen.getByDisplayValue('A 메모'), '   ');
    await fireEvent.press(screen.getByRole('button', { name: '다른 목록으로 이동' }));
    expect(onSave).toHaveBeenCalledWith({ id: 'a', name: '새 이름', note: null });
    expect(onMove).toHaveBeenCalledWith(itemA);
    expect(calls).toEqual(['save', 'move']);
  });

  it('saves a note-only change before moving', async () => {
    const onSave = jest.fn();
    const onMove = jest.fn();
    await render(
      <ItemEditSheet item={itemB} onClose={jest.fn()} onSave={onSave} onMove={onMove} />
    );
    await fireEvent.changeText(screen.getByPlaceholderText('메모'), ' 메모 ');
    await fireEvent.press(screen.getByRole('button', { name: '다른 목록으로 이동' }));
    expect(onSave).toHaveBeenCalledWith({ id: 'b', name: 'B 이름', note: '메모' });
    expect(onMove).toHaveBeenCalledTimes(1);
  });

  it('saves only the memo on move when the edited name is empty', async () => {
    const onSave = jest.fn();
    const onMove = jest.fn();
    await render(
      <ItemEditSheet item={itemA} onClose={jest.fn()} onSave={onSave} onMove={onMove} />
    );
    await fireEvent.changeText(screen.getByDisplayValue('A 이름'), '   ');
    await fireEvent.changeText(screen.getByDisplayValue('A 메모'), '바뀐 메모');
    await fireEvent.press(screen.getByRole('button', { name: '다른 목록으로 이동' }));
    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onSave).toHaveBeenCalledWith({ id: 'a', note: '바뀐 메모' });
    expect(onMove).toHaveBeenCalledWith(itemA);
  });

  it('moves without saving when the name is empty and the memo is unchanged', async () => {
    const onSave = jest.fn();
    const onMove = jest.fn();
    await render(
      <ItemEditSheet item={itemA} onClose={jest.fn()} onSave={onSave} onMove={onMove} />
    );
    await fireEvent.changeText(screen.getByDisplayValue('A 이름'), '   ');
    await fireEvent.press(screen.getByRole('button', { name: '다른 목록으로 이동' }));
    expect(onSave).not.toHaveBeenCalled();
    expect(onMove).toHaveBeenCalledWith(itemA);
  });

  it('ignores 저장 after 이동 was pressed while the sheet closes', async () => {
    const onSave = jest.fn();
    const onMove = jest.fn();
    await render(
      <ItemEditSheet item={itemA} onClose={jest.fn()} onSave={onSave} onMove={onMove} />
    );
    holdSheetDismissals();
    await fireEvent.changeText(screen.getByDisplayValue('A 이름'), '새 이름');
    await fireEvent.press(screen.getByRole('button', { name: '다른 목록으로 이동' }));
    await fireEvent.press(screen.getByRole('button', { name: '저장' }));
    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onMove).toHaveBeenCalledTimes(1);
  });

  it('ignores 이동 after 저장 was pressed while the sheet closes', async () => {
    const onSave = jest.fn();
    const onMove = jest.fn();
    await render(
      <ItemEditSheet item={itemA} onClose={jest.fn()} onSave={onSave} onMove={onMove} />
    );
    holdSheetDismissals();
    await fireEvent.changeText(screen.getByDisplayValue('A 이름'), '새 이름');
    await fireEvent.press(screen.getByRole('button', { name: '저장' }));
    await fireEvent.press(screen.getByRole('button', { name: '다른 목록으로 이동' }));
    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onMove).not.toHaveBeenCalled();
  });

  it('does not save on move when nothing changed (whitespace only)', async () => {
    const onSave = jest.fn();
    const onMove = jest.fn();
    await render(
      <ItemEditSheet item={itemA} onClose={jest.fn()} onSave={onSave} onMove={onMove} />
    );
    await fireEvent.changeText(screen.getByDisplayValue('A 이름'), ' A 이름 ');
    await fireEvent.press(screen.getByRole('button', { name: '다른 목록으로 이동' }));
    expect(onSave).not.toHaveBeenCalled();
    expect(onMove).toHaveBeenCalledTimes(1);
  });

  it('calls onMove once per opening even when the button is pressed twice', async () => {
    const onMove = jest.fn();
    await render(
      <ItemEditSheet item={itemA} onClose={jest.fn()} onSave={jest.fn()} onMove={onMove} />
    );
    holdSheetDismissals();
    const button = screen.getByRole('button', { name: '다른 목록으로 이동' });
    await fireEvent.press(button);
    await fireEvent.press(button);
    expect(onMove).toHaveBeenCalledTimes(1);
  });

  it('saves the edits only once when move is pressed twice', async () => {
    const onSave = jest.fn();
    const onMove = jest.fn();
    await render(
      <ItemEditSheet item={itemA} onClose={jest.fn()} onSave={onSave} onMove={onMove} />
    );
    holdSheetDismissals();
    await fireEvent.changeText(screen.getByDisplayValue('A 이름'), '새 이름');
    const button = screen.getByRole('button', { name: '다른 목록으로 이동' });
    await fireEvent.press(button);
    await fireEvent.press(button);
    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onMove).toHaveBeenCalledTimes(1);
  });

  it('passes onClosed to the sheet once the close finishes', async () => {
    const onClosed = jest.fn();
    const { rerender } = await render(
      <ItemEditSheet item={itemA} onClose={jest.fn()} onSave={jest.fn()} onClosed={onClosed} />
    );
    const release = holdSheetDismissals();
    await rerender(
      <ItemEditSheet item={null} onClose={jest.fn()} onSave={jest.fn()} onClosed={onClosed} />
    );
    expect(onClosed).not.toHaveBeenCalled();
    await release();
    expect(onClosed).toHaveBeenCalledTimes(1);
  });
});
