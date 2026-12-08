# MyShelf Frontend

개인 서재·독서 기록 서비스 MyShelf의 PC 우선 프론트엔드다. 사용자가 선택한 Shelf를 회전형 가구 책장으로 표현하고, 책등 탐색·표지 미리보기·정보 패널을 연결하는 경험을 목표로 한다.

## 현재 상태

초기 설계와 개발 로드맵을 합의한 상태다. 앱 코드·패키지·실행 환경은 아직 생성하지 않았다. 실행·빌드·테스트 명령은 FE-0에서 실제 구성과 함께 추가한다.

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

Feature별 범위를 합의한 뒤 세부 설계·구현·검증과 브랜치 생성·로컬 커밋은 에이전트가 수행한다. Feature 완료 시 커밋 목록·주요 변경·검증 결과를 보고하고 사용자 검토 후 다음 단계 진행 여부를 결정한다. Push·PR 생성·Merge는 사용자가 직접 수행한다. 세부 Git 원칙은 [AGENTS.md](AGENTS.md)를 따른다.
