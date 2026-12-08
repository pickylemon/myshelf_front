# FE-0 학습 — 앱의 진입점·화면·공통 상태

> FE-0 구현 기준. 타입 검사·Vitest와 사용자 일반 PowerShell의 Chromium E2E 검증을 완료했다.

## 1. TSX와 컴포넌트

TSX는 TypeScript 파일에서 JSX로 UI를 표현할 수 있는 형식이다. 컴포넌트는 화면을 반환하는 함수로 작성했다.

- [HomePage.tsx](../../src/pages/home/HomePage.tsx)의 `HomePage`: 화면 콘텐츠 담당
- [AppShell.tsx](../../src/app/layout/AppShell.tsx)의 `AppShell`: 여러 화면이 공유하는 레이아웃 담당

장식용 책 그림에는 `aria-hidden`을 적용했다. 실제 조작할 도서 목록과 달리 보조 기술이 읽어야 할 정보가 아니기 때문이다.

## 2. children과 PropsWithChildren

`children`은 컴포넌트 안에 넣은 UI다. `PropsWithChildren`은 그 값을 받을 수 있는 props 타입을 제공한다.

```tsx
export function AppProviders({ children }: PropsWithChildren) {
  const [queryClient] = useState(() => new QueryClient());
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}
```

[AppProviders.tsx](../../src/app/AppProviders.tsx)의 `AppProviders`는 화면 내용을 알지 않고 공통 Provider만 제공한다. `type PropsWithChildren` import는 런타임 값과 타입을 구분하는 TypeScript 문법이다.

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

## 5. useRef·useEffect·null 검사

`AppShell`은 `useRef<HTMLElement>(null)`로 본문 DOM을 참조하고, URL이 바뀌면 effect에서 제목·포커스를 갱신한다. `mainRef.current?.focus()`는 DOM이 아직 없는 null 상태를 허용한다.

`main.tsx`도 `getElementById`가 null을 반환할 수 있음을 검사한 뒤 `createRoot`에 전달한다. TypeScript의 제어 흐름 분석이 검사 이후 값을 HTMLElement로 좁히므로 강제 타입 단언이 필요하지 않다.

참조: `AppShell`의 `mainRef`·`previousPath`, `main.tsx`의 `container`.

## 6. CSS Modules와 공통 변수

`.module.css`에서 import한 클래스는 컴포넌트별 이름으로 처리해 충돌을 줄인다. 색상·글꼴은 공통 CSS 변수로 두어 전체 분위기를 한 곳에서 바꿀 수 있다.

참조: [AppShell.module.css](../../src/app/layout/AppShell.module.css), [tokens.css](../../src/shared/styles/tokens.css), [global.css](../../src/shared/styles/global.css).

## 7. 컴파일과 타입 검사는 별개

Vite의 TypeScript 변환만으로 타입 안전성이 검증되지는 않는다. `typecheck`는 앱·설정·E2E 파일을 tsc로 검사하고, `build`는 타입 검사 후 Vite 번들을 생성하도록 구성했다.

참조: [package.json](../../package.json)의 `typecheck`·`build`, [tsconfig.app.json](../../tsconfig.app.json)의 strict·noUncheckedIndexedAccess·exactOptionalPropertyTypes.

## 8. E2E의 Node·브라우저 실행 문맥

Playwright 테스트 자체는 Node에서 실행하지만 `page.evaluate()`에 전달하는 함수는 브라우저에서 실행한다. 따라서 이 함수 안의 document·window에는 DOM 타입이 필요하다.

초기에는 E2E를 DOM 타입이 없는 Node 설정에 함께 넣어 타입 오류가 발생했다. 앱·Node 설정·E2E의 검사 범위를 분리하고, [tsconfig.e2e.json](../../tsconfig.e2e.json)에 Node와 DOM 타입을 함께 적용했다. 이는 브라우저 전역 객체를 실제 Node 실행 코드에서 사용할 수 있게 만드는 설정은 아니다.

참조: [e2e/app.spec.ts](../../e2e/app.spec.ts)의 `page.evaluate()` 가로 넘침 검사, [tsconfig.node.json](../../tsconfig.node.json), [playwright.config.ts](../../playwright.config.ts).

## 9. 컴포넌트 테스트와 E2E의 차이

Vitest·React Testing Library는 jsdom에서 라우트·포커스·Provider의 동작을 빠르게 검사한다. Chromium E2E는 빌드한 앱을 실제 브라우저로 열어 history·새로고침·키보드·화면 너비를 확인한다. jsdom의 DOM 검사만으로 CSS 배치나 브라우저 동작을 보장하지 않기 때문에 두 검증을 구분했다.

E2E 통과가 시각 디자인의 만족도나 WebGL 성능을 보장하지는 않는다. 화면 검토와 FE-1의 3D 성능 검증은 별도로 진행한다.
