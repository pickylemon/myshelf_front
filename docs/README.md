# 문서 안내

백엔드와 같은 역할별 분류를 사용한다. 기능을 만들 때의 계획, 현재 구현, 선택 이유, 학습 내용을 구분해서 찾는다. 백엔드 전용 `database/`처럼 아직 프론트에서 다룰 내용이 없는 디렉터리는 만들지 않는다.

| 알고 싶은 것 | 먼저 읽을 문서 |
|---|---|
| 현재 진행 상태와 다음 작업 | [로드맵](planning/roadmap.md), [FE-2 인계](planning/feature-fe-2-authentication.md) |
| 제품·기술의 합의 범위 | [초기 설계](planning/frontend-design.md) |
| 현재 코드의 책임·데이터 흐름 | [아키텍처 개요](architecture/overview.md) |
| 인증의 현재 구현과 예정 계약 | [인증 구조](architecture/authentication.md) |
| 가상 책장 구조 | [책장 프로토타입](architecture/bookshelf-prototype.md) |
| 중요한 대안을 선택한 이유 | [인증 토큰 보관 ADR](decisions/001-client-authentication-lifecycle.md), [상태 소유권 ADR](decisions/002-state-ownership.md) |
| TypeScript 70%·핵심 React 30% 학습 순서 | [학습 안내](learning/README.md) |
| 문서를 어디에 어떻게 기록할지 | [문서 관리 가이드](documentation-guide.md) |

## 디렉터리 역할

```text
docs/
├── README.md
├── documentation-guide.md
├── planning/           # 목표·정책·Feature 범위·진행과 검증 기록
├── architecture/       # 현재 구현의 책임·의존 관계·흐름
├── decisions/          # 번호가 있는 ADR: 배경·대안·선택·장단점
└── learning/           # 코드에서 배운 내용을 주제별로 분류
    ├── typescript/
    ├── react/
    ├── authentication/
    └── rendering/      # 선택 보충, 기본 학습 범위에서 제외
```

실제 장애를 별도 기록할 필요가 생기면 백엔드처럼 `troubleshooting/`을 만든다. 현재 Feature 문서에 남은 과거 검증·환경 기록은 그대로 보존한다. 빈 분류를 채우려고 문서를 늘리지 않는다.

## 이번 문서 정리의 범위

`docs/align-documentation`은 `feat/fe-2-authentication`의 `429d3fb`에서 분기했다. 문서 커밋은 FE-2 코드에 의존하며, 별도 브랜치를 만들었다고 FE-2와 독립적인 기반이 되는 것은 아니다. Push·PR·Merge는 사용자가 수행한다.

기존 FE-0·FE-1·FE-2 학습 문서는 아래 주제로 재구성했다. TypeScript 문법·핵심 React 원리는 보완하고, GPU·애니메이션의 고유한 설명은 선택 자료로 보존했다. Feature 문서의 과거 실행 결과는 새 검증으로 덮어쓰지 않았다.

| 이전 경로 | 현재 읽을 곳 |
|---|---|
| `architecture/frontend-foundation.md` | [architecture/overview.md](architecture/overview.md) |
| `learning/fe-0-foundation.md` | [타입 기초](learning/typescript/foundation.md), [React 상태·생명주기](learning/react/state-and-lifecycle.md) |
| `learning/fe-1-bookshelf.md` | [상태 모델링](learning/typescript/state-modeling.md), [React 상태·생명주기](learning/react/state-and-lifecycle.md), [렌더링 보충](learning/rendering/bookshelf-prototype-notes.md) |
| `learning/fe-2-authentication.md` | [클라이언트 인증 학습](learning/authentication/client-authentication.md) |

문서 정리 당시에는 인증 확인 실패를 상단 메뉴에서 재시도하는 동작을 유지했다. 이후 `fix/auth-public-navigation`에서 공개 화면의 상단은 로그인 진입 링크를 제공하고, 보호 화면 본문에서만 실패·재시도를 안내하도록 수정했다. 인증 상태의 확인 실패와 비로그인 구분은 유지한다.

## 문서 정리 검증 — 2026-12-09

로컬 파일 링크·Markdown 제목 앵커 검사와 `git diff --check`를 통과했다. 주요 예제의 실제 파일·함수·타입을 대조했고, 문서 브랜치의 변경은 AGENTS·README·docs에 한정했다. 문서 작업에서는 앱 빌드·단위 테스트·E2E를 새로 실행하지 않았다. 코드·모의 API·운영 환경의 검증 이력과 한계는 FE-2 기록에 남아 있다.

번호 있는 ADR은 기존 합의의 근거를 정리한 것이며, 모의 API 성공을 실제 백엔드 구현 완료로 기록하지 않았다. 링크 검사도 학습 예제 전체의 컴파일·브라우저 실행이나 외부 사이트의 가용성을 보장하지 않는다.
