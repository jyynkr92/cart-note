import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useRef, useState } from 'react';

/** 처음 한 번만 보이는 안내. 저장소에 key가 '1'이면 숨긴다. 읽는 중에는 숨기고, 읽기에 실패하면 보인다. */
export function useOnceHint(key: string): { visible: boolean; dismiss: () => void } {
  const [visible, setVisible] = useState(false);
  // 읽는 도중에 이미 닫았다면 늦게 온 읽기 결과가 다시 보이게 하지 않는다.
  const dismissed = useRef(false);

  useEffect(() => {
    let cancelled = false;
    dismissed.current = false;
    AsyncStorage.getItem(key)
      .then((v) => v === '1')
      .catch(() => false)
      .then((seen) => {
        if (!cancelled && !seen && !dismissed.current) setVisible(true);
      });
    return () => {
      cancelled = true;
    };
  }, [key]);

  const dismiss = useCallback(() => {
    dismissed.current = true;
    setVisible(false);
    AsyncStorage.setItem(key, '1').catch(() => {});
  }, [key]);

  return { visible, dismiss };
}
