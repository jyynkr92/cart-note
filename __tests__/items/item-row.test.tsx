import { fireEvent, render, screen } from '@testing-library/react-native';
import { ItemRow } from '@/src/items/ItemRow';
import type { Item } from '@/src/items/item-api';

const item = { id: 'i1', name: '우유', note: null, is_done: false } as unknown as Item;

describe('ItemRow delete button', () => {
  it('calls onDelete once even if the trash button is pressed twice', async () => {
    const onDelete = jest.fn();
    await render(
      <ItemRow item={item} onToggle={jest.fn()} onEdit={jest.fn()} onDelete={onDelete} />
    );
    const trash = screen.getByRole('button', { name: '삭제' });
    await fireEvent.press(trash);
    await fireEvent.press(trash);
    expect(onDelete).toHaveBeenCalledTimes(1);
  });

  it('allows deleting again once the row is shown with a different item', async () => {
    const onDelete = jest.fn();
    const props = { onToggle: jest.fn(), onEdit: jest.fn(), onDelete };
    const { rerender } = await render(<ItemRow item={item} {...props} />);
    await fireEvent.press(screen.getByRole('button', { name: '삭제' }));
    await rerender(<ItemRow item={{ ...item, id: 'i2' }} {...props} />);
    await fireEvent.press(screen.getByRole('button', { name: '삭제' }));
    expect(onDelete).toHaveBeenCalledTimes(2);
  });
});
