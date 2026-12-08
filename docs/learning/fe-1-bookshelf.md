# FE-1 학습 — 타입으로 상호작용을 표현하고 3D와 UI 연결하기

FE-0의 타입 import·null 검사·제네릭 기본은 [이전 문서](fe-0-foundation.md)를 참고한다. 이번에는 실제로 사용한 상태·데이터 타입과 3D 생명주기에 집중한다.

## 1. Readonly와 readonly 배열 — 데이터와 표현 분리

[book.ts](../../src/features/bookshelf/model/book.ts)의 `DisplayBook`은 `Readonly<{ ... }>`로 정의했다. 변수에 참조한 도서의 필드를 실수로 대입하지 못하게 한다. 배치 함수의 입력도 `readonly DisplayBook[]`여서 push·splice로 원본 배열을 바꾸지 못한다.

이는 TypeScript 검사 규칙이다. 실행 시 Object.freeze를 호출하거나 중첩 객체를 모두 불변으로 만드는 기능은 아니다.

[layout.ts](../../src/features/bookshelf/model/layout.ts)의 `buildShelfPage()`는 원본 도서에 face·row를 붙여 변경하지 않고 별도의 `BookSlot`을 반환한다. [appearance.ts](../../src/features/bookshelf/model/appearance.ts)의 `getBookAppearance()`는 두께·색·높이를 별도로 계산한다. 화면 형태가 바뀌어도 도서 모델에 책장 좌표가 남지 않도록 분리한 것이다.

## 2. 문자열 리터럴·indexed access·Record

```ts
export const readingStatusLabels: Record<DisplayBook['readingStatus'], string> = {
  WANT_TO_READ: '읽고 싶음',
  READING: '읽는 중',
  READ: '완독',
};
```

`readingStatus`는 임의의 string이 아니라 세 문자열 중 하나인 리터럴 유니온이다. `DisplayBook['readingStatus']`는 모델에서 해당 필드의 타입만 가져오는 **indexed access type**이다. 같은 상태 목록을 또 정의하지 않는다.

`Record<키 타입, 값 타입>`은 각 상태에 문자열 라벨이 있어야 함을 검사한다. 상태를 추가하고 라벨을 빠뜨리면 타입 오류로 발견한다. 위치: [book.ts](../../src/features/bookshelf/model/book.ts)의 `DisplayBook`·`readingStatusLabels`, [BookInformation.tsx](../../src/features/bookshelf/ui/BookInformation.tsx)의 상태 표시.

## 3. 판별 유니온 — 미리보기와 선택은 서로 다른 상태

```ts
export type BookInteraction =
  | { kind: 'browsing'; previewId: string | null }
  | { kind: 'selected'; bookId: string };
```

서로 다른 형태의 타입을 공통 필드 kind로 구분하는 **판별 유니온(discriminated union)**이다. `kind === 'selected'`를 검사한 분기에서는 bookId를 사용할 수 있다. browsing에는 bookId가 없으므로 선택 ID를 읽기 전에 상태를 확인해야 한다.

별도의 isSelected·selectedId·previewId 상태를 모두 두는 대신, 선택과 미리보기가 동시에 활성화되지 않는 구조를 타입으로 표현했다. 존재하지 않는 ID까지 타입으로 검증하는 것은 아니며 실제 도서는 현재 books에서 찾는다.

위치: [book.ts](../../src/features/bookshelf/model/book.ts)의 `BookInteraction`, [BookshelfExperience.tsx](../../src/features/bookshelf/ui/BookshelfExperience.tsx)의 interaction·selectedId·previewId.

## 4. 상태 갱신 함수와 파생 데이터

```tsx
setInteraction(previous =>
  previous.kind === 'selected' || previous.previewId === id
    ? previous
    : { kind: 'browsing', previewId: id },
);
```

`previous`를 받는 함수로 갱신하면 이벤트 처리 중 캡처한 과거 상태가 아닌 최신 상태를 기준으로 판단한다. 선택 중이면 hover가 덮어쓰지 않고, 같은 책의 반복 hover이면 같은 객체를 반환해 불필요한 갱신을 피한다. 앞 분기가 selected를 처리하므로 뒤에서 previewId에 안전하게 접근할 수 있다.

현재 도서 객체·현재 면의 도서·묶음 수는 별도 state에 복사하지 않고 books·interaction·turn·page에서 계산한다. [BookshelfExperience.tsx](../../src/features/bookshelf/ui/BookshelfExperience.tsx)의 `preview()`·currentBook·faceSlots를 참고한다.

## 5. 콜백 타입 — 렌더러가 앱의 상태 저장 방식을 몰라도 된다

[ShelfCanvas.tsx](../../src/features/bookshelf/scene/ShelfCanvas.tsx)의 `ShelfCanvasProps`는 `onPreview: (id: string | null) => void`, `onSelect: (id: string) => void`를 받는다.

3D에서 어떤 책을 가리켰는지·골랐는지만 전달하고, React UI의 상태 갱신·패널·포커스는 `BookshelfExperience`가 담당한다. 3D가 상태 setter나 DOM 패널을 직접 가져오지 않아 다른 표현 방식으로 교체할 경계가 생긴다.

## 6. React 상태와 프레임별 값의 수명 구분

선택한 책·회전 목표는 React state, 매 프레임 변하는 실제 위치·회전과 드래그 오프셋은 ref다. `useFrame()`에서 Three 객체를 갱신하며 React setState를 매 프레임 호출하지 않는다.

`MathUtils.damp(current, target, rate, delta)`로 시간에 따른 보간을 사용한다. 프레임 수만큼 고정량을 더하면 높은 주사율 기기에서 더 빠르게 움직일 수 있기 때문이다. 지나치게 긴 delta는 제한한다.

Canvas의 `frameloop="demand"`는 프레임이 필요할 때만 그린다. `invalidate()`는 다음 프레임을 요청하는 함수로, 즉시 화면을 그리거나 항상 실행되는 루프를 만드는 함수가 아니다. 목표에 도달할 때까지만 요청하고 드래그 이동에서도 요청한다.

위치: [ShelfCanvas.tsx](../../src/features/bookshelf/scene/ShelfCanvas.tsx)의 `RotatingShelf`·`CanvasLifecycle`, [BookMesh.tsx](../../src/features/bookshelf/scene/BookMesh.tsx)의 useFrame, `BookshelfExperience`의 dragAngle·invalidateRef.

## 7. useMemo·effect cleanup과 GPU 자원

책등 텍스처는 `useMemo()`로 도서가 같으면 재사용하고, 선택한 책의 표지는 선택 시에만 만든다. 컴포넌트가 교체·해제되면 effect cleanup에서 `Texture.dispose()`를 호출한다. JavaScript 객체를 사용하지 않게 되는 것과 GPU 자원을 반환하는 것은 별개이기 때문이다.

책 표지 재질이 단색에서 텍스처 재질로 바뀔 때는 key를 바꿔 Material을 재구성한다. 단순히 map만 바꾸면 이전 셰이더 구성이 남아 표지가 흰색으로 표시되는 문제를 시각 검토에서 발견했다.

위치: [bookTextures.ts](../../src/features/bookshelf/scene/bookTextures.ts)의 `createBookTexture()`, [BookMesh.tsx](../../src/features/bookshelf/scene/BookMesh.tsx)의 spine·cover·cleanup과 표지 Material의 key. Three의 일반 메시 자원은 React Three Fiber가 관리하고 직접 만든 텍스처는 명시적으로 정리한다.

## 8. lazy·Suspense·오류 경계는 서로 다른 역할

- React.lazy와 dynamic import는 화면·3D 코드를 필요할 때 내려받게 한다.
- Suspense는 코드가 준비되는 동안 표시할 UI를 정한다.
- 오류 경계는 렌더링 과정의 실패를 일반 목록 화면과 분리한다. WebGL context lost 이벤트는 React 렌더 오류가 아니므로 별도로 처리한다.

위치: [AppRoutes.tsx](../../src/app/AppRoutes.tsx)의 ShelfPage, `BookshelfExperience`의 ShelfCanvas, [CanvasBoundary.tsx](../../src/features/bookshelf/ui/CanvasBoundary.tsx), `CanvasLifecycle`의 context lost 처리.

## 9. 외부 설정 구독과 접근성

[useReducedMotion.ts](../../src/features/bookshelf/ui/useReducedMotion.ts)는 `useSyncExternalStore()`로 OS·브라우저의 prefers-reduced-motion 변경을 구독한다. React 밖의 상태를 읽는 getSnapshot과 변경 구독 subscribe를 구분한다. 변경되면 애니메이션을 즉시 목표 위치에 맞춘다.

책 목록은 3D와 같은 도서를 사용하는 일반 버튼이다. 선택하면 정보 패널로 포커스를 옮기고, 닫으면 목록 버튼 또는 3D 영역 중 실제 선택한 출발점으로 복귀한다. 화면 밖 패널은 보이도록 스크롤한다.

위치: `BookshelfExperience`의 returnFocusRef·closeBook, [BookInformation.tsx](../../src/features/bookshelf/ui/BookInformation.tsx)의 closeRef·panelRef. 브라우저 검증 범위·실측 결과는 [FE-1 기록](../planning/feature-fe-1-bookshelf.md)을 따른다.
