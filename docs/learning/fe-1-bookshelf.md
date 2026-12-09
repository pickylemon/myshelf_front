# FE-1 학습 — 책을 가리키고, 고르고, 다시 놓기

이번에는 **사용자가 책 한 권을 고르는 과정**을 따라 코드를 읽는다. TypeScript 기본 문법이 낯설면 먼저 [FE-0의 1~3절](fe-0-foundation.md)을 참고하면 된다.

처음에는 1~3절을 읽자. 여기에서 배울 핵심은 ‘화면 상태를 타입으로 표현하는 방법’이다. 4절은 도서 데이터, 5절은 React와 3D의 역할 차이다. GPU·로딩·접근성 구현은 마지막 보충 항목에서 따로 볼 수 있다.

## 먼저 화면의 흐름 잡기

1. 책등을 가리키면 표지 미리보기가 나온다.
2. 클릭하면 책이 앞으로 나오고 정보 패널이 열린다.
3. 닫으면 책장으로 돌아간다.

이 흐름의 코드는 세 곳을 중심으로 보면 된다.

| 위치 | 역할 |
|---|---|
| [book.ts](../../src/features/bookshelf/model/book.ts) | 도서와 상호작용 상태의 타입 |
| [BookshelfExperience.tsx](../../src/features/bookshelf/ui/BookshelfExperience.tsx) | 어떤 책을 미리보고 선택할지 결정 |
| [BookMesh.tsx](../../src/features/bookshelf/scene/BookMesh.tsx) | 결정된 상태에 맞춰 3D 책을 움직이고 사용자 조작을 전달 |

## 1. 미리보기와 선택을 타입으로 구분하기

### 왜 상태를 나눴을까?

책을 가리키는 것과 클릭해서 꺼낸 것은 다르다. 책을 꺼낸 뒤 다른 책 위로 마우스를 옮겼다고 정보 패널이 바뀌면 곤란하다.

따라서 두 상황을 구분해 저장한다.

| 상황 | 저장할 값 |
|---|---|
| 둘러보는 중 | 미리볼 책의 ID. 아무것도 가리키지 않으면 null |
| 책을 선택함 | 선택한 책의 ID |

### 코드로는 이렇게 표현했다

```ts
export type BookInteraction =
  | { kind: 'browsing'; previewId: string | null }
  | { kind: 'selected'; bookId: string };
```

한꺼번에 읽지 말고 두 줄을 따로 읽어 보자.

- 첫 번째: kind가 browsing이면 previewId를 가진다.
- 두 번째: kind가 selected이면 bookId를 가진다.
- 가운데 `|`: 이 두 형태 중 하나라는 뜻이다.

`'browsing'`처럼 특정 문자열 하나만 허용하는 것을 **문자열 리터럴 타입**이라고 한다. 여기서는 kind가 아무 문자열이나 될 수 있는 것이 아니다.

kind를 확인하면 어느 형태인지 알 수 있다. 이런 구조를 **판별 유니온**이라고 한다.

### 타입이 실제로 도와주는 부분

```ts
const selectedId = interaction.kind === 'selected'
  ? interaction.bookId
  : null;
```

‘선택 상태면 bookId를 읽고, 아니면 null을 사용한다’는 코드다.

TypeScript도 kind 검사를 보고 선택 상태인 분기에서만 bookId를 읽게 한다. browsing에는 bookId가 없으므로, 상태를 확인하지 않고 읽으면 오류를 잡아 준다.

**이 구현에서 얻는 이점:** 미리보기와 선택에 필요한 값을 각각 묶는다. 선택 상태인데 선택 ID가 빠진 형태를 만들지 않도록 검사한다. 다만 그 ID의 책이 실제 존재하는지까지 타입이 확인해 주지는 않는다.

**코드 위치:** `book.ts`의 `BookInteraction`, `BookshelfExperience`의 interaction·selectedId·previewId.

## 2. 책을 꺼낸 뒤에는 왜 hover가 무시될까?

### 사용자가 겪을 수 있는 문제

선택한 책의 정보를 읽는 중 다른 책등을 지나쳤다고 하자. hover 처리가 현재 상태를 무조건 덮어쓰면, 읽던 정보가 사라질 수 있다.

이를 막는 부분이 `preview()`다. 실제 코드의 상태 갱신 조건을 읽기 쉽게 풀어 쓰면 다음과 같다. **설명용으로 펼친 표현이며 구현 파일을 바꾼 것은 아니다.**

```tsx
setInteraction(previous => {
  if (previous.kind === 'selected') {
    return previous; // 이미 책을 선택했다면 유지
  }

  if (previous.previewId === id) {
    return previous; // 같은 책을 다시 가리킨 경우도 유지
  }

  return { kind: 'browsing', previewId: id }; // 다른 책이면 미리보기 변경
});
```

여기서 previous는 **React가 전달하는 최신 상태**다. 함수가 반환하는 값이 다음 상태가 된다.

- 이전 객체를 그대로 반환하면 상태를 유지한다.
- 새 객체를 반환하면 그 상태로 바꾼다.

이처럼 이전 상태를 받아 다음 상태를 계산하는 방식을 **함수형 상태 갱신**이라고 한다. 이벤트 함수가 만들어질 당시의 값을 직접 읽는 대신, 최신 상태로 판단할 수 있다.

### 도서 정보도 state에 따로 복사할까?

현재 코드는 선택한 ID만 저장하고, 제목·저자 등은 books에서 찾는다. currentBook·현재 면의 목록·묶음 수도 이미 가진 데이터에서 계산한다.

같은 제목을 books와 selectedBook 양쪽에 복사해 두면 한쪽만 바뀌는 문제가 생길 수 있다. 그래서 **계산할 수 있는 값은 상태로 중복 저장하지 않았다.**

**코드 위치:** [BookshelfExperience.tsx](../../src/features/bookshelf/ui/BookshelfExperience.tsx)의 `preview()`, currentBook·faceSlots·pageCount. 실제 preview 함수에는 드래그 중 미리보기를 막는 검사도 있다.

## 3. 3D 책이 정보 패널을 직접 열지 않는 이유

### 사용자의 클릭을 전달하는 흐름

```text
3D 책을 클릭
→ BookMesh가 책 ID를 전달
→ BookshelfExperience가 선택 상태로 변경
→ BookInformation이 해당 책의 정보를 표시
```

3D 책은 ‘무슨 책을 눌렀는지’만 알려 준다. 패널과 앱 상태를 관리하는 방법까지 알 필요는 없다.

### 함수도 타입을 지정할 수 있다

```ts
onSelect: (id: string) => void;
```

이 줄은 함수를 실행하는 코드가 아니라 **전달받을 함수의 형태**를 설명한다.

| 부분 | 의미 |
|---|---|
| `onSelect` | 전달받을 함수의 이름 |
| `(id: string)` | 문자열 ID 하나를 인자로 받음 |
| `=> void` | 호출 결과를 반환값으로 사용하지 않는 함수 타입 |

실제로 클릭했을 때는 다음처럼 호출한다.

```ts
onSelect(book.id);
```

`void`라고 해서 아무 일도 하지 않는 함수라는 뜻은 아니다. 부모 쪽에서 상태를 바꾸거나 포커스를 이동할 수 있다.

**이 구현에서 얻는 이점:** 나중에 3D 책장을 다른 UI로 바꾸더라도 같은 선택 동작에 연결할 수 있다. 실제로 아래의 일반 책 목록도 같은 선택 상태를 사용한다.

**코드 위치:** [ShelfCanvas.tsx](../../src/features/bookshelf/scene/ShelfCanvas.tsx)의 `ShelfCanvasProps`, `BookMesh`의 `onClick`, `BookshelfExperience`의 `selectFromCanvas()`.

## 4. 도서 데이터에 ‘읽기 전용’을 붙인 이유

### 책장 배치 때문에 도서 자체를 바꾸지 않기

도서에는 제목·저자 같은 정보가 있다. 책장에는 몇 번째 면·단에 놓을지 같은 표현 정보가 있다.

이 둘을 섞지 않도록 도서 데이터는 그대로 두고, 별도의 배치 결과인 BookSlot을 만든다.

```ts
export function buildShelfPage(
  books: readonly DisplayBook[],
  page: number,
): readonly BookSlot[]
```

위는 실제 함수 선언의 타입 부분이다.

- `readonly DisplayBook[]`: 원본 배열에 push·splice 등을 하지 못하게 한다.
- `readonly BookSlot[]`: 반환한 배치 배열도 읽기 전용으로 다룬다.

도서 하나의 타입에는 `Readonly<{ ... }>`를 사용했다. 이것은 그 객체의 필드에 직접 대입하는 것을 막는다.

예를 들어 DisplayBook 타입인 book에 아래처럼 대입하면 타입 오류다. 이 줄은 설명용이며 실제 구현에는 없다.

```ts
book.title = '다른 제목'; // 읽기 전용 필드에 대입할 수 없음
```

**이 구현에서 얻는 이점:** 배치 계산이 원본 도서의 제목·정보를 실수로 수정하지 못하게 한다. 바뀌어야 하는 것이 도서인지, 화면 배치인지도 구분하기 쉬워진다.

Readonly는 **타입 검사 규칙**이다. 실행 중 객체를 얼리는 Object.freeze를 호출하거나 중첩 객체까지 모두 불변으로 만드는 기능은 아니다.

**코드 위치:** [book.ts](../../src/features/bookshelf/model/book.ts)의 `DisplayBook`, [layout.ts](../../src/features/bookshelf/model/layout.ts)의 `BookSlot`·`buildShelfPage()`, [appearance.ts](../../src/features/bookshelf/model/appearance.ts)의 색·높이·두께 계산.

## 5. 회전하는 동안 React 상태를 계속 바꾸지 않는 이유

### ‘돌아갈 곳’과 ‘지금 위치’는 다르다

오른쪽 회전 버튼을 누르면 turn이라는 React 상태가 바뀐다. 이것은 책장이 **어디까지 돌아가야 하는지**를 정한다.

실제로 움직이는 동안에는 현재 위치를 시간에 따라 목표까지 이동시킨다. 드래그 중에는 손의 이동을 바로 반영한다. 매 순간의 위치까지 React 상태로 저장하지는 않는다.

| 값 | 저장·갱신 방법 |
|---|---|
| 선택한 책, 회전 목표 turn | React state |
| 3D 객체의 현재 위치·각도 | ref로 객체를 참조해 프레임마다 갱신 |
| 드래그 위치·회전 속도·감속/정렬 단계 | rotation ref |

`useFrame()`은 3D 화면의 한 프레임을 그리기 전에 실행할 작업을 등록한다. 그 안에서 실제 Three 객체를 움직인다.

**이 구현에서 얻는 이점:** 애니메이션 때문에 React 컴포넌트 전체를 매 프레임 다시 계산할 필요가 없다.

### 멈췄는데도 계속 그려야 할까?

```tsx
<Canvas frameloop="demand">
```

이 설정은 필요할 때 프레임을 그리도록 한다. 움직임이 남아 있으면 `invalidate()`로 다음 프레임을 요청하고, 목표에 도착하면 요청을 멈춘다. invalidate는 즉시 그리기를 실행하는 함수가 아니다.

현재는 이전 프레임부터 흐른 시간인 delta를 사용해 그동안 위치와 속도가 어떻게 변하는지 계산한다. 프레임마다 같은 각도를 더하는 방식과 달리, 화면 주사율에 따라 속도가 크게 달라지지 않도록 하기 위해서다. 새 동작의 첫 delta에는 오래 멈춰 있던 시간이 포함될 수 있어 제외한다.

### 계산과 화면 출력을 나누면 무엇이 좋을까?

이전에 작은 드래그에도 한 면을 넘기던 동작을 개선하면서, 회전 계산을 `rotation.ts`로 분리했다. 여기서는 한 면을 1로 표현한다. 0.25는 4분의 1면이고, 1은 다음 면이다.

```ts
const rotation = useRef<ShelfRotation>({ position: 0, transition: null });
```

실제 코드에서 가져온 선언이다. `<ShelfRotation>`은 ref 안에 넣는 값의 구조를 지정한다. `position`은 현재 위치이고, `transition: null`은 진행 중인 관성·정렬이 없다는 뜻이다. 드래그 중에는 position을 직접 바꾸고, 놓으면 `releaseRotation()`이 놓을 때의 속도를 받아 관성을 시작한다. 버튼은 `settleRotation()`으로 정렬을 시작한다. `advanceRotation()`은 각 프레임에서 위치와 속도를 갱신한다.

놓을 때 속도를 0으로 바꾸고 다른 애니메이션을 시작하면 순간적으로 급정거하는 느낌이 생길 수 있다. 그래서 먼저 `coasting`(마찰 감속), 다음으로 `aligning`(면 정렬)을 진행하면서 두 단계 사이에 속도를 보존한다. 이 두 문자열은 `phase: 'coasting' | 'aligning'`이라는 타입으로 제한한다. 의미 있는 단계만 사용할 수 있도록 하기 위해서다.

이 함수들은 React나 Three.js를 몰라도 계산할 수 있다. 따라서 GPU 없이도 “관성 구간에서 계속 감속하는가”, “정렬로 넘어갈 때 속도가 이어지는가”를 테스트할 수 있다. 실제 손맛은 별도의 브라우저·사용자 확인이 필요하다.

**코드 위치:** [ShelfCanvas.tsx](../../src/features/bookshelf/scene/ShelfCanvas.tsx)의 `RotatingShelf`, [rotation.ts](../../src/features/bookshelf/model/rotation.ts)의 `ShelfRotation`·`getReleaseVelocity()`·`releaseRotation()`·`settleRotation()`·`advanceRotation()`, [BookshelfExperience.tsx](../../src/features/bookshelf/ui/BookshelfExperience.tsx)의 turn·rotation·pointerMove·pointerUp.

## 필요할 때 찾아보기

<details>
<summary>비교 실험에서는 왜 목표 구역과 표시 구역을 나눴을까?</summary>

오른쪽 버튼을 누르는 즉시 다음 구역의 목록을 보여주면, 아직 화면에는 이전 책이 보이는데 다른 책이 선택 대상이 된다. 그래서 목표인 `turn`과 전환 완료된 구역인 `displayedTurn`을 나눴다.

```text
버튼 입력 → moving = true → 3D 전환 → onSettled → displayedTurn 갱신
```

이것은 설명용 흐름이다. 매 프레임 React 상태를 바꾸지는 않는다. 현재 좌표는 ref로 갱신하고, 도착했을 때만 완료 이벤트를 전달한다. 전환 중에는 책 선택과 중복 입력을 잠시 막는다.

실험 목록의 타입도 한곳에서 얻는다. 다음은 실제 코드의 일부다.

```ts
export type ShelfExperiment = typeof shelfExperiments[number]['id'];
```

`typeof shelfExperiments`는 목록의 타입을 가져온다. `[number]`는 그 목록의 항목 하나의 타입, `['id']`는 항목의 id 타입을 뜻한다. 목록 선언 끝의 `as const` 덕분에 id가 일반 string 대신 `'original' | 'quarter' | 'cues' | 'frame' | 'rail'`로 유지된다. 실험 목록과 허용 타입을 따로 관리하다 누락하는 일을 줄인다.

참조: [experiment.ts](../../src/features/bookshelf/model/experiment.ts)의 `shelfExperiments`·`ShelfExperiment`, [BookshelfExperience.tsx](../../src/features/bookshelf/ui/BookshelfExperience.tsx)의 `displayedTurn`·`onSettled`, [ShelfCanvas.tsx](../../src/features/bookshelf/scene/ShelfCanvas.tsx)의 `SceneMotion`.

</details>

<details>
<summary>독서 상태 라벨의 긴 타입: Record&lt;DisplayBook['readingStatus'], string&gt;</summary>

먼저 `DisplayBook['readingStatus']`부터 읽는다. 도서 타입에서 readingStatus 필드의 타입만 가져오는 문법이다. 그 결과는 세 상태 중 하나다.

```ts
'WANT_TO_READ' | 'READING' | 'READ'
```

다음으로 `Record<키 타입, 값 타입>`을 적용한다. 여기서는 각 상태에 문자열 라벨이 있어야 한다는 뜻이다.

```ts
export const readingStatusLabels: Record<DisplayBook['readingStatus'], string> = {
  WANT_TO_READ: '읽고 싶음',
  READING: '읽는 중',
  READ: '완독',
};
```

상태를 추가한 뒤 라벨을 빠뜨리면 TypeScript가 알려 준다. 상태 타입을 라벨 파일에서 다시 작성하지 않아도 된다.

용어로는 필드 타입을 꺼내는 문법을 **indexed access type**, Record를 **유틸리티 타입**이라고 한다. 먼저 이 코드의 역할을 이해하고 이름은 나중에 기억해도 된다.

참조: [book.ts](../../src/features/bookshelf/model/book.ts)의 `readingStatusLabels`, [BookInformation.tsx](../../src/features/bookshelf/ui/BookInformation.tsx)의 상태 표시.

</details>

<details>
<summary>책 표지 이미지와 GPU 자원을 왜 직접 정리할까?</summary>

여기서 텍스처는 3D 표면에 붙이는 이미지이고, 재질은 표면의 색·빛 반응 등을 정하는 설정이다. GPU는 그 화면을 그리는 장치다.

책등 이미지는 useMemo로 동일한 도서 객체를 계속 받는 동안 재사용하고, 큰 표지는 선택한 책에만 만든다. useMemo는 계산 결과를 재사용하는 도구이지, 새 상태를 저장하는 useState와 같은 기능은 아니다.

책이 교체·제거되면 이미지를 그리기 위해 확보한 GPU 자원도 정리해야 한다. cleanup은 effect가 교체되거나 컴포넌트가 해제될 때 실행하는 정리 함수다.

실제 코드의 짧은 표현을 풀어 쓰면 다음과 같다.

```tsx
useEffect(() => {
  return () => spine.dispose();
}, [spine]);
```

spine이 바뀌거나 컴포넌트가 해제되면 이전 텍스처를 dispose한다. JavaScript 객체를 더 이상 쓰지 않는 것과 GPU 자원 반환은 별개다.

표지를 선택했는데 흰색으로 남는 문제도 있었다. 단색에서 이미지 재질로 바뀔 때 이전 그리기 구성이 남아 있어, Material의 key를 바꿔 새로 구성하도록 수정했다.

참조: [bookTextures.ts](../../src/features/bookshelf/scene/bookTextures.ts)의 `createBookTexture()`, [BookMesh.tsx](../../src/features/bookshelf/scene/BookMesh.tsx)의 spine·cover·effect cleanup·표지 재질 key.

</details>

<details>
<summary>lazy·Suspense·오류 경계는 무엇이 다를까?</summary>

| 상황 | 사용하는 도구 |
|---|---|
| 홈에서 무거운 3D 코드까지 내려받고 싶지 않음 | lazy와 dynamic import로 필요할 때 불러오기 |
| 코드를 아직 내려받는 중임 | Suspense로 로딩 안내 표시 |
| 3D 화면을 준비하다 실패함 | 오류 경계로 일반 목록을 유지 |

WebGL 연결을 잃는 context lost는 별도의 브라우저 이벤트다. React 렌더 오류만 기다리지 않고 직접 구독해 대체 화면으로 전환한다.

참조: [AppRoutes.tsx](../../src/app/AppRoutes.tsx)의 ShelfPage, `BookshelfExperience`의 ShelfCanvas, [CanvasBoundary.tsx](../../src/features/bookshelf/ui/CanvasBoundary.tsx), `ShelfCanvas`의 `CanvasLifecycle`.

</details>

<details>
<summary>움직임 줄이기 설정과 키보드 사용은 어떻게 지원했을까?</summary>

useReducedMotion은 브라우저의 ‘움직임 줄이기’ 설정을 읽는다. 설정이 바뀌면 반영해야 하므로 useSyncExternalStore로 현재 값 읽기와 변경 구독을 연결했다. 활성화되면 애니메이션 대신 목표 위치를 바로 적용한다.

일반 목록에서도 같은 책을 선택할 수 있다. 선택 시 정보 패널을 보이게 하고 포커스를 옮긴다. 닫으면 실제 선택한 목록 버튼 또는 3D 영역으로 돌아간다.

참조: [useReducedMotion.ts](../../src/features/bookshelf/ui/useReducedMotion.ts)의 `useReducedMotion`, `BookshelfExperience`의 returnFocusRef·closeBook, [BookInformation.tsx](../../src/features/bookshelf/ui/BookInformation.tsx)의 closeRef·panelRef.

</details>

## 복습할 때 이 세 문장을 설명해 보기

- kind를 확인하면 어떤 ID를 읽을 수 있는지 TypeScript가 구분한다.
- 3D 책은 선택한 ID만 전달하고, 부모 컴포넌트가 화면 상태를 바꾼다.
- 회전 목표는 React 상태이지만, 움직이는 동안의 각도는 3D 객체에서 갱신한다.

검증 결과와 성능 측정의 한계는 [FE-1 기록](../planning/feature-fe-1-bookshelf.md)에 따로 정리했다.
