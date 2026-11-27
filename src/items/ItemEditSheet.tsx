import { ArrowRightLeft } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Sheet,
  SheetFooter,
  SheetHeader,
  SheetInput,
  SheetTitle,
  useLastWhileOpen,
} from '@/components/ui/sheet';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { MAX_LENGTH, normalizeName } from '@/src/lib/text';
import type { Item } from './item-api';

type Props = {
  item: Item | null;
  onClose: () => void;
  onSave: (input: { id: string; name: string; note: string | null }) => void;
  /** 있을 때만 '다른 목록으로 이동' 버튼을 보인다. 한 번 열 때 한 번만 불린다. */
  onMove?: (item: Item) => void;
  /** 시트의 닫는 애니메이션이 끝난 뒤 불린다. */
  onClosed?: () => void;
};

/** 항목 이름/메모 편집. item이 null이면 닫혀 있다. */
export function ItemEditSheet({ item, onClose, onSave, onMove, onClosed }: Props) {
  const open = item !== null;
  // 닫는 동안에는 닫기 전 항목을 그대로 보인다.
  const shown = useLastWhileOpen(item, open);
  // 닫는 동안에도 버튼이 눌리므로 한 번 열 때 이동은 한 번만 받는다.
  const moved = useRef(false);
  useEffect(() => {
    if (open) moved.current = false;
  }, [open]);
  const move = onMove
    ? (it: Item) => {
        if (moved.current) return;
        moved.current = true;
        onMove(it);
      }
    : undefined;
  return (
    <Sheet open={open} onOpenChange={(o) => !o && onClose()} onClosed={onClosed}>
      {shown ? <EditForm key={shown.id} item={shown} onSave={onSave} onMove={move} /> : null}
    </Sheet>
  );
}

function EditForm({
  item,
  onSave,
  onMove,
}: {
  item: Item;
  onSave: Props['onSave'];
  onMove?: Props['onMove'];
}) {
  const [name, setName] = useState(item.name);
  const [note, setNote] = useState(item.note ?? '');
  const trimmed = normalizeName(name);

  return (
    <>
      <SheetHeader>
        <SheetTitle>항목 편집</SheetTitle>
      </SheetHeader>
      <SheetInput
        placeholder="항목 이름"
        value={name}
        onChangeText={setName}
        maxLength={MAX_LENGTH.itemName}
        autoFocus
      />
      <SheetInput
        placeholder="메모"
        value={note}
        onChangeText={setNote}
        maxLength={MAX_LENGTH.itemNote}
      />
      <SheetFooter>
        <Button
          disabled={!trimmed}
          onPress={() =>
            trimmed && onSave({ id: item.id, name: trimmed, note: normalizeName(note) })
          }>
          <Text>저장</Text>
        </Button>
        {onMove ? (
          <Button variant="outline" onPress={() => onMove(item)}>
            <Icon as={ArrowRightLeft} />
            <Text>다른 목록으로 이동</Text>
          </Button>
        ) : null}
      </SheetFooter>
    </>
  );
}
