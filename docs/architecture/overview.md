# 프론트엔드 아키텍처 개요

> FE-0에서 만든 공통 기반과 이후 연결을 설명한다. FE-1 책장은 [책장 구조](bookshelf-prototype.md), FE-2 인증과 예정 API 계약은 [인증 구조](authentication.md)를 따른다. 실제 서재 데이터는 아직 연결하지 않았다.

## 진입점과 의존 방향

```text
main.tsx
  → StrictMode
    → AppProviders (QueryClientProvider → AuthProvider)
      → BrowserRouter
        → AppRoutes
          → AppShell (header / navigation / Outlet / footer)
            → HomePage / AboutPage / NotFoundPage / CredentialsForm
            → RequireAuth → ShelfPage (lazy)
```

- [main.tsx](../../src/main.tsx)는 DOM의 root를 확인한 뒤 앱을 마운트하고 공통 CSS를 불러온다.
- [AppProviders](../../src/app/AppProviders.tsx)는 앱 인스턴스마다 QueryClient를 생성·유지한다. 실제 도서 Query 연동은 아직 없으며 API별 정책은 후속 Feature에서 정한다.
- [AppRoutes](../../src/app/AppRoutes.tsx)는 URL과 화면을 연결하며 FE-2에서 로그인·회원가입과 `/shelf`의 인증 경계를 추가했다.
- [AppShell](../../src/app/layout/AppShell.tsx)은 레이아웃·현재 메뉴·문서 제목·화면 이동 후 본문 포커스를 담당한다.
- pages는 콘텐츠 조합, shared/styles는 디자인 변수·전역 스타일을 담당한다. FE-1에서 추가한 features/bookshelf는 책장 모델·UI·3D를 담당한다.

## 화면·스타일

상태는 서버 데이터·화면·URL·인증으로 소유자를 나눈다. 선택 근거는 [상태 소유권 ADR](../decisions/002-state-ownership.md), 학습은 [주제별 안내](../learning/README.md)를 따른다. QueryClient 캐시와 auth를 연결하는 정리 콜백은 AuthProvider가 구성하며 shared HTTP 함수는 auth를 import하지 않는다.

| 경로 | 콘텐츠 |
|---|---|
| `/` | 서비스 소개와 CSS 책장 장식 |
| `/about` | MyShelf 소개 |
| `/shelf` | 로그인 후 FE-1의 가상 도서 3D 책장·일반 목록·정보 패널 |
| `/login`, `/signup` | FE-2 로그인·회원가입 |
| 그 외 | 없는 주소 안내·홈 복귀 링크 |

컴포넌트 스타일은 CSS Modules, 공통 색·글꼴은 [tokens.css](../../src/shared/styles/tokens.css)로 관리한다. 본문 건너뛰기·focus-visible·reduced-motion 스타일을 제공한다. CSS 장식은 실제 도서·3D 책장과 구분하며 접근성 트리에서는 제외한다.

## 실행·검증 경계

- Node.js 24·npm을 사용하고 package-lock.json으로 의존성을 재현한다. 실제 버전은 lockfile을 기준으로 확인한다.
- 앱·Node 설정·E2E의 TypeScript 검사 범위를 분리한다. E2E는 page.evaluate의 브라우저 문맥 때문에 Node와 DOM 타입을 함께 사용한다.
- Vitest·React Testing Library·jsdom은 라우팅·포커스·Provider 캐시를 검사한다.
- Playwright는 재발급·서버 로그아웃을 활성화한 `.cache/e2e-dist` 산출물을 자동 빌드해 Chromium으로 검증한다. 일반 dist는 덮어쓰지 않는다. 전용 preview 서버 127.0.0.1:4173과 로컬 인증 모의 서버 127.0.0.1:18081을 직접 시작하고 정리하며 기존 서버를 재사용하지 않는다. 수동 개발용 모의 서버의 기본 8081 포트와 분리한다.
- 개발은 127.0.0.1:5173이다. /api 프록시는 경로를 그대로 기본 localhost:8080으로 보내며 `MYSHELF_API_TARGET`으로 로컬 모의 서버를 선택할 수 있다. 공통 HTTP 함수가 /api를 한 번 붙이고 프록시는 추가·제거하지 않는다. 실제 백엔드 인증 연동은 미검증이다.
- 운영 SPA 경로의 index.html fallback·HTTPS·쿠키·실제 API 연결은 후속 범위다. Vite preview는 운영 서버가 아니다.

실행 명령은 [README](../../README.md), 검증 결과와 한계는 [FE-0 기록](../planning/feature-fe-0-foundation.md)을 따른다.
