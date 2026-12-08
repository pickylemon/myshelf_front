# FE-0 학습 — 앱의 진입점·화면·공통 상태

> 구현 초안 기준. 패키지 설치·타입 검사·실행 검증은 네트워크 설정 반영 후 수행할 예정이다.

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

참조: [AppProviders.test.tsx](../../src/app/AppProviders.test.tsx)의 캐시 유지·인스턴스 분리 테스트. 아직 실행 전이다.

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

Vite의 TypeScript 변환만으로 타입 안전성이 검증되지는 않는다. `typecheck`는 앱·설정 파일을 tsc로 검사하고, `build`는 타입 검사 후 Vite 번들을 생성하도록 구성했다.

참조: [package.json](../../package.json)의 `typecheck`·`build`, [tsconfig.app.json](../../tsconfig.app.json)의 strict·noUncheckedIndexedAccess·exactOptionalPropertyTypes. 타입 검사는 아직 실행 전이다.
