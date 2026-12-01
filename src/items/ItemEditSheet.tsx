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

/** name이 없으면 이름은 그대로 두고 메모만 고친다. */
type SaveInput = { id: string; name?: string; note: string | null };

type Props = {
  item: Item | null;
  onClose: () => void;
  onSave: (input: SaveInput) => void;
  /** 있을 때만 '다른 목록으로 이동' 버튼을 보인다. 한 번 열 때 한 번만 불린다. 고친 이름·메모가 저장할 수 있는 값이면 그 직전에 onSave가 먼저 불린다. */
  onMove?: (item: Item) => void;
  /** 시트의 닫는 애니메이션이 끝난 뒤 불린다. */
  onClosed?: () => void;
};

/** 항목 이름/메모 편집. item이 null이면 닫혀 있다. */
export function ItemEditSheet({ item, onClose, onSave, onMove, onClosed }: Props) {
  const open = item !== null;
  // 닫는 동안에는 닫기 전 항목을 그대로 보인다.
  const shown = useLastWhileOpen(item, open);
  // 닫는 동안에도 버튼이 눌리므로 한 번 열 때 저장과 이동 중 먼저 누른 하나만 받는다.
  const acted = useRef(false);
  useEffect(() => {
    if (open) acted.current = false;
  }, [open]);
  const save = (input: SaveInput) => {
    if (acted.current) return;
    acted.current = true;
    onSave(input);
  };
  // edits가 있으면 이동 전에 먼저 저장한다(이동과 함께 한 번만).
  const move = onMove
    ? (it: Item, edits: SaveInput | null) => {
        if (acted.current) return;
        acted.current = true;
        if (edits) onSave(edits);
        onMove(it);
      }
    : undefined;
  return (
    <Sheet open={open} onOpenChange={(o) => !o && onClose()} onClosed={onClosed}>
      {shown ? <EditForm key={shown.id} item={shown} onSave={save} onMove={move} /> : null}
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
  onMove?: (item: Item, edits: SaveInput | null) => void;
}) {
  const [name, setName] = useState(item.name);
  const [note, setNote] = useState(item.note ?? '');
  const trimmed = normalizeName(name);
  const normalizedNote = normalizeName(note);

  // 이동할 때, 고친 이름·메모가 저장할 수 있는 값이면 함께 저장한다(저장과 같은 정리).
  // 이름이 비었으면 이름은 원래 값 그대로 두고 메모만 저장한다.
  const noteChanged = normalizedNote !== (item.note ?? null);
  const nameChanged = !!trimmed && trimmed !== item.name;
  const edits: SaveInput | null =
    nameChanged || noteChanged
      ? { id: item.id, ...(trimmed ? { name: trimmed } : {}), note: normalizedNote }
      : null;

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
          size="lg"
          disabled={!trimmed}
          onPress={() => trimmed && onSave({ id: item.id, name: trimmed, note: normalizedNote })}>
          <Text>저장</Text>
        </Button>
        {onMove ? (
          <Button size="lg" variant="outline" onPress={() => onMove(item, edits)}>
            <Icon as={ArrowRightLeft} />
            <Text>다른 목록으로 이동</Text>
          </Button>
        ) : null}
      </SheetFooter>
    </>
  );
}
