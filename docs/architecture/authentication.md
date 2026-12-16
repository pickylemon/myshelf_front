# 프론트엔드 인증 구조와 예정 API 계약

> 프론트엔드는 구현했다. 2026-12-15 백엔드 소스에서 로그인 시 Refresh Token 발급·해시 저장·쿠키 전달과 만료 시각 반환을 확인했다. 재발급·서버 로그아웃의 완성 여부와 실제 연동은 별도 확인이 필요하다. 아래 /api 접두사는 사용자가 백엔드에 적용하기로 한 계약이다.
> 현행 백엔드의 기준은 [백엔드 인증 구조](../../../myshelf/docs/architecture/authentication.md)다. 진행·실행 결과는 [FE-2](../planning/feature-fe-2-authentication.md)를 따른다.

> 2026-12-15 현재: 로그인 응답의 만료 시각은 필수다. 12/11의 `{ accessToken }` 임시 호환은 종료했다. 재발급·서버 로그아웃은 각각 명시적 설정으로 활성화하며 기본값은 false다. 만료 시각·Refresh 쿠키 제공 여부로 API 준비 상태를 추론하지 않는다.

## 책임과 상태

토큰 보관·복원 전략의 선택 이유와 대안은 [ADR-001](../decisions/001-client-authentication-lifecycle.md)에 기록한다. 이 문서는 현재 프론트 흐름과 예정 계약의 기준점이다. 개념·Java 비교는 [인증 학습](../learning/authentication/client-authentication.md)에 둔다.

[AuthSession](../../src/features/auth/model/session.ts)은 토큰과 인증 생명주기를 담당한다. Access Token은 객체의 private 필드에만 보관하고 localStorage·sessionStorage·쿠키·문서에 저장하지 않는다. Refresh Token은 서버가 HttpOnly 쿠키로 설정하므로 프론트 JavaScript에서 읽지 않는다. 사용자 이메일·프로필 조회 API를 임의로 추가하지 않았다.

[AuthProvider](../../src/features/auth/ui/AuthProvider.tsx)는 앱마다 AuthSession 한 개를 만들고 Context로 제공한다. 변경 구독은 `useSyncExternalStore`로 연결한다. 인증 값이 바뀌면 화면이 갱신되며 서버 데이터는 Context에 복사하지 않는다. 로그아웃·로그인 전환·갱신 인증 무효 시 TanStack Query의 진행 중 조회를 취소하고 캐시를 비운다.

| 상태 | 화면 동작 |
|---|---|
| checking | 보호 화면 대신 로그인 확인 중 안내 |
| authenticated | 보호 화면 허용 |
| anonymous | 로그인 화면으로 이동, 원래 내부 주소를 보관 |
| unavailable | 서버 연결/브라우저 지원 확인 안내와 재시도 |

주 메뉴는 로그인 상태에서만 ‘내 서재’와 ‘로그아웃’을 표시한다. 비로그인 또는 인증 확인 실패 시 ‘내 서재’를 숨기고 ‘로그인’ 진입 링크를 표시한다. 확인 중에는 메뉴 자리를 확보하고 확인 중 안내를 제공한다. 확인 실패를 anonymous로 바꾸지는 않는다. 홈·소개는 계속 표시하고, 보호된 `/shelf`에서만 본문에 확인 실패와 재시도를 안내한다. 비로그인으로 확인된 경우에만 로그인으로 이동한다. 메뉴는 토큰 만료 시각을 별도로 판단하지 않는다.

`logoutPending`은 로컬 인증은 지웠지만 서버 로그아웃을 아직 확인하지 못한 상태다. 이때 자동 복원과 새 로그인 제출을 막고 서버 로그아웃 재시도를 제공한다. 페이지를 새로 열면 이 메모리 상태는 사라지므로, 서버 실패로 남은 쿠키가 다시 인증을 복원할 수 있다. 안내에서 서버 처리 완료를 주장하지 않는다.

[공통 HTTP 함수](../../src/shared/api/http.ts)는 JSON·204·ProblemDetail·Bearer 전달을 담당한다. auth Context를 import하지 않는다. 공개 요청에 Bearer를 넣지 않고, 보호 요청은 `AuthSession.protectedRequest`가 토큰을 전달한다. API 응답은 `unknown`으로 받아 필요한 필드의 런타임 타입을 검사한다.

## 예정 계약

브라우저와 백엔드는 같은 `/api` 경로를 사용한다. 공통 HTTP 함수는 `/auth/login`을 받아 `/api/auth/login`으로 요청하고, Vite 개발/preview 프록시는 이 경로를 그대로 전달한다. 호출자가 `/api`를 다시 붙이지 않는다. 기본 대상은 `http://localhost:8080`, 로컬 모의 서버를 사용할 때만 `MYSHELF_API_TARGET=http://127.0.0.1:8081`로 바꾼다. 대상 주소에는 /api를 추가하지 않는다.

| 백엔드 경로 | 요청 | 성공 | 실패 계약 |
|---|---|---|---|
| `POST /api/users` | JSON `{ email, password }` | 201·JSON UUID 문자열 | 400 입력 오류, 409·`DUPLICATE_EMAIL` |
| `POST /api/auth/login` | JSON `{ email, password }` | 200·토큰 응답 + Refresh 쿠키 | 401·`INVALID_CREDENTIALS` |
| `POST /api/auth/refresh` | JSON 본문/Bearer 없이 Refresh 쿠키 | 200·같은 토큰 응답 + 교체 쿠키 | 401·`REFRESH_AUTHENTICATION_FAILED` |
| `POST /api/auth/logout` | JSON 본문/Bearer 없이 Refresh 쿠키 | 204·현재 로그인 폐기 + 쿠키 제거. 없거나 만료된 경우도 204 | 5xx/연결 실패는 처리 완료로 간주하지 않음 |

토큰 응답은 `{ accessToken: string, accessTokenExpiresAt: string }`이다. 만료 시각은 JWT의 `exp`와 같은 UTC 시각을 ISO 8601 형식으로 전달한다. 프론트는 비어 있지 않은 accessToken과 문자열·파싱 가능한 미래 만료 시각을 필수로 검사한다. JWT 내부를 파싱하거나 30분을 별도로 하드코딩하지 않는다.

2026-12-15 소스 검토에서는 로그인 응답의 Instant accessTokenExpiresAt과 Refresh 쿠키 발급을 확인했다. /api 경로 전환 후 실제 JSON 직렬화·쿠키 전송은 다시 확인해야 하며, 재발급·서버 로그아웃의 준비 여부와는 구분한다.

보호 API는 기존 `401 / AUTHENTICATION_FAILED`를 기준으로 갱신한다. 공개 로그인 실패·403·네트워크 오류·5xx에는 같은 자동 갱신을 적용하지 않는다. 오류 본문을 읽지 못해도 HTTP 상태를 보존하고, 서버의 임의 detail을 화면에 그대로 출력하지 않는다. 400 입력 오류는 현재 백엔드에 필드별 통일 계약이 없으므로 화면에서 일반 안내를 제공한다.

위 갱신 설명은 재발급 기능을 활성화한 경로다. 비활성 상태에서는 만료 또는 보호 API의 인증 실패 시 재발급·업무 재실행 없이 인증을 정리한다. 응답 형식 검사 실패는 연결 실패와 다른 메시지로 안내한다.

회원가입 비밀번호는 현재 DTO대로 공백 없는 ASCII 영문·숫자·특수문자 8~64자를 받는다. 문자 종류별 필수 조합 정책을 추가하지 않는다. 비밀번호 확인은 프론트에서만 검사하며 서버 요청에 포함하지 않는다. 로그인에는 가입 시 길이 제한을 추가하지 않는다.

## 쿠키와 CSRF의 계약 가정

- Refresh 쿠키 이름: `myshelf_refresh`. `HttpOnly`, `SameSite=Lax`, Domain 생략.
- 쿠키 Path: `/api/auth`. 브라우저 요청과 백엔드 API 경로에 같은 접두사를 사용한다. 생성/교체/삭제에서 같은 Path·Domain을 사용한다. Cookie Path는 프록시가 제거하거나 복원하지 않는다.
- 운영은 HTTPS·Secure 필수다. 로컬 HTTP 모의 서버만 Secure를 생략한다.
- 최초 로그인 기준 최대 7일이다. 회전 시 남은 수명만 쿠키에 반영하고 서버도 최초 만료 시각을 검사한다.
- POST/PATCH/DELETE에는 `X-MyShelf-Request: browser`를 요구하고, 서버는 허용한 Origin도 검증한다. 외부 Origin에 자격 증명 요청을 허용하지 않는다. 헤더 값은 비밀값이 아니며, 외부 사이트의 일반 폼 제출을 거절하는 용도다.

실제 백엔드가 전용 헤더·Origin 검증을 구현하고 보안 필터의 오류 계약을 맞춰야 한다. HttpOnly나 SameSite만으로 CSRF 방어가 끝나지 않는다. [OWASP CSRF 설명](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html)을 참고했다. 직접 API 클라이언트의 Origin 생략 허용 여부와 리버스 프록시 설정은 백엔드 단계에서 결정한다. 현재 모의 서버는 헤더 없는 변경 요청을 403으로 거절한다.

## 복원·갱신·로그아웃 흐름

재발급 기능이 활성화되면 앱 시작 시 `/api/auth/refresh`를 요청해 인증을 복원한다. 401이면 비로그인, 연결 실패·5xx·응답 형식 오류는 확인 불가로 처리한다. 공개 홈·소개·로그인 화면은 복원 실패에도 볼 수 있다.

[capabilities.ts](../../src/features/auth/model/capabilities.ts)는 `VITE_AUTH_REFRESH_ENABLED`·`VITE_AUTH_SERVER_LOGOUT_ENABLED`가 문자열 `'true'`인 경우에만 각각 기능을 활성화한다. 기본값은 둘 다 false이며 [.env.example](../../.env.example)에 명시했다. AuthProvider가 이 설정을 AuthSession에 주입한다. 재발급 비활성 시 시작 복원 요청을 보내지 않고 비로그인으로 시작한다. 새로고침 후 재로그인이 필요하다. 각 API 구현·검증이 끝난 뒤 별도로 활성화하고 개발 서버를 재시작하거나 재빌드한다.

보호 요청은 서버가 전달한 만료 시각이 지났다면 먼저 갱신한다. 그 밖에는 원래 요청을 보내고 `401 / AUTHENTICATION_FAILED`에 한해 갱신한다. 같은 탭의 동시 갱신은 Promise 한 개를 공유한다. GET은 갱신 후 최대 한 번 재실행하며 재실행마저 인증 실패하면 인증을 정리한다. 쓰기 요청은 갱신 후에도 자동 재실행하지 않고 호출자에게 실패를 전달한다. FE-3 이후 호출 화면이 이를 안내하고 사용자가 결과를 확인하게 해야 한다. 별도의 Query/Mutation 재시도도 API 성격에 따라 명시해야 한다.

여러 탭에서는 Web Locks의 같은 이름 잠금으로 로그인·재발급·로그아웃을 순서대로 보낸다. 다음 요청은 이전 응답의 Set-Cookie가 처리된 다음 시작하므로 갱신된 쿠키를 사용한다. 탭마다 Access Token은 따로 갖고, BroadcastChannel에는 토큰 대신 `login`/`logout` 이벤트만 보낸다. 다른 탭의 로그인 이벤트는 기존 인증·캐시를 지우고 다시 복원한다. 로그아웃 이벤트는 즉시 로컬 인증·캐시를 지운다. Web Locks가 없으면 서버 요청을 진행하지 않고 확인 실패를 표시한다. 지원 기준은 secure context에서 Web Locks·BroadcastChannel을 제공하는 브라우저이며 현재 Chromium만 자동 검증했다.

로그아웃은 먼저 토큰·캐시를 정리하고 다른 탭에도 알린다. 이후 서버에서 Refresh 세션을 폐기하고 쿠키를 제거한다. 성공하면 완료하고, 실패하면 재시도 안내를 유지한다. 기존 Access Token은 서버에서 만료까지 유효할 수 있다는 초기 합의를 유지한다.

서버 로그아웃 비활성 시 서버 요청 없이 로컬 정리로 완료한다. HttpOnly Refresh 쿠키·서버 세션·기존 Access Token은 폐기하지 않는다. 서버가 Refresh Token을 발급했더라도 세션 폐기 구현·검증이 끝나기 전에는 활성화하지 않는다. 서버 로그아웃 활성 시에는 위 실패·재시도 흐름을 유지한다. 다른 탭의 로그인 후 자동 복원도 재발급 활성 시에만 가능하다.

로그인 상태 전환마다 `epoch` 숫자를 올린다. 비동기 요청이 완료됐을 때 시작 당시 숫자와 다르면 결과를 거절한다. 따라서 로그아웃 전에 시작한 복원·업무 조회가 늦게 끝나도 토큰을 되살리거나 이전 사용자 데이터를 호출자에게 반환하지 않는다. 갱신 네트워크 오류는 기존 인증과 캐시를 즉시 삭제하는 근거로 삼지 않는다.

## 로컬 모의 서버

[모의 서버](../../postman/mocks/auth/default.js)는 Node 내장 모듈만 사용하고 `127.0.0.1:8081`에서 실행한다. 최초 상태에는 계정이 없으며 재시작하면 모든 기록이 사라진다. 가짜 이메일·새 비밀번호로 회원가입해 사용한다. 실제 계정을 입력하거나 외부에 배포하지 않는다.

모의 서버도 업무 API의 /api 접두사를 제거하지 않는다. /api 없는 요청과 /api/api 중복 경로는 404로 거절해 잘못된 프록시 설정을 드러낸다. `/__mock/health`만 로컬 테스트 서버의 시작 확인용 예외다. Playwright는 전용 18081 포트에서 모의 서버를 시작해 수동 개발용 8081과 분리하고, 프록시를 통과한 가입·로그인·쿠키 재발급·로그아웃과 잘못된 접두사 경로를 검사한다. 이 검사는 실제 백엔드 기능 완성을 뜻하지 않는다.

가입 뒤 로그인 가능한 상태, Refresh 교체와 이전 토큰 재사용 시 해당 로그인 폐기, 로그아웃, 최소 보호 조회를 제공한다. 서버 기록의 수명은 최초 로그인 기준이며 기존 Access Token은 로그아웃으로 제거하지 않는다. 모의 토큰은 난수이고 실제 JWT 검증·PostgreSQL·Spring Security 필터를 재현하지 않는다. 추가 CLI 설치·로그인·외부 게시 없이 Node로 직접 실행한다.

Playwright는 두 기능을 활성화한 전용 산출물을 `.cache/e2e-dist`에 빌드하고 모의 서버와 preview를 자동 시작한다. 일반 dist를 덮어쓰지 않는다. 인증 E2E의 요청·쿠키는 실제 HTTP로 오가지만 **실제 백엔드 검증은 아니다.** Vitest는 함수를 주입해 활성·비활성 동작을 검사하므로 모의 서버조차 필요 없다. 로컬 실행 방법은 [README](../../README.md)를 따른다.
