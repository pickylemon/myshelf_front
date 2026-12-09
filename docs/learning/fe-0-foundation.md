# FE-0 학습 — TypeScript가 이 코드에서 해 주는 일

React는 사용해 봤지만 TypeScript는 처음이라는 기준으로 작성했다. 문법 이름을 외우기보다 **코드가 어떤 상황을 처리하는지**부터 읽으면 된다.

이번에는 세 가지만 먼저 이해하자.

1. 값이 없을 수도 있다면, 사용하기 전에 확인한다.
2. TypeScript에는 실제 값과 별도로 그 값의 종류를 설명하는 타입이 있다.
3. 타입을 지정하면 잘못된 값을 사용하는 실수를 실행 전에 찾을 수 있다.

**처음에는 1~3절만 읽어도 된다.** 4~5절은 React 구조 복습이고, 마지막 보충 항목은 필요할 때 찾아보는 용도다. 학습 완료가 다음 개발의 조건은 아니다.

## 1. root가 없다면? — null 검사와 타입 좁히기

### 이 코드가 필요한 상황

React가 화면을 그리려면 HTML에서 화면을 붙일 자리를 찾아야 한다. 우리 프로젝트에서는 `id="root"`인 요소다.

```ts
const container = document.getElementById('root');
```

`container`에는 두 가지 결과가 올 수 있다.

| HTML에 root가 있으면 | HTML에 root가 없으면 |
|---|---|
| 찾은 HTML 요소 | `null` |

TypeScript는 이 변수의 타입을 **`HTMLElement | null`**로 판단한다.

- `HTMLElement`: HTML 요소
- `null`: 값이 없음
- `|`: 둘 중 하나일 수 있음

여러 가능성을 합친 타입을 **유니온 타입**이라고 한다. 지금은 ‘요소가 있을 수도, 없을 수도 있다’는 뜻으로 이해하면 된다.

### 프로젝트에서는 어떻게 처리했나?

```tsx
const container = document.getElementById('root');

if (!container) {
  throw new Error('앱을 표시할 root 요소를 찾을 수 없습니다.');
}

createRoot(container); // 실제 코드의 render 호출부는 생략
```

실행 흐름을 순서대로 읽어 보자.

1. root를 찾는다.
2. 없으면 오류를 내고 실행을 끝낸다.
3. 따라서 마지막 줄까지 왔다면 container는 반드시 HTML 요소다.

TypeScript도 이 흐름을 이해한다. 처음에는 `HTMLElement | null`이었지만, 검사 이후에는 `HTMLElement`로 취급한다. 이것이 **타입 좁히기**다.

**이 구현에서 얻는 이점:** ‘root가 분명 있을 것’이라고 강제로 단정하지 않고, 실제 확인을 거쳐 React에 전달한다.

**코드 위치:** [main.tsx](../../src/main.tsx)의 `container`와 `if (!container)`.

## 2. useRef 뒤의 `<HTMLElement>`는 뭘까?

### 먼저 React에서 하는 일

화면이 바뀌면 본문으로 키보드 포커스를 옮기려 한다. 그러려면 본문 HTML 요소를 나중에도 찾아 쓸 수 있어야 한다.

`useRef`는 그런 참조를 보관한다. 보관한 값은 `.current`로 읽는다.

```tsx
const mainRef = useRef<HTMLElement>(null);
```

이 줄을 나눠 읽으면 다음과 같다.

| 부분 | 의미 |
|---|---|
| `useRef(...)` | 값을 보관할 참조를 만든다 |
| `<HTMLElement>` | 이번 참조가 다룰 값은 HTML 요소라고 알려 준다 |
| `(null)` | 처음에는 연결된 요소가 없으므로 null로 시작한다 |

이후 본문에 `ref={mainRef}`를 연결하면 React가 `.current`에 그 요소를 넣는다. 연결 전이나 해제 후에는 null일 수 있다.

`<HTMLElement>`처럼 함수에 타입을 전달하는 문법을 **제네릭의 타입 인자**라고 한다. 지금은 제네릭을 직접 설계할 필요 없이, ‘이번에는 어떤 종류의 값을 다룰지 알려 준다’고 읽으면 된다.

### null일 수 있는 요소에는 어떻게 focus를 호출할까?

```tsx
mainRef.current?.focus();
```

`?.`는 값이 있으면 호출하고, null 또는 undefined이면 건너뛰는 **JavaScript 문법**이다. TypeScript는 이 접근이 안전한지 검사한다.

1절에서는 root가 없으면 앱을 시작할 수 없어 오류를 냈다. 여기서는 본문이 아직 연결되지 않았다면 포커스 이동을 건너뛰면 된다. 처리 방식이 다른 이유다.

### 타입은 항상 직접 써야 할까?

```tsx
const previousPath = useRef(pathname);
```

이 코드에서는 pathname이 이미 문자열이다. TypeScript가 이를 보고 보관할 값도 문자열이라고 알아낸다. 이렇게 타입을 자동으로 판단하는 것을 **타입 추론**이라고 한다.

**이 구현에서 얻는 이점:** DOM 요소용 참조와 문자열용 참조를 구분하고, 잘못된 종류의 값을 넣는 실수를 검사한다.

**코드 위치:** [AppShell.tsx](../../src/app/layout/AppShell.tsx)의 `mainRef`, `previousPath`, 본문의 `ref`, 포커스를 옮기는 `useEffect`.

## 3. children과 PropsWithChildren — 화면을 감싸는 컴포넌트

### children부터 다시 연결해 보기

우리 앱은 `AppProviders`로 내부 화면을 감싼다. 실제 사용 부분은 다음과 같다.

```tsx
<AppProviders>
  <BrowserRouter>
    <AppRoutes />
  </BrowserRouter>
</AppProviders>
```

`AppProviders` 태그 **안에 넣은 내용**이 `children`이다. 여기서는 BrowserRouter와 그 안의 화면들이 해당한다.

받는 쪽은 이렇게 생겼다. 함수 선언 부분만 발췌했다.

```tsx
export function AppProviders({ children }: PropsWithChildren) {
```

| 부분 | 읽는 방법 |
|---|---|
| `{ children }` | 전달받은 props에서 children을 꺼낸다. JavaScript 구조 분해 문법이다 |
| `: PropsWithChildren` | 전달받는 props의 타입을 지정한다. 이 부분이 TypeScript다 |

`PropsWithChildren`은 React가 제공하는 타입이다. children으로 React 요소·문자열 등 렌더링할 수 있는 내용을 받도록 검사한다. children 전달을 필수로 만드는 타입은 아니다.

### import 안에도 타입이 따로 있다

```tsx
import { useState, type PropsWithChildren } from 'react';
```

- `useState`: 앱이 실행될 때 호출하는 **함수 값**이다.
- `PropsWithChildren`: 코드를 검사할 때 사용하는 **타입**이다. JavaScript로 변환할 때 제거된다.

**이 구현에서 얻는 이점:** AppProviders는 안에 어떤 화면이 들어올지 몰라도 공통 도구를 제공하고, children으로 전달할 수 있는 값은 타입으로 검사한다.

**코드 위치:** 사용은 [main.tsx](../../src/main.tsx), 선언과 import는 [AppProviders.tsx](../../src/app/AppProviders.tsx)의 `AppProviders`.

## 4. QueryClient는 왜 useState 안에서 만들었을까?

QueryClient는 서버에서 받은 데이터를 보관하고 관리하는 객체다. 아직 FE-0에서는 실제 API를 호출하지 않지만, 공통으로 사용할 자리를 구성했다.

```tsx
const [queryClient] = useState(() => new QueryClient());
```

읽는 순서는 다음과 같다.

1. `new QueryClient()`는 새 데이터 관리 객체를 만든다.
2. `() => ...`로 감싸 초기값을 만드는 함수로 전달한다.
3. 이후 같은 컴포넌트가 다시 렌더링되어도 보관한 객체를 계속 사용한다.

컴포넌트 본문에서 매번 새 객체를 만들면 화면이 다시 그려질 때 캐시도 바뀔 수 있다. 이를 막기 위한 선택이다. 초기값을 함수로 만드는 방식을 **지연 초기화**라고 한다.

개발 모드의 StrictMode는 초기화 함수를 추가로 호출할 수 있다. 따라서 초기화 함수에 서버 요청 같은 작업을 넣지는 않는다.

**코드 위치:** [AppProviders.tsx](../../src/app/AppProviders.tsx)의 `queryClient`. 같은 앱의 재렌더링과 서로 다른 앱의 캐시 분리는 [AppProviders.test.tsx](../../src/app/AppProviders.test.tsx)에서 검사한다.

## 5. 화면은 바뀌는데 헤더는 왜 그대로일까?

홈과 소개 화면은 내용만 다르고 헤더·메뉴·푸터는 공통이다.

- `AppRoutes`: URL에 맞는 화면을 고른다.
- `AppShell`: 공통 헤더·메뉴·푸터를 그린다.
- `Outlet`: 고른 화면의 내용이 들어갈 자리다.

FE-0 범위로 보면 다음 흐름이다. FE-1에서는 여기에 서재 화면이 추가됐다.

```text
/       → AppShell의 Outlet에 HomePage 표시
/about  → AppShell의 Outlet에 AboutPage 표시
```

**이 구현에서 얻는 이점:** 화면마다 헤더를 복사하지 않고, 콘텐츠만 바꿀 수 있다.

**코드 위치:** [AppRoutes.tsx](../../src/app/AppRoutes.tsx)의 부모·자식 Route, [AppShell.tsx](../../src/app/layout/AppShell.tsx)의 `Outlet`.

## 필요할 때 찾아보기

<details>
<summary>CSS Modules — 같은 클래스 이름이 충돌하지 않도록 하기</summary>

`.module.css`를 import하면 컴포넌트별 클래스 이름으로 처리된다. 헤더와 다른 화면에서 같은 이름을 쓰더라도 충돌을 줄일 수 있다.

색상·글꼴은 공통 CSS 변수로 두어 전체 분위기를 한 곳에서 바꾼다.

참조: [AppShell.module.css](../../src/app/layout/AppShell.module.css), [tokens.css](../../src/shared/styles/tokens.css), [global.css](../../src/shared/styles/global.css).

</details>

<details>
<summary>타입 검사·빌드·테스트는 각각 무엇을 확인할까?</summary>

| 명령 | 확인하는 것 |
|---|---|
| `npm run typecheck` | 코드가 선언한 타입 규칙에 맞는지 |
| `npm run build` | 타입 검사 후 브라우저에 제공할 파일을 만들 수 있는지 |
| `npm run test` | jsdom이라는 DOM 모사 환경에서 라우팅·포커스·캐시 동작이 맞는지 |
| `npm run test:e2e` | 실제 Chromium 브라우저에서 화면 이동·새로고침·키보드 조작 등이 되는지 |

Vite가 TypeScript를 JavaScript로 바꿔 준다고 해서 타입 검사까지 완료된 것은 아니다. 그래서 build에 typecheck를 포함했다.

참조: [package.json](../../package.json)의 scripts, [AppRoutes.test.tsx](../../src/app/AppRoutes.test.tsx), [e2e/app.spec.ts](../../e2e/app.spec.ts).

</details>

<details>
<summary>tsconfig가 앱·Node·E2E로 나뉜 이유</summary>

브라우저에는 document·window가 있지만 일반 Node 코드에는 없다. 검사할 파일의 실행 환경에 맞춰 알려 줄 타입을 나눴다.

| 설정 | 대상 |
|---|---|
| [tsconfig.app.json](../../tsconfig.app.json) | React 앱과 컴포넌트 테스트. 브라우저 DOM·Vite 타입 포함 |
| [tsconfig.node.json](../../tsconfig.node.json) | Vite·Vitest·Playwright 설정 파일. Node 타입 포함 |
| [tsconfig.e2e.json](../../tsconfig.e2e.json) | Node에서 실행하는 E2E 테스트. 브라우저에서 실행할 page.evaluate 함수도 있어 DOM 타입 추가 |

이 설정은 타입 검사 범위를 정한다. Node에서 document를 실제로 사용할 수 있게 만드는 것은 아니다.

참조: [e2e/app.spec.ts](../../e2e/app.spec.ts)의 `page.evaluate()`.

</details>

## 복습할 때 이 세 문장을 설명해 보기

- container가 null일 수 있어도, 검사 뒤에는 createRoot에 전달할 수 있다.
- `useRef<HTMLElement>(null)`에서 타입 인자와 초기값은 역할이 다르다.
- useState는 실행할 함수이고 PropsWithChildren은 검사에 사용하는 타입이다.
