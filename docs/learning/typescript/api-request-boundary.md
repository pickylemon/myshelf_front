# API 요청 경로 — 접두사를 한 곳에서 관리하기

FE-2 후속 /api 경로 통일의 사례다. 백엔드의 모든 업무 API가 /api로 시작하기로 합의했고, 프론트도 같은 경로를 전달한다. CSS·렌더링 기법 대신 함수 입력·타입과 실제 URL의 차이, 요청 경계를 읽는다.

## 요청이 만들어지는 흐름

```text
React 화면: /login
  → AuthSession.login → request('/auth/login', ...)
  → 공통 HTTP 함수: /api/auth/login
  → Vite 프록시: 경로를 그대로 전달
  → 백엔드: /api/auth/login
```

화면 주소 /login은 React Router가 선택할 페이지다. API 주소 /api/auth/login은 공통 HTTP 함수가 만든 네트워크 요청이다. Vite는 /api로 시작하는 요청을 백엔드에 전달하며, 이제 rewrite로 접두사를 제거하지 않는다. 프록시는 React Router가 아니라 개발 서버의 설정이다.

## TypeScript가 검사하는 것과 실제 경로

[request](../../../src/shared/api/http.ts)의 실제 선언과 fetch 호출 중 일부다.

```ts
export async function request(path: string, options: RequestOptions = {}): Promise<unknown> {
  // 본문 생략
}
```

`path: string`은 문자열을 받는다는 타입이다. `/auth/login`이 올바른 API인지, `/api`를 두 번 붙였는지는 타입 선언만으로 보장하지 않는다. `options: RequestOptions = {}`는 타입 검사와 JavaScript의 기본값을 함께 사용한다. 옵션 생략 시 빈 객체를 사용하고, method 같은 필드는 공통 함수가 기본값을 적용한다.

```ts
fetch(`/api${path}`, {
  // options 구성 생략
});
```

백틱 안의 `${path}`는 JavaScript 문자열 보간이다. TypeScript만의 문법이 아니며 실제 실행 때 URL을 만든다. `Promise<unknown>`은 비동기 응답의 값이 아직 검증되지 않았다는 뜻이다. 파싱과 타입 좁히기는 [인증 학습](../authentication/client-authentication.md#2-unknown을-검사해서-타입을-좁히기)에서 이어 읽는다.

이번에는 경로를 브랜드 타입이나 범용 라우팅 엔진으로 만들지 않았다. 접두사 소유자를 공통 함수 하나로 정하고 호출부·프록시·모의 API에서 같은 계약을 검사한다. Java/Spring에서도 Controller 경로와 게이트웨이의 경로 재작성은 별도 설정인 것처럼, 클라이언트 함수의 인자와 실제 HTTP 경로를 구분한다.

## 유지보수와 검증

- AuthSession에는 /auth/login을 전달하고, 공통 HTTP 함수가 /api를 한 번 붙인다. 호출부에 /api/auth/login을 넘기면 중복된다.
- Vite target은 서버 주소다. target에 /api를 추가하거나 rewrite로 제거하지 않는다. 설정 변경 후 개발 서버 재시작으로 적용을 확인한다.
- Refresh 쿠키의 Path도 브라우저가 실제 요청하는 /api/auth와 맞아야 한다. 프록시에서 요청 경로를 바꿔도 브라우저의 쿠키 선택은 그 이전에 일어난다.
- [경로 E2E](../../../e2e/api-prefix.spec.ts)는 프록시를 통한 가입·로그인·Refresh·로그아웃과 쿠키 범위를 검사한다. 모의 서버가 접두사를 임의 제거하면 실제 백엔드와 다른 주소도 성공해 회귀를 숨길 수 있으므로, 잘못된 경로는 거절한다.

React의 필수 개념은 여기서 화면 URL과 요청 동작의 책임을 나누는 것이다. 로그인 버튼 이벤트는 AuthSession에 작업을 맡기고, Router의 페이지 경로와 API 경로를 같은 규칙으로 바꾸지 않는다.

복습: /api를 붙이는 코드와 프록시의 역할은 무엇이 다른가? path가 string이라는 사실은 어떤 경로 오류를 잡지 못하는가? 모의 서버가 접두사 유무를 모두 허용하면 무엇을 검증하지 못하는가?
