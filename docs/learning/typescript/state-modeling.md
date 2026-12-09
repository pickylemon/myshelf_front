# 상태 모델링 — 잘못된 조합을 줄이는 타입

FE-1의 가상 도서를 고르는 기능이 사례다. 가구 좌표나 애니메이션 대신 선택 상태·도서 데이터·콜백의 경계를 읽는다. TypeScript가 어떤 조합을 막고 어떤 사실까지는 보장하지 않는지가 핵심이다.

## 데이터 흐름과 소유자

```text
가상 도서 books
  → BookMesh 또는 일반 목록에서 도서 ID 전달
  → BookshelfExperience의 interaction 갱신
  → books에서 현재 ID의 도서 계산
  → BookInformation에 전달해 표시
```

현재 books는 [createDemoBooks](../../../src/features/bookshelf/model/demoBooks.ts)에서 만든 가상 데이터다. 서버에서 조회한 목록이 아니다. [BookshelfExperience](../../../src/features/bookshelf/ui/BookshelfExperience.tsx)가 선택 상태를 소유하며, 렌더링 컴포넌트가 별도 선택 객체를 보관하지 않는다.

## 1. 유니온으로 가능한 상태를 묶는다

[book.ts](../../../src/features/bookshelf/model/book.ts)의 실제 선언이다.

```ts
export type BookInteraction =
  | { kind: 'browsing'; previewId: string | null }
  | { kind: 'selected'; bookId: string };
```

첫 번째 형태는 둘러보는 중이며 미리볼 ID가 없을 수도 있다. 두 번째 형태는 책을 선택했으므로 bookId가 필요하다. `kind`는 아무 문자열이 아니라 각 문자열 하나만 허용하는 리터럴 타입이다. 필드 값으로 두 형태를 구분하므로 판별 유니온이라고 부른다.

Java에서는 sealed interface와 구현 record로 가능한 상태를 나누는 설계에 비유할 수 있다. 단, 여기에는 런타임 클래스 계층이 생기지 않는다. 평범한 JavaScript 객체를 TypeScript가 검사한다.

`selected: boolean`, `previewId?`, `bookId?`를 독립적으로 두는 것보다 “선택했는데 선택 ID가 없다”는 조합을 만들기 어렵다. 실제 사용은 다음과 같다.

```ts
const selectedId = interaction.kind === 'selected'
  ? interaction.bookId
  : null;
```

`kind`를 확인한 분기 안에서 TypeScript가 bookId를 허용한다. 이 타입이 ID의 DB 존재 여부나 목록 포함 여부까지 보장하지는 않는다. 목록 변경에 따른 선택 유효성은 별도로 처리해야 한다.

## 2. readonly는 변경 의도를 제한한다

실제 선언에서 도서 필드 일부만 발췌했다.

```ts
export type DisplayBook = Readonly<{
  id: string;
  title: string;
  // 나머지 필드 생략
}>;
```

`Readonly<T>`는 T의 각 필드를 읽기 전용으로 취급하는 유틸리티 타입이다. `book.title = ...`처럼 직접 대입하면 타입 오류가 난다. [layout.ts](../../../src/features/bookshelf/model/layout.ts)의 실제 함수 경계는 다음과 같다.

```ts
export function buildShelfPage(books: readonly DisplayBook[], page: number): readonly BookSlot[] {
  // 배치 계산 생략
}
```

`readonly DisplayBook[]`는 이 참조를 통해 배열에 push하거나 요소를 교체할 수 없다는 뜻이다. 객체 필드의 읽기 전용과 배열의 읽기 전용은 별개라 각각 표현한다. 배치를 계산하는 코드가 원본 도서 데이터를 바꾸지 않게 의도를 드러낸다.

Java의 `final List<Book>`는 변수의 재대입만 막고 리스트 변경을 막지 않는다. TypeScript의 readonly 배열은 해당 참조에서 요소 변경도 막지만, 실행 중 컬렉션을 불변으로 만드는 기능은 아니다. `Object.freeze`도 자동 호출하지 않으며 중첩 객체를 재귀적으로 불변화하지도 않는다.

## 3. Record로 상태별 누락을 찾는다

실제 라벨 선언이다.

```ts
export const readingStatusLabels: Record<DisplayBook['readingStatus'], string> = {
  WANT_TO_READ: '읽고 싶음',
  READING: '읽는 중',
  READ: '완독',
};
```

먼저 `DisplayBook['readingStatus']`가 도서 타입의 특정 필드 타입을 가져온다. 그 결과는 세 문자열의 유니온이다. `Record<키 타입, 값 타입>`은 각 키에 문자열 라벨이 있어야 한다고 검사한다. 독서 상태를 추가하고 라벨을 빠뜨리면 오류를 찾을 수 있다.

Java의 `Map<ReadingStatus, String>`과 목적을 비교할 수 있지만 차이가 있다. Java의 Map 선언만으로 모든 enum 키의 존재를 보장하지는 않는다. 여기서는 유한한 키 유니온을 가진 객체의 필드 완전성을 검사하며, 실행 중에 Map 인스턴스를 만드는 코드가 아니다.

## 4. 함수도 전달할 값의 타입이다

[BookMeshProps](../../../src/features/bookshelf/scene/BookMesh.tsx)의 실제 필드다.

```ts
onPreview: (id: string | null) => void;
onSelect: (id: string) => void;
```

`(id: string) => void`는 문자열 하나를 받고 반환값은 사용하지 않는 함수의 형태다. 실행 코드가 아니다. 실제 클릭 처리에서 `onSelect(book.id)`를 호출한다. Java의 `Consumer<String>`에 가까운 용도지만 별도 기능 인터페이스 선언 없이 함수의 형태를 직접 쓸 수 있다.

미리보기 종료는 null로 알릴 수 있지만 책 선택에는 ID가 필요하다. 타입이 그 계약 차이를 표현한다. 책 표현을 다른 UI로 바꿔도 같은 ID 콜백에 연결할 수 있게 상태 소유자와 표시 책임을 분리했다.

## React 연결: 최신 상태와 파생 값

preview 함수의 조건을 펼친 설명용 코드다. 실제 구현에는 드래그 검사가 추가된다.

```tsx
setInteraction(previous => {
  if (previous.kind === 'selected') return previous;
  if (previous.previewId === id) return previous;
  return { kind: 'browsing', previewId: id };
});
```

React가 전달한 최신 previous로 다음 값을 계산한다. 이미 책을 선택했다면 hover가 선택을 덮어쓰지 않는다. `currentBook`은 선택 ID와 원본 books에서 계산하므로 도서 전체를 선택 state에 복사하지 않는다. Java 서비스가 DTO를 수정하면 화면도 저절로 갱신되는 구조가 아니라, 상태 갱신과 렌더링 연결이 필요하다. 자세한 원리는 [React 핵심](../react/state-and-lifecycle.md#1-렌더링과-상태-갱신은-별개다)을 참고한다.

## 유지보수할 때

- 새 상태를 추가할 때 유니온 분기와 해당 상태의 필수 데이터를 함께 정한다.
- API DTO와 DisplayBook이 같은 모델이라고 가정하지 않는다. 실제 연동은 후속 Feature에서 계약에 맞춰 변환한다.
- 원본에서 계산 가능한 값은 중복 state로 만들지 않는다. 원본 변경 시 한쪽만 갱신되는 문제가 생긴다.
- readonly를 보안·런타임 불변성으로 해석하지 않는다. 실패·존재 여부는 실제 데이터로 확인한다.

복습: enum 하나보다 객체 유니온이 더 표현하는 것은 무엇인가? readonly 필드와 readonly 배열은 어떻게 다른가? 라벨에 Record를 쓰면 어떤 누락을 찾을 수 있는가?

전환·GPU 구현이 필요할 때만 [렌더링 보충](../rendering/bookshelf-prototype-notes.md)을 읽는다. 실제 검증과 시각 선택의 이력은 [FE-1 기록](../../planning/feature-fe-1-bookshelf.md)을 따른다.
