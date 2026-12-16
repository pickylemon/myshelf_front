# FE-0 — 프론트엔드 기반 구축

> 상태: 구현·실행 검증 완료, 사용자 검토 대기.

## 범위와 완료 기준

- Node.js 24·npm, Vite·React·TypeScript strict 기반 실행·빌드 환경
- app·pages·shared 책임 분리, React Router Declarative 라우팅, TanStack Query Provider
- CSS Modules·CSS 변수 기반 공통 스타일, 기본 홈·소개·없는 주소 화면
- 타입 검사·ESLint·Vitest·Playwright 구성
- 실행·빌드·타입 검사·린트·컴포넌트 테스트와 빌드 산출물 브라우저 테스트 통과
- 실제 코드 기반 학습 문서 및 검증 결과 제공, 사용자 검토

FE-1의 3D·도서 데이터, FE-2의 인증·HTTP 클라이언트·백엔드 API 호출은 포함하지 않는다. features는 첫 기능이 생길 때 생성한다. 초기 홈의 CSS 책 그림은 장식이며 3D 프로토타입·실제 도서 목록이 아니다.

## 구현 선택

- 설치 관리자는 npm, Node.js 주 버전은 24로 고정한다. 생성한 package-lock.json을 함께 커밋하고 npm ci로 재현한다.
- React Router의 중첩 레이아웃·Outlet으로 헤더·내비게이션·푸터를 공유한다.
- 라우트 이동 시 문서 제목과 본문 포커스를 갱신한다. 본문 건너뛰기 링크와 reduced-motion 스타일을 제공한다.
- QueryClient는 Provider의 lazy state initializer에서 앱 인스턴스당 한 번 생성한다. 인증 Context·API별 재시도·캐시 정책은 현재 필요하지 않아 선행 작성하지 않는다.
- 가독성을 위해 일반 CSS와 CSS Modules를 사용하고 외부 폰트·이미지 요청은 추가하지 않는다.
- 단위·컴포넌트 테스트는 Vitest + React Testing Library + jsdom, 실제 브라우저 검증은 Playwright의 Chromium을 사용한다.
- E2E는 프로덕션 빌드의 preview 서버를 전용 포트 4173에서 실행해 직접 주소 접근·새로고침·history·키보드 복귀·작은 화면 overflow를 검증한다.
- 개발 서버는 127.0.0.1:5173에 바인딩한다. /api 프록시는 localhost:8080으로 전달하며 백엔드 동작 검증은 후속 범위다.
- E2E 파일은 Node와 브라우저 evaluate 문맥이 함께 필요하므로 tsconfig.e2e.json으로 분리했다. 일반 Node 설정에는 DOM 타입을 추가하지 않았다.
- 플러그인 호환성을 확인한 뒤 지원 종료 경고가 발생한 ESLint 9 대신 ESLint 10을 적용했다.

## 검증 기록 — 2026-12-08

- 에이전트 환경: Windows, Node v24.14.1, npm 10.9.0. 최초 설치에서 npm 내부 오류가 발생해 npm 11.21.3을 일시적으로 사용하여 lockfile을 생성했다. 전역 설정은 변경하지 않았다.
- 초기 registry 연결 실패 후 네트워크 설정이 반영되어 설치에 성공했다. npm 보안 감사 결과 취약점은 0건이었다.
- 위 환경에서 `npm run check` 통과: ESLint, Vitest 2파일·3테스트, 앱·Node 설정·E2E 타입 검사, Vite 7.3.8 프로덕션 빌드.
- 에이전트의 Chrome에서 E2E 2개 시나리오의 검증은 통과했지만 서버 종료 처리가 지연되어, 명령의 정상 종료는 사용자 환경에서 확인했다.
- **사용자 일반 PowerShell:** npm ci·Chromium 설치 후 `npm run test:e2e`가 **2 passed (3.2s)**로 정상 종료했다. 사용자가 제공한 결과이며 에이전트가 같은 환경에서 실행한 결과와 구분한다.
- 에이전트의 Chrome 157.0.8103.79에서 빌드 화면을 1440×1000 / 390×844로 캡처했다. 가로 넘침은 모두 false, pageerror는 0건이었다. 이미지로 헤더·본문·책장 장식·푸터 배치를 확인했다.
- 문서 링크·JSON·줄 끝 공백은 정적 검사로 확인한다. 과거 초기 소스 검사와 실제 실행 검증을 구분한다.

### 검증 한계와 환경 처리

- 샌드박스 내 Chromium 다운로드는 CDN 허용 목록으로 차단됐다. 일반 PowerShell에서 해결할 수 있는 설치·검증은 사용자에게 명령을 안내했다.
- 환경 확인 중 추가한 브라우저 채널 선택·서버 재사용 옵션은 제거했다. 기본 Chromium·전용 preview 서버·테스트 후 정리 구성을 유지한다.
- PC·모바일 크기 화면을 확인했지만 실제 모바일 기기·Firefox·WebKit은 검증하지 않았다.
- 백엔드·인증·API 프록시 동작·3D·GPU 성능·운영 배포는 FE-0 검증 범위가 아니다.

## 결과와 후속

구현 설명은 [현재 앱 구조](../architecture/overview.md), 개념은 [TypeScript 기초](../learning/typescript/foundation.md)와 [React 상태·생명주기](../learning/react/state-and-lifecycle.md)에 정리한다. FE-1은 사용자 검토와 진행 결정 후 착수한다.
