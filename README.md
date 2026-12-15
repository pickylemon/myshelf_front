# MyShelf Frontend

개인 서재·독서 기록 서비스 MyShelf의 PC 우선 프론트엔드다. 사용자가 선택한 Shelf를 고정 프레임의 가구형 책장으로 표현하고, 책등 탐색·표지 미리보기·정보 패널을 연결하는 경험을 목표로 한다.

## 현재 상태

FE-0·FE-1을 완료했고, FE-2 인증 프론트엔드를 예정 계약으로 구현·모의 검증했다. `/shelf`는 로그인 후 접근하며 책장은 **고정 프레임·내부 선반 수평 이동**과 가상 도서를 유지한다. 백엔드 로그인 만료 시각·Refresh Token 발급은 소스에서 확인했으나 실제 연동은 미검증이다. 재발급·서버 로그아웃은 보완이 필요하므로 기본 설정에서는 비활성화한다. [FE-2 현재 인계](docs/planning/feature-fe-2-authentication.md)와 [로드맵](docs/planning/roadmap.md)을 참고한다.

## 개발 환경과 명령

Node.js 24와 npm을 사용한다. `.nvmrc`와 package.json의 engines를 기준으로 맞춘다.

```powershell
npm ci
npm run dev
```

개발 주소는 `http://127.0.0.1:5173`이다. 포트를 이미 사용 중이면 다른 주소로 자동 변경하지 않고 실패한다. 홈(`/`), 로그인(`/login`), 회원가입(`/signup`), 보호된 가상 서재(`/shelf`), 소개(`/about`), 없는 주소 안내를 제공한다. 인증 복원은 재발급 기능을 활성화한 경우에만 요청한다. `/api` 프록시는 접두사를 제거하지 않고 기본 로컬 백엔드 `http://localhost:8080`으로 같은 경로를 전달한다. 예를 들어 `/api/auth/login`은 백엔드의 `/api/auth/login`으로 연결된다. 백엔드도 `/api` 경로를 제공해야 하며, 경로 변경만으로 인증 계약 전체가 완성되는 것은 아니다.

API 호출 함수는 `/auth/login`처럼 접두사를 제외한 경로를 받고 공통 HTTP 함수가 `/api`를 한 번 붙인다. 화면 주소인 `/login`·`/shelf`는 이 API 접두사와 무관하다. 프록시 설정을 바꾼 뒤에는 개발 서버를 재시작해 적용을 확인한다. [요청 경로 학습](docs/learning/typescript/api-request-boundary.md)을 참고한다.

로그인 응답의 `accessTokenExpiresAt`은 필수다. 재발급·서버 로그아웃 사용 여부는 [.env.example](.env.example)의 `VITE_AUTH_REFRESH_ENABLED`·`VITE_AUTH_SERVER_LOGOUT_ENABLED`로 각각 지정하며 기본값은 false다. 현재 기본 설정에서는 새로고침 후 재로그인이 필요하고, 로그아웃은 브라우저 메모리와 사용자 캐시만 정리한다. HttpOnly 쿠키나 서버 세션을 폐기하는 것은 아니다. 각 API 구현·연동 검증이 끝난 뒤 해당 값만 true로 설정하고 개발 서버 재시작 또는 재빌드한다.

**실제 백엔드 없이 인증 화면을 확인하려면** 터미널 두 개를 사용한다. 단위·컴포넌트 테스트에는 아래 모의 서버도 필요 없다.

```powershell
# 첫 번째 터미널: 가짜 계정만 사용하는 로컬 모의 API
npm run mock:auth

# 두 번째 터미널: 위 모의 API로 연결해 개발 화면 실행
$env:MYSHELF_API_TARGET = 'http://127.0.0.1:8081'
$env:VITE_AUTH_REFRESH_ENABLED = 'true'
$env:VITE_AUTH_SERVER_LOGOUT_ENABLED = 'true'
npm run dev
```

처음에는 계정이 없다. 회원가입 화면에서 테스트용 이메일·새 비밀번호로 가입한 뒤 로그인한다. 실제 계정 정보를 입력하지 않는다. 모의 서버를 재시작하면 계정·로그인 기록이 사라진다. 환경 변수는 해당 터미널에만 적용된다. 실제 백엔드로 돌아갈 때는 세 환경 변수를 제거하거나 새 터미널을 사용한다. 서버의 실제 구현·DB를 검증하는 도구는 아니다.

```powershell
npm run check
npx playwright install chromium
npm run test:e2e
```

- `check`: ESLint·Vitest·프로덕션 빌드(build에 타입 검사 포함)
- `test:watch`: Vitest 감시 모드
- `test:e2e`: 재발급·서버 로그아웃을 활성화한 전용 산출물을 `.cache/e2e-dist`에 자동 빌드하고 preview·로컬 모의 API로 Chromium에서 검증한다. 일반 dist는 덮어쓰지 않는다. 실제 백엔드는 필요 없다. 4173·18081 포트가 비어 있어야 한다. E2E 모의 서버는 수동 개발용 8081과 분리한다.
- `preview`: 빌드 결과 로컬 확인. 운영 서버를 대신하지 않는다.

package-lock.json에 기록한 의존성 버전을 `npm ci`로 설치한다. Playwright 패키지는 npm 의존성이고, `playwright install chromium`은 별도의 테스트용 브라우저 다운로드다. 브라우저 다운로드에는 npm registry 외 별도 다운로드 도메인 접속이 필요하다. 일반 PowerShell의 설치·E2E는 사용자가 확인했다. 샌드박스 환경 제약을 해결하기 위한 별도 실행 옵션은 프로젝트에 유지하지 않는다.

## 코드 구성

```text
src/
├── app/            # 라우터·Provider·공통 레이아웃
├── pages/          # 홈·소개·없는 주소 화면
├── features/bookshelf/ # 도서 모델·배치·상호작용·3D 표현
├── features/auth/  # 인증 상태·갱신·회원가입/로그인 UI
├── shared/         # 공통 HTTP·디자인 변수·전역 스타일
└── test/           # 공통 테스트 정리
e2e/                # 빌드 결과를 대상으로 하는 브라우저 테스트
postman/mocks/auth/ # Node로 실행하는 로컬 인증 모의 API
```

홈의 책 그림은 CSS 장식이고 `/shelf`는 Three.js·React Three Fiber 기반 실제 3D다. 서재 화면과 3D 코드는 지연 로딩하며 홈에서는 3D 번들을 요청하지 않는다. 일반 목록으로도 같은 도서를 탐색할 수 있고 WebGL 불가 시 목록·정보를 유지한다. 8·72·160권 표본과 도서 묶음 전환을 제공하며 실제 등록 제한을 의미하지 않는다.

## 확정한 기술 방향

- React + TypeScript(strict) + Vite 기반 SPA
- React Router의 Declarative 모드
- TanStack Query와 기본 fetch 기반 공통 요청 함수
- Three.js + React Three Fiber 기반 3D 책장
- CSS Modules + CSS 변수, 필요할 때 Motion 추가
- Vitest, Playwright, TypeScript 타입 검사, ESLint

백엔드는 인접한 `../myshelf`에서 별도로 관리한다. 현재 API를 근거로 구현하되 필요한 백엔드 개선도 함께 논의한다.

## 문서

- [문서 전체 안내](docs/README.md) — 백엔드와 같은 역할별 분류와 주제별 기준 문서
- [학습 순서](docs/learning/README.md) — Java·Spring 개발자를 위한 TypeScript 70%·핵심 React 30%
- [AI 협업 지침](AGENTS.md)
- [초기 설계와 인증 목표](docs/planning/frontend-design.md)
- [Feature 로드맵](docs/planning/roadmap.md)
- [문서 관리 가이드](docs/documentation-guide.md)
- [현재 앱 구조](docs/architecture/overview.md)
- [FE-0 범위·검증 기록](docs/planning/feature-fe-0-foundation.md)
- [TypeScript 기초·FE-0 사례](docs/learning/typescript/foundation.md)
- [FE-1 범위·검증 기록](docs/planning/feature-fe-1-bookshelf.md)
- [책장 구조](docs/architecture/bookshelf-prototype.md)
- [타입으로 상태 모델링·FE-1 사례](docs/learning/typescript/state-modeling.md)
- [FE-2 범위·검증·현재 인계](docs/planning/feature-fe-2-authentication.md)
- [인증 구조·예정 API 계약](docs/architecture/authentication.md)
- [인증 타입·비동기 요청·FE-2 사례](docs/learning/authentication/client-authentication.md)
- [공통 React 상태·생명주기](docs/learning/react/state-and-lifecycle.md)
- [인증 전략 ADR](docs/decisions/001-client-authentication-lifecycle.md) · [상태 소유권 ADR](docs/decisions/002-state-ownership.md)

Feature별 범위를 합의한 뒤 세부 설계·구현·검증과 브랜치 생성·로컬 커밋은 에이전트가 수행한다. Feature 완료 시 커밋 목록·주요 변경·검증 결과를 보고하고 사용자 검토 후 다음 단계 진행 여부를 결정한다. Push·PR 생성·Merge는 사용자가 직접 수행한다. 세부 Git 원칙은 [AGENTS.md](AGENTS.md)를 따른다.
