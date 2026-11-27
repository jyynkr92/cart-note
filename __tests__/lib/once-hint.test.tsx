import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { useOnceHint } from '@/src/lib/once-hint';

const KEY = 'hint.selectionMode.seen';

beforeEach(async () => {
  jest.restoreAllMocks();
  await AsyncStorage.clear();
});

describe('useOnceHint', () => {
  it('is hidden when the key is stored', async () => {
    await AsyncStorage.setItem(KEY, '1');
    const { result } = await renderHook(() => useOnceHint(KEY));
    await waitFor(() => expect(AsyncStorage.getItem).toHaveBeenCalledWith(KEY));
    await act(async () => {});
    expect(result.current.visible).toBe(false);
  });

  it('is hidden while reading, then visible when the key is missing', async () => {
    let finish: (v: string | null) => void = () => {};
    jest
      .spyOn(AsyncStorage, 'getItem')
      .mockReturnValueOnce(new Promise((resolve) => (finish = resolve)));
    const { result } = await renderHook(() => useOnceHint(KEY));
    expect(result.current.visible).toBe(false);
    await act(async () => finish(null));
    expect(result.current.visible).toBe(true);
  });

  it('is visible when reading storage fails', async () => {
    jest.spyOn(AsyncStorage, 'getItem').mockRejectedValueOnce(new Error('boom'));
    const { result } = await renderHook(() => useOnceHint(KEY));
    await waitFor(() => expect(result.current.visible).toBe(true));
  });

  it('dismiss hides it and stores the key', async () => {
    const { result } = await renderHook(() => useOnceHint(KEY));
    await waitFor(() => expect(result.current.visible).toBe(true));
    await act(async () => {
      result.current.dismiss();
    });
    expect(result.current.visible).toBe(false);
    expect(AsyncStorage.setItem).toHaveBeenCalledWith(KEY, '1');
  });

  it('ignores a failing write', async () => {
    jest.spyOn(AsyncStorage, 'setItem').mockRejectedValueOnce(new Error('boom'));
    const { result } = await renderHook(() => useOnceHint(KEY));
    await waitFor(() => expect(result.current.visible).toBe(true));
    await act(async () => {
      result.current.dismiss();
    });
    expect(result.current.visible).toBe(false);
  });
});
