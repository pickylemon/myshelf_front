# MyShelf Frontend

개인 서재·독서 기록 서비스 MyShelf의 PC 우선 프론트엔드다. 사용자가 선택한 Shelf를 고정 프레임의 가구형 책장으로 표현하고, 책등 탐색·표지 미리보기·정보 패널을 연결하는 경험을 목표로 한다.

## 현재 상태

FE-0·FE-1을 완료했다. 사용자 비교 결과 **고정 프레임·내부 선반 수평 이동**을 채택했고 `/shelf`에서 이 방식만 제공한다. 비교 UI·미채택 구현은 제거했으며 이전 실험은 Git 이력에 남아 있다. 가구 감성은 유지하고 표현은 추후 변경할 수 있다. 가상 도서만 사용하며 실제 API·인증·저장은 없다. 다음은 새 세션에서 FE-2 인증 범위·계약을 논의하는 것이다. [FE-1 완료·인계](docs/planning/feature-fe-1-bookshelf.md#완료새-세션-인계--2026-12-09)와 [로드맵](docs/planning/roadmap.md)을 참고한다.

## 개발 환경과 명령

Node.js 24와 npm을 사용한다. `.nvmrc`와 package.json의 engines를 기준으로 맞춘다.

```powershell
npm ci
npm run dev
```

개발 주소는 `http://127.0.0.1:5173`이다. 포트를 이미 사용 중이면 다른 주소로 자동 변경하지 않고 실패한다. 현재 화면은 홈(`/`), 체험 서재(`/shelf`), 소개(`/about`), 없는 주소 안내이며 백엔드를 호출하지 않는다. `/api` 프록시는 로컬 백엔드 `http://localhost:8080`으로 연결하도록 구성했다.

```powershell
npm run check
npx playwright install chromium
npm run test:e2e
```

- `check`: ESLint·Vitest·프로덕션 빌드(build에 타입 검사 포함)
- `test:watch`: Vitest 감시 모드
- `test:e2e`: 기존 dist 산출물을 preview 서버로 열어 Chromium에서 검증. 먼저 build 또는 check를 실행한다.
- `preview`: 빌드 결과 로컬 확인. 운영 서버를 대신하지 않는다.

package-lock.json에 기록한 의존성 버전을 `npm ci`로 설치한다. Playwright 패키지는 npm 의존성이고, `playwright install chromium`은 별도의 테스트용 브라우저 다운로드다. 브라우저 다운로드에는 npm registry 외 별도 다운로드 도메인 접속이 필요하다. 일반 PowerShell의 설치·E2E는 사용자가 확인했다. 샌드박스 환경 제약을 해결하기 위한 별도 실행 옵션은 프로젝트에 유지하지 않는다.

## 코드 구성

```text
src/
├── app/            # 라우터·Provider·공통 레이아웃
├── pages/          # 홈·소개·없는 주소 화면
├── features/bookshelf/ # 도서 모델·배치·상호작용·3D 표현
├── shared/styles/ # 디자인 변수·전역 스타일
└── test/           # 공통 테스트 정리
e2e/                # 빌드 결과를 대상으로 하는 브라우저 테스트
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

- [AI 협업 지침](AGENTS.md)
- [초기 설계와 인증 목표](docs/planning/frontend-design.md)
- [Feature 로드맵](docs/planning/roadmap.md)
- [문서 관리 가이드](docs/documentation-guide.md)
- [현재 앱 구조](docs/architecture/frontend-foundation.md)
- [FE-0 범위·검증 기록](docs/planning/feature-fe-0-foundation.md)
- [FE-0 React·TypeScript 학습](docs/learning/fe-0-foundation.md)
- [FE-1 범위·검증 기록](docs/planning/feature-fe-1-bookshelf.md)
- [책장 구조](docs/architecture/bookshelf-prototype.md)
- [FE-1 React·TypeScript 학습](docs/learning/fe-1-bookshelf.md)

Feature별 범위를 합의한 뒤 세부 설계·구현·검증과 브랜치 생성·로컬 커밋은 에이전트가 수행한다. Feature 완료 시 커밋 목록·주요 변경·검증 결과를 보고하고 사용자 검토 후 다음 단계 진행 여부를 결정한다. Push·PR 생성·Merge는 사용자가 직접 수행한다. 세부 Git 원칙은 [AGENTS.md](AGENTS.md)를 따른다.
