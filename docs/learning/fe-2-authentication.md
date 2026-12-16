# FE-2 학습: 인증 상태와 비동기 요청

이번에는 로그인 화면을 만드는 것과 함께, 새로고침·동시 요청·로그아웃 사이에서 인증 상태를 일관되게 유지했다. 먼저 1~3을 읽고, 동시성 구현이 궁금할 때 4~5를 읽으면 된다. React 기본 상태·Context의 이전 설명은 [FE-0](fe-0-foundation.md)을 참고한다.

## 핵심 1. 비로그인과 아직 모르는 상태를 구분하기

새로고침 직후에는 메모리의 Access Token이 없다. 그러나 브라우저에 Refresh 쿠키가 남아 있으면 서버에 요청해서 로그인을 복원할 수 있다. 따라서 토큰이 없다는 이유만으로 바로 로그인 화면을 보여주면 화면이 잠깐 바뀌거나 잘못 이동한다.

실제 [AuthStatus](../../src/features/auth/model/session.ts)는 다음과 같다.

```ts
export type AuthStatus = 'checking' | 'anonymous' | 'authenticated' | 'unavailable';
```

`type`은 타입 이름을 붙인다. 따옴표로 감싼 값은 아무 문자열이 아니라 정확히 그 문자열만 허용한다. `|`는 그중 하나라는 뜻이다. 따라서 `status: 'loading'`을 넣으면 TypeScript 오류가 난다.

`checking`이면 기다리는 화면, `anonymous`면 로그인 화면, `unavailable`이면 확인 실패와 재시도를 제공한다. 서버 연결 실패를 로그아웃으로 오인하지 않는 것도 이 구분 덕분이다. 실제 분기는 [RequireAuth](../../src/features/auth/ui/RequireAuth.tsx)에 있다.

주 메뉴도 같은 상태로 결정한다. [AppShell](../../src/app/layout/AppShell.tsx)의 `state.status === 'authenticated' && <NavLink ...>`는 조건이 참일 때만 ‘내 서재’ 링크를 렌더링한다. Access Token 만료 뒤에도 갱신으로 로그인을 유지할 수 있으므로 메뉴에서 만료 시간을 따로 검사하지 않는다. 메뉴를 숨기는 것은 화면 표시일 뿐이며 직접 URL 접근은 RequireAuth가 계속 처리한다.

## 핵심 2. Context와 별도 인증 객체 연결하기

인증 상태는 화면뿐 아니라 HTTP 요청 처리에서도 필요하다. 이번에는 AuthSession 객체가 상태를 관리하고 React는 변경을 구독한다.

[AuthProvider](../../src/features/auth/ui/AuthProvider.tsx)의 실제 코드 일부다.

```tsx
const state = useSyncExternalStore(session.subscribe, session.getSnapshot);
```

`getSnapshot`은 현재 상태를 반환한다. `subscribe`는 상태가 바뀔 때 React에 알려 줄 함수를 등록한다. React는 알림을 받으면 현재 상태를 다시 읽어 화면을 갱신한다. AuthSession은 상태 변경마다 새 객체를 만들고, 변경이 없으면 같은 객체를 반환한다.

Context는 이 객체와 상태를 하위 화면에 전달한다. 서버 도서 목록까지 Context에 복사하지는 않는다. 서버 데이터는 TanStack Query가 담당한다. 인증 객체 생성은 `useState(() => new AuthSession(...))`로 감싸 재렌더링마다 토큰·진행 중 요청이 초기화되지 않게 했다.

이 방식은 Context를 쓸 때 반드시 클래스를 만들어야 한다는 뜻이 아니다. HTTP 함수와 화면이 같은 인증 생명주기를 사용해야 해서 이번 작업에서 선택한 구조다.

## 핵심 3. API 타입 선언만으로 서버 응답을 믿을 수 없는 이유

백엔드가 아직 `{ accessToken }`만 반환한다면 새 프론트가 필요한 만료 시각은 없다. TypeScript에 응답 타입을 적어도 실제 JSON에 필드가 생기지는 않는다.

설명용으로 줄인 코드다. 실제 검사는 [parseToken](../../src/features/auth/model/session.ts)에 있다.

```ts
function parseToken(value: unknown): Token {
  if (!isRecord(value) || typeof value.accessToken !== 'string') {
    throw new ResponseFormatError();
  }
  // 실제 구현은 만료 시각의 타입·날짜·미래 시각 여부도 검사한다.
}
```

`unknown`은 어떤 값이 들어올지 아직 모른다는 뜻이다. 바로 `value.accessToken`을 읽을 수 없다. `isRecord`로 객체인지 확인한 뒤 필드가 문자열인지 검사하면 TypeScript도 그 범위에서 문자열로 취급한다. 이를 타입을 좁힌다고 한다.

여기서는 형식이 다른 응답을 로그인 성공으로 처리하지 않기 위해 검사한다. 반대로 서버는 브라우저가 보낸 토큰의 서명·만료·폐기를 검증해야 한다. 프론트의 타입 검사와 서버의 인증 검증은 서로 대신할 수 없다.

## 선택 보충 4. Promise를 공유해 중복 갱신 막기

서재 조회와 도서 조회가 동시에 401을 받더라도 재발급은 한 번만 보내고 싶다. 이를 위해 진행 중인 Promise를 보관한다.

아래는 실제 구현을 단순화한 설명용 코드다.

```ts
private refreshing: Promise<void> | null = null;

private refresh(): Promise<void> {
  if (this.refreshing) return this.refreshing;
  this.refreshing = 재발급요청();
  return this.refreshing;
}
```

`Promise<void>`는 비동기 작업의 완료를 기다릴 수 있지만 완료 값 자체는 사용하지 않는다는 뜻이다. 새 토큰은 AuthSession 내부에 저장한다. `| null`은 진행 중인 작업이 없을 수도 있다는 뜻이다.

두 번째 요청이 들어오면 새 요청 대신 같은 Promise를 반환한다. 두 호출자가 같은 재발급 완료를 기다리는 셈이다. 실제 코드에서는 성공·실패 양쪽에서 진행 중 기록을 지우고, 이전 요청의 정리 작업이 새로운 요청 기록을 지우지 않도록 같은 Promise인지도 확인한다. [session.test.ts](../../src/features/auth/model/session.test.ts)는 동시 401에서 재발급 호출이 한 번인지 검사한다.

이 Promise는 탭 메모리 안에 있다. 다른 브라우저 탭까지 조정하려면 별도 수단이 필요하다. 이번 구현의 Web Locks는 같은 출처의 탭이 인증 요청을 차례대로 보내게 하고, BroadcastChannel은 로그인·로그아웃 사실을 다른 탭에 알린다. 쿠키는 공유하지만 각 탭의 JavaScript 메모리는 분리되기 때문이다.

## 선택 보충 5. 로그아웃 뒤 늦게 온 응답 거절하기

재발급을 기다리다가 로그아웃했는데, 조금 뒤 재발급 응답이 도착할 수 있다. 도착한 응답을 무조건 저장하면 로그아웃이 취소된 것처럼 보인다.

AuthSession은 로그인 상태 전환마다 숫자 `epoch`를 올린다. 아래는 설명용 코드다.

```ts
const startedAt = this.epoch;
const value = await 재발급요청();
if (startedAt !== this.epoch) throw new SessionChangedError();
```

`await` 앞에서 현재 숫자를 보관하고, 응답 후에도 같은지 확인한다. 중간에 로그아웃했다면 숫자가 달라져 응답을 사용하지 않는다. AbortController로 요청을 취소하더라도 이미 완료한 응답이나 취소를 지원하지 않는 경로가 있을 수 있어 결과 사용 시점에도 검사한다.

실제 [protectedRequest](../../src/features/auth/model/session.ts)도 같은 검사를 한다. 따라서 이전 로그인으로 요청한 도서 목록이 새 로그인 상태의 캐시에 들어가는 일을 막는다. 호출하는 Query 함수도 이 메서드를 사용하고, 조회 취소 signal을 전달해야 한다.

## 테스트를 읽는 순서와 복습

[인증 모델 테스트](../../src/features/auth/model/session.test.ts)는 서버 대신 요청 함수를 주입한다. Promise 완료를 일부러 늦춰 동시 요청과 로그아웃 순서를 확인하므로 실제 백엔드가 필요 없다. [화면 테스트](../../src/features/auth/ui/auth.test.tsx)는 보호 화면과 입력·중복 제출을 검사한다. [브라우저 테스트](../../e2e/auth.spec.ts)는 별도의 로컬 모의 API로 실제 탭·쿠키 동작을 검사한다. 어느 쪽도 현재 Spring 백엔드의 계약 충족을 증명하지는 않는다.

다음 내용을 자기 말로 설명해 보면 핵심을 확인할 수 있다. 새로고침 직후 왜 비로그인이라고 단정할 수 없는가? 같은 Promise를 돌려주면 왜 재발급 횟수가 줄어드는가? 로그아웃 후 도착한 응답은 왜 사용하면 안 되는가?
