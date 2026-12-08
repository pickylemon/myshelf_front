# FE-0 학습 — 앱의 진입점·화면·공통 상태

> FE-0 구현 기준. 타입 검사·Vitest와 사용자 일반 PowerShell의 Chromium E2E 검증을 완료했다.

TypeScript는 **2절의 타입 import, 5절의 제네릭·null 검사, 7~8절의 타입 검사 환경**을 중심으로 보면 된다. 아직 API 타입·도메인 상태 타입 설계는 구현하지 않았다.

## 1. TSX와 컴포넌트

TSX는 TypeScript 파일에서 JSX로 UI를 표현할 수 있는 형식이다. 컴포넌트는 화면을 반환하는 함수로 작성했다.

- [HomePage.tsx](../../src/pages/home/HomePage.tsx)의 `HomePage`: 화면 콘텐츠 담당
- [AppShell.tsx](../../src/app/layout/AppShell.tsx)의 `AppShell`: 여러 화면이 공유하는 레이아웃 담당

장식용 책 그림에는 `aria-hidden`을 적용했다. 실제 조작할 도서 목록과 달리 보조 기술이 읽어야 할 정보가 아니기 때문이다.

## 2. children과 PropsWithChildren

`children`은 컴포넌트 안에 넣은 UI다. `PropsWithChildren`은 그 값을 받을 수 있는 props 타입을 제공한다.

```tsx
import { useState, type PropsWithChildren } from 'react';

export function AppProviders({ children }: PropsWithChildren) {
  const [queryClient] = useState(() => new QueryClient());
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}
```

[AppProviders.tsx](../../src/app/AppProviders.tsx)의 `AppProviders`는 화면 내용을 알지 않고 공통 Provider만 제공한다.

TypeScript에서 `: PropsWithChildren`은 인자의 타입을 지정하는 **타입 표기**다. 여기서는 children에 문자열·React 요소 등 React가 렌더링할 수 있는 값을 전달하도록 검사한다. children을 반드시 전달해야 한다는 뜻은 아니다.

같은 import에서도 `useState`는 실행할 함수인 **값**, `PropsWithChildren`은 검사에만 사용하는 **타입**이다. `type`으로 가져온 항목과 타입 표기는 JavaScript로 변환할 때 제거된다. 이 프로젝트는 `verbatimModuleSyntax`를 사용해 타입 전용 import를 명시한다.

## 3. lazy initializer와 상태의 수명

`useState(() => new QueryClient())`는 초기화 함수를 사용한다. 컴포넌트 본문에서 매번 `new QueryClient()`를 만들면 재렌더링 때 캐시 인스턴스가 바뀔 수 있다.

Provider가 유지되는 동안 같은 인스턴스를 사용하고, 서로 다른 Provider는 캐시를 공유하지 않게 했다. 개발 모드의 StrictMode는 초기화 함수를 추가 호출할 수 있으므로 초기화에 네트워크 요청 같은 부수 효과를 넣지 않는다.

참조: [AppProviders.test.tsx](../../src/app/AppProviders.test.tsx)의 캐시 유지·인스턴스 분리 테스트.

## 4. 레이아웃 라우트와 Outlet

`AppRoutes`의 부모 Route는 공통 레이아웃, 자식 Route는 URL별 콘텐츠를 정한다. `Outlet`에는 현재 자식 화면이 들어간다.

- [AppRoutes.tsx](../../src/app/AppRoutes.tsx): index·about·없는 주소 경로
- [AppShell.tsx](../../src/app/layout/AppShell.tsx): `Outlet`, 현재 메뉴를 표시하는 `NavLink`
- [main.tsx](../../src/main.tsx): 브라우저 history와 연결하는 `BrowserRouter`

라우터의 화면 전환과 서버의 직접 URL 처리는 다르다. 운영 서버는 /about 같은 SPA 경로에 index.html을 반환해야 한다. 이는 운영 배포 단계에서 설정한다.

## 5. 제네릭·null 검사·타입 좁히기

### 제네릭과 타입 추론

```tsx
const previousPath = useRef(pathname);
const mainRef = useRef<HTMLElement>(null);
```

`<HTMLElement>`는 함수에 전달하는 **타입 인자**다. 여러 타입에 재사용할 수 있는 제네릭 함수 useRef에, 이번 참조가 다룰 DOM 타입을 지정한다. React 19의 타입 정의에서는 초기값 null을 허용해 `mainRef.current`가 `HTMLElement | null`이 된다.

반면 pathname은 이미 string이므로 `useRef(pathname)`는 string을 추론한다. TypeScript에서는 추론 가능한 타입을 매번 직접 쓰지 않아도 된다.

위치: [AppShell.tsx](../../src/app/layout/AppShell.tsx)의 `AppShell`, `previousPath`·`mainRef`. 본문의 ref에 연결하고 라우트가 바뀐 뒤 useEffect에서 포커스를 이동한다.

### null을 포함한 타입과 안전한 접근

```tsx
mainRef.current?.focus();
```

DOM 연결 전·해제 후에는 current가 null일 수 있다. `?.`는 null·undefined이면 호출을 건너뛰는 JavaScript의 optional chaining 문법이다. TypeScript는 이 접근이 안전한지 검사한다. null이 없어졌다고 단정하는 타입 단언과는 다르다.

### 조건문으로 타입 좁히기

```tsx
const container = document.getElementById('root'); // HTMLElement | null
if (!container) {
  throw new Error('앱을 표시할 root 요소를 찾을 수 없습니다.');
}
createRoot(container); // 이후 render 호출부 생략
```

`HTMLElement | null`의 `|`는 둘 중 하나일 수 있다는 **유니온 타입**이다. null이면 throw로 실행이 끝나므로, 이후 container는 HTMLElement라고 TypeScript가 판단한다. 이를 제어 흐름에 따른 **타입 좁히기(narrowing)**라고 한다.

위치: [main.tsx](../../src/main.tsx)의 `container`. 필수 root 요소가 없으면 실행을 중단해야 하므로, optional chaining으로 조용히 건너뛰는 대신 검사 후 예외를 던진다. 위 예시는 render 호출부를 생략했다.

## 6. CSS Modules와 공통 변수

`.module.css`에서 import한 클래스는 컴포넌트별 이름으로 처리해 충돌을 줄인다. 색상·글꼴은 공통 CSS 변수로 두어 전체 분위기를 한 곳에서 바꿀 수 있다.

참조: [AppShell.module.css](../../src/app/layout/AppShell.module.css), [tokens.css](../../src/shared/styles/tokens.css), [global.css](../../src/shared/styles/global.css).

## 7. 컴파일과 타입 검사는 별개

Vite의 TypeScript 변환만으로 타입 안전성이 검증되지는 않는다. `typecheck`는 앱·설정·E2E 파일을 tsc로 검사하고, `build`는 타입 검사 후 Vite 번들을 생성하도록 구성했다.

참조: [package.json](../../package.json)의 `typecheck`·`build`, [tsconfig.app.json](../../tsconfig.app.json)의 strict·noUncheckedIndexedAccess·exactOptionalPropertyTypes.

## 8. E2E의 Node·브라우저 실행 문맥

Playwright 테스트 자체는 Node에서 실행하지만 `page.evaluate()`에 전달하는 함수는 브라우저에서 실행한다. 따라서 이 함수 안의 document·window에는 DOM 타입이 필요하다.

초기에는 E2E를 DOM 타입이 없는 Node 설정에 함께 넣어 타입 오류가 발생했다. 앱·Node 설정·E2E의 검사 범위를 분리하고, [tsconfig.e2e.json](../../tsconfig.e2e.json)에 Node와 DOM 타입을 함께 적용했다. 이는 브라우저 전역 객체를 실제 Node 실행 코드에서 사용할 수 있게 만드는 설정은 아니다.

| 설정 | 검사 대상과 필요한 타입 |
|---|---|
| `tsconfig.app.json` | React 앱·컴포넌트 테스트. lib의 DOM은 document·window 등의 타입, types의 vite/client는 CSS import 등 Vite가 제공하는 타입을 포함 |
| `tsconfig.node.json` | 도구 설정 파일. types의 node로 process 등의 Node 타입을 포함하고 DOM lib는 제외 |
| `tsconfig.e2e.json` | Node 설정을 extends로 상속하고 DOM lib를 추가. Node에서 실행하는 테스트와 브라우저 evaluate 함수의 타입을 함께 검사 |

lib·types는 타입 검사에서 무엇을 알 수 있는지 정하는 설정이다. 브라우저 API를 Node에 설치하거나 실행 환경을 변환하는 기능이 아니다.

참조: [e2e/app.spec.ts](../../e2e/app.spec.ts)의 `page.evaluate()` 가로 넘침 검사, [tsconfig.node.json](../../tsconfig.node.json), [playwright.config.ts](../../playwright.config.ts).

## 9. 컴포넌트 테스트와 E2E의 차이

Vitest·React Testing Library는 jsdom에서 라우트·포커스·Provider의 동작을 빠르게 검사한다. Chromium E2E는 빌드한 앱을 실제 브라우저로 열어 history·새로고침·키보드·화면 너비를 확인한다. jsdom의 DOM 검사만으로 CSS 배치나 브라우저 동작을 보장하지 않기 때문에 두 검증을 구분했다.

E2E 통과가 시각 디자인의 만족도나 WebGL 성능을 보장하지는 않는다. 화면 검토와 FE-1의 3D 성능 검증은 별도로 진행한다.
