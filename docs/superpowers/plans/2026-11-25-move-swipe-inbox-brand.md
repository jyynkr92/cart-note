# 항목 이동 찾기 쉽게·밀어서 삭제·사야할것 구분·브랜드 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 항목 이동을 편집 시트와 선택 모드 아래 버튼에서 찾기 쉽게 하고, Mail식 밀어서 삭제, 홈 사야할것 강조 카드, Cart Note 아이콘·스플래시·주황 메인 컬러를 넣는다.

**Architecture:** 기존 화면(`app/(app)/index.tsx`, `app/(app)/list/[id]/index.tsx`)과 컴포넌트(`ItemEditSheet`, `ItemRow`, `ListCard`)를 고친다. 이동은 기존 `moveItems` mutation과 `MoveSheet`를 그대로 쓰고, 옮길 id 목록만 화면 상태로 분리한다. 색은 CSS 변수(`global.css`)와 내비게이션 테마(`lib/theme.ts`)를 같은 값으로 바꾸고, 아이콘은 SVG 원본 + 생성 스크립트로 만든다.

**Tech Stack:** Expo 58, React Native, NativeWind, @gorhom/bottom-sheet(`components/ui/sheet.tsx`), react-native-gesture-handler `ReanimatedSwipeable`, react-native-reanimated 4 / react-native-worklets, expo-haptics(새로), @resvg/resvg-js(새 devDependency), Jest + @testing-library/react-native.

**Spec:** `docs/superpowers/specs/2026-11-25-move-swipe-inbox-brand-design.md`

## Global Constraints

- 브랜드 색 `#DD7C3C` = HSL `24 70% 55%`. 채운 버튼·체크박스 primary `#B85A23` = `22 68% 43%`, primary-foreground 흰색 `0 0% 100%`.
- 다크 모드 primary `24 70% 55%`, primary-foreground `#171717` = `0 0% 9%`.
- `brand-soft` `#FBEFE6` = `26 72% 94%`, 사야할것 카드 테두리 `#F3CDB2` = `25 73% 83%`. ring = `24 70% 55%`(라이트·다크).
- 사야할것 카드 한 줄 설명: `장소 관계없이 사야할것 모음` (정확히 이 글자).
- 소제목: `내 목록`. 편집 시트 버튼: `다른 목록으로 이동`. 첫 사용 안내: `항목을 길게 눌러 여러 개를 골라 옮기거나 지울 수 있어요`. 안내 저장 키: `hint.selectionMode.seen`.
- 휴지통 액션 접근성 이름 `삭제`. 끝까지 밀기 문턱 = 줄 실제 폭의 50%. 문턱을 넘으면 햅틱 `Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)` 한 번. 끝까지 밀어 놓으면 확인 없이 `onDelete`.
- 아이콘은 lucide SVG만(이모지 금지): `ArrowRightLeft`, `Trash2`, `ShoppingBasket`.
- 시트 내용 컨테이너는 `components/ui/sheet.tsx`가 정한다(lint `no-restricted-imports`). 시트 입력 칸은 `SheetInput`.
- 새 의존성은 `expo-haptics`(`npx expo install expo-haptics`), `@resvg/resvg-js`(devDependency)만.
- 반드시 지킬 교훈(구현·리뷰 모두): `docs/solutions/ui-bugs/bottom-sheet-content-during-close-animation.md`, `docs/solutions/ui-bugs/bottom-sheet-nested-scrollable-cuts-off-content.md`, `docs/solutions/ui-bugs/bottom-sheet-controlled-input-breaks-korean-ime.md`, `docs/solutions/ui-bugs/reorderable-list-data-change-mid-drag-moves-wrong-item.md`, `docs/solutions/logic-errors/offline-queue-replay-must-carry-targets-and-reassert-intent.md`.
- 명령: `npm test`, `npm run typecheck`, `npm run lint`(경고 22 한도).

## Review Focus

1. 편집 시트의 "다른 목록으로 이동"을 닫히는 동안 두 번 누르면 이동 시트가 두 번 열리거나 두 번 옮기면 안 된다 — Task 3에 테스트.
2. 편집 시트가 닫히는 사이 그 항목이 다른 가족에 의해 지워졌으면 이동 시트를 열지 않는다 — Task 3에 테스트.
3. 끝까지 밀었다가 문턱 아래로 되돌린 뒤 놓으면 지워지지 않는다(놓는 순간의 거리만 본다) — Task 5에 순수 함수 테스트.
4. 선택 모드 아래 버튼이 마지막 항목을 가리지 않는다(선택 중 목록 아래 여백) — Task 4에 테스트.
5. 첫 사용 안내 저장소 읽기가 실패해도 화면이 깨지지 않고 안내를 보인다 — Task 4에 테스트.

---

### Task 1: 메인 컬러와 브랜드 색

**Files:**
- Modify: `global.css` (`:root`, `.dark:root`의 `--primary`, `--primary-foreground`, `--ring`)
- Modify: `lib/theme.ts` (`THEME.light/dark.primary`, `primaryForeground`, `ring`)
- Modify: `tailwind.config.js` (`colors.brand` = `{ DEFAULT: 'hsl(24 70% 55%)', soft: 'hsl(26 72% 94%)', border: 'hsl(25 73% 83%)' }`)
- Test: `__tests__/ui/theme.test.ts` (새)

**Interfaces:**
- Produces: Tailwind 클래스 `bg-brand`, `text-brand`, `bg-brand-soft`, `border-brand-border`; `THEME.light.primary === 'hsl(22 68% 43%)'`.

- [ ] **Step 1: Write the failing test** `__tests__/ui/theme.test.ts`

```ts
import { THEME } from '@/lib/theme';
import { readFileSync } from 'fs';

it('uses the orange primary in light and dark', () => {
  expect(THEME.light.primary).toBe('hsl(22 68% 43%)');
  expect(THEME.light.primaryForeground).toBe('hsl(0 0% 100%)');
  expect(THEME.dark.primary).toBe('hsl(24 70% 55%)');
  expect(THEME.dark.primaryForeground).toBe('hsl(0 0% 9%)');
});

it('keeps global.css in step with THEME', () => {
  const css = readFileSync('global.css', 'utf8');
  expect(css).toMatch(/:root\s*{[^}]*--primary:\s*22 68% 43%;[^}]*--primary-foreground:\s*0 0% 100%;/);
  expect(css).toMatch(/\.dark:root\s*{[^}]*--primary:\s*24 70% 55%;[^}]*--primary-foreground:\s*0 0% 9%;/);
});
```
(Read `global.css` first and adjust the selector regex to its actual dark selector if it differs; the asserted values stay.)

- [ ] **Step 2:** Run `npx jest __tests__/ui/theme.test.ts` — FAIL (old values).
- [ ] **Step 3:** Change the values in `global.css`, `lib/theme.ts` (ring too: `hsl(24 70% 55%)`), add `brand` colors to `tailwind.config.js`.
- [ ] **Step 4:** Run `npx jest __tests__/ui/theme.test.ts` — PASS; `npm test` — all pass (no snapshot depends on the old colour).
- [ ] **Step 5: Commit** `feat: 메인 컬러를 주황 계열로 바꾸고 브랜드 색을 추가한다`

### Task 2: 홈의 사야할것 강조 카드와 "내 목록" 소제목

**Files:**
- Modify: `src/lists/ListCard.tsx` (inbox일 때 강조 모양)
- Modify: `app/(app)/index.tsx` (ListHeaderComponent에 소제목)
- Test: `__tests__/lists/list-card.test.tsx`, `__tests__/home.test.tsx`

**Interfaces:**
- Consumes: Task 1의 `bg-brand-soft`, `border-brand-border`, `text-brand`.
- Produces: 없음(화면 전용).

- [ ] **Step 1: Write the failing tests**

`list-card.test.tsx`:
```tsx
it('shows the inbox as a highlighted card with its description', async () => {
  await render(<ListCard list={list({ id: 'l0', name: '사야할것', kind: 'inbox' })} onPress={jest.fn()} />);
  expect(screen.getByText('장소 관계없이 사야할것 모음')).toBeTruthy();
  expect(screen.getByTestId('inbox-card')).toBeTruthy();
});
it('does not show the inbox description on other lists', async () => {
  await render(<ListCard list={list({ id: 'l1', name: '이마트' })} onPress={jest.fn()} />);
  expect(screen.queryByText('장소 관계없이 사야할것 모음')).toBeNull();
});
```
`home.test.tsx` (in `describe('reordering')`):
```tsx
it('labels the draggable lists 내 목록 below the inbox', async () => {
  await renderWithClient(<Home />);
  await screen.findByText('이마트');
  expect(screen.getByText('내 목록')).toBeTruthy();
});
```
and outside that describe, with only the inbox in `fetchLists`:
```tsx
it('hides 내 목록 when there are no lists besides the inbox', async () => { /* lists → [inbox only] */
  expect(screen.queryByText('내 목록')).toBeNull();
});
```

- [ ] **Step 2:** Run the two files — the new tests FAIL.
- [ ] **Step 3:** In `ListCard`, for `kind === 'inbox'` render the card with `testID="inbox-card"`, classes `bg-brand-soft border-brand-border`, a `ShoppingBasket` icon `text-brand size-5`, the name, and below it `<Text className="text-xs text-muted-foreground">장소 관계없이 사야할것 모음</Text>`; the count stays on the right. In `Home`'s `ListHeaderComponent`, after the inbox cards render `<Text className="px-1 pb-2 text-sm font-medium text-muted-foreground">내 목록</Text>` only when `shown.length > 0`. Keep `data={shown}` and the drag-freeze logic untouched.
- [ ] **Step 4:** Run both files — PASS; `npm test` — all pass.
- [ ] **Step 5: Commit** `feat: 홈에서 사야할것을 강조 카드로 나누고 내 목록 소제목을 붙인다`

### Task 3: 편집 시트에서 다른 목록으로 이동

**Files:**
- Modify: `src/items/ItemEditSheet.tsx`
- Modify: `app/(app)/list/[id]/index.tsx` (옮길 id 상태, 편집 → 이동 연결)
- Test: `__tests__/items/item-edit-sheet.test.tsx`, `__tests__/items/move.test.tsx`

**Interfaces:**
- Produces: `ItemEditSheet` props 추가 — `onMove?: (item: Item) => void`(있을 때만 버튼 표시), `onClosed?: () => void`(시트의 `Sheet onClosed`로 그대로 전달).
- Produces: 화면 상태 `moveIds: string[]`. `MoveSheet`의 `onSelect`는 `moveItems.mutate({ fromListId: listId, toListId, ids: moveIds })`를 부른다(선택 모드도 이 값을 쓴다 — 선택 모드에서 이동을 누를 때 `setMoveIds(selectedIds)`).

- [ ] **Step 1: Write the failing tests**

`item-edit-sheet.test.tsx`:
```tsx
it('shows 다른 목록으로 이동 only when onMove is given and calls it with the shown item', ...)
// render with onMove → getByRole('button', { name: '다른 목록으로 이동' }) → press → onMove called with the item
// render without onMove → queryByRole(...) is null
it('accepts one move press per opening (no double move while closing)', ...)
// holdSheetDismissals(); press the button twice → onMove called once
```
`move.test.tsx` (list detail):
```tsx
it('moves one item from the edit sheet after the sheet closes', async () => {
  // press 편집 on 우유 → press 다른 목록으로 이동 → MoveSheet opens ('다른 목록으로 이동' title + list buttons)
  // press target list → moveItems called with { fromListId: 'l1', toListId: 'l2', ids: ['i1'] }
  // name/note edits are not saved (updateItem not called)
});
it('does not open the move sheet when the item vanished while the edit sheet closed', async () => {
  // holdSheetDismissals(); press 이동 in the edit sheet; remove 우유 from the items cache (realtime delete);
  // release the dismissal → MoveSheet is not open, moveItems not called
});
it('hides the move button when there is no other list', ...) // lists → [current only]
```

- [ ] **Step 2:** Run both files — new tests FAIL.
- [ ] **Step 3:** `ItemEditSheet`: below 저장 inside `SheetFooter`, when `onMove` is set, an `outline` `Button` with `ArrowRightLeft` icon + `<Text>다른 목록으로 이동</Text>`; pressing it calls `onMove(shownItem)` once per opening (guard with a ref reset when `open` becomes true) — do not call `onSave`. Pass `onClosed` to `Sheet`. Screen: `const [moveIds, setMoveIds] = useState<string[]>([])`; `const pendingMove = useRef<string | null>(null)`; `onMove={moveTargets.length > 0 ? (it) => { pendingMove.current = it.id; setEditing(null); } : undefined}`; `onClosed={() => { const id = pendingMove.current; pendingMove.current = null; if (id && items.data?.some((i) => i.id === id)) { setMoveIds([id]); setMode('move'); } }}`. `confirmMove` uses `moveIds` and clears both selection and `moveIds`. The selection header's 이동 sets `setMoveIds(selectedIds)` before `setMode('move')`.
- [ ] **Step 4:** Run both files, then `npm test` — PASS.
- [ ] **Step 5: Commit** `feat: 편집 시트에서 항목을 다른 목록으로 옮긴다`

### Task 4: 선택 모드 아래 버튼과 첫 사용 안내

**Files:**
- Create: `src/lib/once-hint.ts`
- Create: `src/items/SelectionBar.tsx`
- Create: `src/items/SelectionHint.tsx`
- Modify: `app/(app)/list/[id]/index.tsx`
- Test: `__tests__/lib/once-hint.test.tsx` (새), `__tests__/items/move.test.tsx`

**Interfaces:**
- Consumes: Task 3의 `moveIds`/`setMoveIds`.
- Produces: `useOnceHint(key: string): { visible: boolean; dismiss: () => void }` — 저장소(`AsyncStorage`)에 `key`가 `'1'`이면 `visible=false`. 읽는 중에는 `false`, 읽기 실패면 `true`. `dismiss()`는 바로 `visible=false`로 하고 `'1'`을 저장(실패는 무시).
- Produces: `SelectionBar({ onMove, onDelete }: { onMove: () => void; onDelete: () => void })` — 화면 아래 고정, safe area bottom 여백. 버튼 접근성 이름 `선택 항목 이동`, `선택 항목 삭제`(기존 이름 유지).
- Produces: `SelectionHint({ onDismiss }: { onDismiss: () => void })` — 안내 글자 + 닫기 버튼(접근성 `안내 닫기`).

- [ ] **Step 1: Write the failing tests**

`once-hint.test.tsx`:
```tsx
it('is hidden when the key is stored', ...)        // AsyncStorage.getItem → '1' → visible false
it('is visible when the key is missing', ...)       // → null → visible true (after hydration)
it('is visible when reading storage fails', ...)    // getItem rejects → visible true, no throw
it('dismiss hides it and stores the key', ...)      // dismiss() → visible false, setItem('hint.selectionMode.seen', '1')
```
`move.test.tsx`:
```tsx
it('shows 이동 and 삭제 at the bottom while selecting and only 취소 in the header', ...)
it('pads the item list while selecting so the bar does not cover the last item', ...)
// contentContainer paddingBottom while selecting > paddingBottom when not selecting
it('shows the long-press hint once, and hides it after dismiss or after entering selection mode', ...)
// storage empty → hint text visible; press 안내 닫기 → gone, setItem called;
// fresh render with empty storage → long-press an item → hint gone and setItem called
```

- [ ] **Step 2:** Run both files — FAIL.
- [ ] **Step 3:** Implement `useOnceHint` (React state + `AsyncStorage.getItem/setItem`, key from caller). Screen: header while selecting keeps `N개 선택됨` + 취소; render `<SelectionBar>` (absolute bottom, filled 이동 button with `ArrowRightLeft`, destructive-tinted 삭제 with `Trash2`, `useSafeAreaInsets().bottom`) only while `selection.active`; give the ScrollView `contentContainerStyle={{ paddingBottom: selection.active ? 96 : 24 }}`. Show `<SelectionHint>` above the list when `hint.visible && (items.data?.length ?? 0) > 0 && !selection.active`; call `hint.dismiss()` when selection mode starts (`useEffect` on `selection.active`).
- [ ] **Step 4:** Run both files, then `npm test` — PASS.
- [ ] **Step 5: Commit** `feat: 선택 모드에 아래 이동/삭제 버튼과 첫 사용 안내를 둔다`

### Task 5: Mail식 밀어서 삭제

**Files:**
- Create: `src/items/swipe-delete.ts`
- Modify: `src/items/ItemRow.tsx`
- Modify: `package.json` (`npx expo install expo-haptics`), `jest.setup.ts` (expo-haptics 목)
- Test: `__tests__/items/swipe-delete.test.ts` (새), `__tests__/list-detail.test.tsx`

**Interfaces:**
- Produces (`src/items/swipe-delete.ts`, worklet-safe pure functions — mark each `'worklet'`):
  - `FULL_SWIPE_RATIO = 0.5`
  - `isPastFullSwipe(translationX: number, rowWidth: number): boolean` — `rowWidth > 0 && -translationX >= rowWidth * FULL_SWIPE_RATIO`
- Produces: `ItemRow`의 오른쪽 액션 접근성 이름 `삭제`(휴지통 아이콘만, 글자 없음).

- [ ] **Step 1: Write the failing tests**

`swipe-delete.test.ts`:
```ts
it('is not past the full swipe below half the row', () => expect(isPastFullSwipe(-149, 300)).toBe(false));
it('is past at exactly half and beyond', () => { expect(isPastFullSwipe(-150, 300)).toBe(true); expect(isPastFullSwipe(-290, 300)).toBe(true); });
it('only looks at the release distance (went past, came back)', () => expect(isPastFullSwipe(-60, 300)).toBe(false));
it('is never past for an unmeasured row', () => expect(isPastFullSwipe(-500, 0)).toBe(false));
it('ignores a right swipe', () => expect(isPastFullSwipe(200, 300)).toBe(false));
```
`list-detail.test.tsx`:
```tsx
it('deletes from the trash icon action without showing a 삭제 text label', ...)
// the right action is a button named 삭제 with no visible '삭제' text; pressing it calls deleteItems with [id]
```

- [ ] **Step 2:** Run both — FAIL.
- [ ] **Step 3:** In `ItemRow`, measure the row width with `onLayout` into a shared value. Right action: red area whose width follows the drag (`useAnimatedStyle` from the `translation` shared value `renderRightActions` receives), white `Trash2` pinned to the left edge of the red area; at rest-open its width is 64. Allow overshoot so the drag can reach the full row. Crossing: `useAnimatedReaction(() => isPastFullSwipe(translation.value, width.value), (now, prev) => { if (now && !prev) scheduleOnRN(haptic) })`. Release: when the gesture ends with `isPastFullSwipe(...)` true, animate the row out and `scheduleOnRN(onDelete, item)`; otherwise keep the library's open/close snap. If `ReanimatedSwipeable` cannot expose the release distance or reach full width, replace this row's swipe with a `Gesture.Pan` (`activeOffsetX` so vertical scroll wins, disabled while `selecting`) — the spec allows it. Mock `expo-haptics` in `jest.setup.ts` (`impactAsync: jest.fn()`, `ImpactFeedbackStyle: { Medium: 'medium' }`).
- [ ] **Step 4:** Run both, then `npm test`, `npm run typecheck`, `npm run lint` — PASS.
- [ ] **Step 5: Commit** `feat: 밀어서 삭제를 Mail처럼 휴지통 아이콘과 끝까지 밀기로 바꾼다`
- [ ] **Step 6 (controller, simulator):** short swipe → trash icon; full swipe → haptic + delete; full then back → no delete; vertical scroll doesn't open rows.

### Task 6: 앱 아이콘·스플래시

**Files:**
- Create: `assets/brand/icon.svg`, `assets/brand/splash.svg`
- Create: `scripts/generate-icons.mjs`; Modify: `package.json` (`"icons": "node scripts/generate-icons.mjs"`, devDependency `@resvg/resvg-js`)
- Regenerate: `assets/images/icon.png`, `android-icon-foreground.png`, `android-icon-background.png`, `android-icon-monochrome.png`, `splash-icon.png`, `favicon.png`
- Modify: `app.json` (`expo-splash-screen.backgroundColor` `#DD7C3C`, `imageWidth` 200; `android.adaptiveIcon.backgroundColor` `#DD7C3C`)
- Test: `__tests__/brand-assets.test.ts` (새)

**Interfaces:** none.

- [ ] **Step 1: Write the failing test** `__tests__/brand-assets.test.ts` — read each PNG's IHDR (bytes 16–23, big-endian width/height) and `app.json`:

```ts
const sizes = {
  'assets/images/icon.png': [1024, 1024],
  'assets/images/android-icon-foreground.png': [512, 512],
  'assets/images/android-icon-background.png': [512, 512],
  'assets/images/android-icon-monochrome.png': [432, 432],
  'assets/images/splash-icon.png': [1024, 1024],
  'assets/images/favicon.png': [48, 48],
};
it.each(Object.entries(sizes))('%s is %p', (file, [w, h]) => { /* IHDR width/height */ });
it('uses the brand orange for the splash and the adaptive icon', () => {
  // app.json: expo-splash-screen backgroundColor '#DD7C3C', imageWidth 200; android.adaptiveIcon.backgroundColor '#DD7C3C'
});
it('keeps the SVG sources next to the generated PNGs', () => {
  // assets/brand/icon.svg and splash.svg exist and contain '#DD7C3C' (icon) / 'Cart Note' (splash)
});
```
(Android sizes are the current Expo template sizes; `splash-icon.png` grows from the template's 228×213 to 1024×1024 so the name fits under the cart.)

- [ ] **Step 2:** Run it — FAIL (sources and app.json values missing).
- [ ] **Step 3:** `icon.svg` = the spec's 120×120 drawing scaled to a 1024 viewBox (square, no rounded corners). `splash.svg` = the white cart (no background) centred with `Cart Note` below (`font-family="Helvetica Neue" font-weight="bold"`, white), transparent background. Script: for each output, render the right SVG with `new Resvg(svg, { fitTo: { mode: 'width', value: W }, font: { loadSystemFonts: true } })` and write the PNG; Android foreground = white cart inside the central 66% safe zone on transparent; background = solid `#DD7C3C`; monochrome = white cart on transparent. Run `npm run icons`, then open `splash-icon.png` and `icon.png` (Read the image) to check the drawing and that the text rendered.
- [ ] **Step 4:** Run the test — PASS; `npm test`, `npm run lint` — PASS.
- [ ] **Step 5: Commit** `feat: Cart Note 앱 아이콘과 스플래시를 넣는다`
