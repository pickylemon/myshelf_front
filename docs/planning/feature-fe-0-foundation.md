# FE-0 — 프론트엔드 기반 구축

> 상태: 구현 초안 작성, 의존성 설치·실행 검증 대기.

## 범위와 완료 기준

- Node.js 24·npm, Vite·React·TypeScript strict 기반 실행·빌드 환경
- app·pages·shared 책임 분리, React Router Declarative 라우팅, TanStack Query Provider
- CSS Modules·CSS 변수 기반 공통 스타일, 기본 홈·소개·없는 주소 화면
- 타입 검사·ESLint·Vitest·Playwright 구성
- 실행·빌드·타입 검사·린트·컴포넌트 테스트와 빌드 산출물 브라우저 테스트 통과
- 실제 코드 기반 학습 문서 및 검증 결과 제공, 사용자 검토

FE-1의 3D·도서 데이터, FE-2의 인증·HTTP 클라이언트·백엔드 API 호출은 포함하지 않는다. features는 첫 기능이 생길 때 생성한다. 초기 홈의 CSS 책 그림은 장식이며 3D 프로토타입·실제 도서 목록이 아니다.

## 구현 선택

- 설치 관리자는 npm, Node.js 주 버전은 24로 고정한다. package-lock.json은 설치 성공 시 생성하고 함께 커밋한다.
- React Router의 중첩 레이아웃·Outlet으로 헤더·내비게이션·푸터를 공유한다.
- 라우트 이동 시 문서 제목과 본문 포커스를 갱신한다. 본문 건너뛰기 링크와 reduced-motion 스타일을 제공한다.
- QueryClient는 Provider의 lazy state initializer에서 앱 인스턴스당 한 번 생성한다. 인증 Context·API별 재시도·캐시 정책은 현재 필요하지 않아 선행 작성하지 않는다.
- 가독성을 위해 일반 CSS와 CSS Modules를 사용하고 외부 폰트·이미지 요청은 추가하지 않는다.
- 단위·컴포넌트 테스트는 Vitest + React Testing Library + jsdom, 실제 브라우저 검증은 Playwright의 Chromium을 사용한다.
- E2E는 프로덕션 빌드의 preview 서버를 전용 포트 4173에서 실행해 직접 주소 접근·새로고침·history·키보드 복귀·작은 화면 overflow를 검증한다.
- 개발 서버는 127.0.0.1:5173에 바인딩한다. /api 프록시는 localhost:8080으로 전달하며 백엔드 동작 검증은 후속 범위다.

## 현재 검증과 남은 작업

- 로컬 Node v24.14.1·npm 10.9.0 확인. 작업 브랜치 `chore/fe-0-foundation` 생성.
- 현재 세션에서 npm registry 접근이 `ENOTFOUND registry.npmjs.org`로 실패했다. 사용자 설정 변경 후 재시도도 동일했다.
- 패키지 설치, lockfile 생성, 타입 검사·린트·Vitest·빌드·Playwright 실행은 아직 수행하지 못했다. 이 초안을 완료 상태로 취급하지 않는다.
- `node --check`로 eslint.config.js·vite.config.ts·vitest.config.ts·playwright.config.ts·e2e/app.spec.ts의 구문 검사를 통과했다. TSX 컴포넌트의 구문·타입 검사까지 수행한 것은 아니다.
- Python 일회성 검사로 JSON 파싱·UTF-8 읽기·줄 끝 공백, 로컬 링크 35개·로컬 import 15개, npm script 참조를 확인했다. `git diff --check`도 통과했다.
- 위 정적 확인은 TypeScript 타입 검사·ESLint·테스트·브라우저 시각 검증을 대신하지 않는다.

### 네트워크 설정 반영 후 재개

1. `npm view vite version --fetch-retries=0 --fetch-timeout=15000`으로 실제 연결 확인.
2. `npm install` 실행. 의존성 호환성을 확인하고 package-lock.json 생성.
3. `npm run check` 실행, 실패 원인 수정.
4. `npx playwright install chromium` 실행. 브라우저 다운로드 도메인 접근이 별도로 필요할 수 있다.
5. `npm run test:e2e` 실행. 시각 점검도 별도로 진행하고 환경·한계를 기록.
6. README·학습 문서·로드맵에 실제 결과 반영 후 로컬 커밋, 사용자 검토 요청.
