# 학습 안내 — TypeScript 70%·핵심 React 30%

대상 독자는 Java·Spring으로 백엔드를 개발하며 React를 사용해 본 개발자다. 프론트엔드 전문 기술의 전 범위를 공부하는 대신, 현재 코드의 타입과 데이터 흐름을 이해하고 다른 프로젝트에서도 활용할 수 있는 지식을 익힌다. TypeScript는 입문 수준부터 설명한다.

70:30은 설명과 학습 시간의 우선순위다. 문서 개수나 글자 수를 기계적으로 맞추지 않는다. TypeScript 문법을 읽는 법·타입 설계·런타임 경계를 먼저 다루고, 그 코드가 React 상태와 화면에 연결되는 데 필요한 개념을 이어서 읽는다.

## 핵심 읽기

| 순서 | 문서 | 코드에서 확인할 질문 |
|---|---|---|
| 1 | [TypeScript 기초](typescript/foundation.md) | 타입이 없어지는 시점, null 검사, 타입 추론과 제네릭, 객체의 구조로 타입을 맞추는 방식은 Java와 어떻게 다른가? |
| 2 | [상태와 읽기 전용 타입](typescript/state-modeling.md) | 선택 상태를 잘못 만들지 않도록 타입을 설계하고, 중복 데이터와 직접 수정을 줄이는 방법은 무엇인가? |
| 3 | [클라이언트 인증의 타입과 비동기 요청](authentication/client-authentication.md) | API의 unknown을 검사하고, 함수 주입·Promise·요청 옵션 타입으로 인증 경계를 어떻게 지키는가? |
| 4 | [필수 React 상태·생명주기](react/state-and-lifecycle.md) | 상태 변경이 화면에 연결되는 과정, state/ref/effect/Context의 서로 다른 역할은 무엇인가? |

각 문서는 상황·짧은 실제 코드 또는 표시된 설명용 코드·문법 해석·사용 이유·Java/Spring과의 비교·유지보수 주의사항을 연결한다. 비교는 이해를 위한 출발점이며 React Context를 Spring DI 컨테이너, 브라우저 인증 객체를 서버 세션과 동일하게 취급하지 않는다.

## Feature에서 찾아 읽기

| 구현 사례 | 학습할 부분 |
|---|---|
| FE-0 기반 구축 | 타입 기초, React 문서의 객체 수명·라우터·Provider |
| FE-1 가상 책장 | 판별 유니온·읽기 전용 타입·콜백, React의 함수형 상태 갱신과 파생 값 |
| FE-2 인증 | 응답 검증·함수 타입·제네릭·Promise·오류 분기, Context·외부 상태 구독·effect 정리 |

실제 서버 데이터의 Query 사용 사례는 FE-3 이후 추가한다. 현재 인증에서 QueryClient를 비우는 코드는 있지만, 실제 도서 목록을 Query로 읽는 기능이 구현된 것은 아니다.

FE-2 후속 경로 통일은 [API 요청 경계](typescript/api-request-boundary.md)에서 읽는다. 공통 함수의 문자열 인자·옵션 타입과 실제 /api 요청, 프록시·쿠키의 책임을 Java/Spring의 경로 설정과 비교한다.

## 기본 범위에서 제외하는 내용

CSS·색·가구 좌표·애니메이션 보간·Three.js 상세 API는 기본 학습 대상이 아니다. 기존 GPU 자원 정리와 전환 동작의 고유한 기록은 [책장 렌더링 보충](rendering/bookshelf-prototype-notes.md)에 남겼다. 자원 정리의 일반 React 원리는 핵심 문서에서 먼저 읽을 수 있다.

실제 API·테스트 실행 여부와 성능 결과는 [로드맵](../planning/roadmap.md)에서 해당 Feature 기록으로 찾아간다. 학습 문서 읽기는 다음 개발을 시작하는 조건이 아니다.
