# MyShelf Frontend

개인 서재·독서 기록 서비스 MyShelf의 PC 우선 프론트엔드다. 사용자가 선택한 Shelf를 회전형 가구 책장으로 표현하고, 책등 탐색·표지 미리보기·정보 패널을 연결하는 경험을 목표로 한다.

## 현재 상태

FE-0 기반 구축 초안을 작성했다. 앱 진입점·화면 이동·공통 스타일·Provider와 검증 도구 설정이 있으며, 패키지 설치·실행 검증은 아직 완료하지 않았다. 현재 세션의 npm registry 연결이 실패해 새 세션에서 검증을 재개할 예정이다. [FE-0 작업 문서](docs/planning/feature-fe-0-foundation.md)를 참고한다.

## 개발 환경과 명령

Node.js 24와 npm을 사용한다. `.nvmrc`와 package.json의 engines를 기준으로 맞춘다. 아래 명령은 구성한 실행 경로이며 아직 실제 통과를 확인한 결과가 아니다.

```powershell
npm install
npm run dev
```

개발 주소는 `http://127.0.0.1:5173`이다. 포트를 이미 사용 중이면 다른 주소로 자동 변경하지 않고 실패한다. 현재 화면은 홈(`/`), 소개(`/about`), 없는 주소 안내이며 백엔드를 호출하지 않는다. `/api` 프록시는 로컬 백엔드 `http://localhost:8080`으로 연결하도록 구성했다.

```powershell
npm run check
npx playwright install chromium
npm run test:e2e
```

- `check`: ESLint·Vitest·프로덕션 빌드(build에 타입 검사 포함)
- `test:watch`: Vitest 감시 모드
- `test:e2e`: 기존 dist 산출물을 preview 서버로 열어 Chromium에서 검증. 먼저 build 또는 check를 실행한다.
- `preview`: 빌드 결과 로컬 확인. 운영 서버를 대신하지 않는다.

최초 설치 성공 후 package-lock.json을 커밋하고 이후 동일 환경 설치에는 `npm ci`를 사용한다. 현재는 설치 전이므로 lockfile이 없다. 패키지 범위·상호 호환성은 설치와 검사 단계에서 확인해야 한다. Playwright 브라우저 다운로드에는 npm registry 외 별도 다운로드 도메인 접속이 필요할 수 있다.

## 코드 구성

```text
src/
├── app/            # 라우터·Provider·공통 레이아웃
├── pages/          # 홈·소개·없는 주소 화면
├── shared/styles/ # 디자인 변수·전역 스타일
└── test/           # 공통 테스트 정리
e2e/                # 빌드 결과를 대상으로 하는 브라우저 테스트
```

features 디렉터리와 3D·인증 패키지는 해당 기능을 구현할 때 추가한다. 초기 홈의 책 그림은 CSS 장식이며 FE-1의 3D 책장 구현과 구분한다.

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
- [FE-0 범위·검증·재개 절차](docs/planning/feature-fe-0-foundation.md)
- [FE-0 React·TypeScript 학습](docs/learning/fe-0-foundation.md)

Feature별 범위를 합의한 뒤 세부 설계·구현·검증과 브랜치 생성·로컬 커밋은 에이전트가 수행한다. Feature 완료 시 커밋 목록·주요 변경·검증 결과를 보고하고 사용자 검토 후 다음 단계 진행 여부를 결정한다. Push·PR 생성·Merge는 사용자가 직접 수행한다. 세부 Git 원칙은 [AGENTS.md](AGENTS.md)를 따른다.
