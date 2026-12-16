# 클라이언트 인증 — 타입 경계와 비동기 요청

FE-2의 로그인·복원·갱신·로그아웃을 사례로, TypeScript 타입 설계와 비동기 제어를 먼저 읽는다. 마지막에 React 구독이 화면으로 연결되는 과정을 확인한다. 실제 Refresh API와 서버 세션 폐기는 아직 미완성이며 프론트는 승인한 예정 계약으로 구현·모의 검증했다. 이 문서가 서버 구현 완료를 뜻하지 않는다.

2026-12-15 기준으로 만료 시각은 다시 필수다. 12/11의 임시 선택 필드 처리는 종료했다. 재발급·서버 로그아웃의 사용 여부는 응답 필드와 분리해 명시적 설정으로 전달한다.

## 전체 흐름과 상태의 소유자

```text
CredentialsForm.submit
  → useAuth로 받은 session.login({ email, password })
  → AuthSession → shared/api의 request → API 응답 unknown
  → parseToken으로 검사 → 토큰은 AuthSession 메모리에 보관
  → update로 새 AuthState 생성 → subscribe에 등록된 함수 호출
  → AuthProvider의 useSyncExternalStore가 새 상태를 읽음
  → AppShell 메뉴·RequireAuth 화면 갱신, 로그인 후 내부 주소로 이동
```

앱 시작은 AuthProvider의 effect → `session.restore()` 경로다. 재발급 활성 시에만 `refresh()`를 호출하고 기본 비활성 설정에서는 비로그인으로 시작한다. 비밀번호는 폼에서 요청으로 전달하며 Context에 저장하지 않는다. 토큰은 AuthSession, 제출 중 표시·오류는 CredentialsForm, 복귀 주소는 Router가 담당한다. QueryClient는 사용자 전환 때 캐시를 비우지만 실제 도서 Query 연동은 아직 없다.

코드 기준: [CredentialsForm](../../../src/features/auth/ui/CredentialsForm.tsx), [AuthSession](../../../src/features/auth/model/session.ts), [HTTP request](../../../src/shared/api/http.ts), [AuthProvider](../../../src/features/auth/ui/AuthProvider.tsx). 예정 계약 전체는 [인증 구조](../../architecture/authentication.md)에 한 번만 관리한다.

## 1. 문자열 유니온으로 인증 결과를 구분한다

실제 선언이다.

```ts
export type AuthStatus = 'checking' | 'anonymous' | 'authenticated' | 'unavailable';
export interface AuthState {
  status: AuthStatus;
  logoutPending: boolean;
}
```

`AuthStatus`는 네 문자열 중 하나만 허용한다. Java의 enum처럼 허용 값을 제한하지만 런타임 enum 객체를 생성하지는 않는다. `AuthState`는 이 상태와 로그아웃 미확인 여부를 가진 객체의 형태다. interface는 객체 구조를, type은 유니온 같은 타입 표현도 이름 붙일 수 있다. 이 코드에서는 두 역할에 맞춰 사용했다.

checking은 아직 모르는 상태, anonymous는 인증이 없는 상태다. unavailable은 연결 실패·5xx·응답 형식 오류 등으로 확인하지 못한 상태이므로 로그아웃과 구분한다. 단, 이 두 필드를 선언했다고 모든 업무 조합이 자동으로 유효해지는 것은 아니다. 로그아웃 전환은 update/invalidate 경로에서 관리한다. 선택 상태처럼 각 경우의 필드가 달라질 필요가 생기면 [판별 유니온](../typescript/state-modeling.md#1-유니온으로-가능한-상태를-묶는다)을 검토한다.

화면 표시는 상태의 의미와 별개로 맥락에 맞춰 결정한다. 예를 들어 unavailable일 때 공개 화면의 주 메뉴는 ‘로그인’ 진입 링크를 제공하지만 상태를 anonymous로 덮어쓰지 않는다. 같은 상태로 보호 화면에 접근하면 본문에서 확인 실패·재시도를 안내한다. 상태 구분을 유지하면서 공개 화면에 불필요한 오류를 노출하지 않는 사례다.

## 2. unknown을 검사해서 타입을 좁히기

Java에서 외부 JSON을 역직렬화하고 검증하듯, 이 코드도 네트워크 경계를 곧바로 내부 Token으로 취급하지 않는다. 실제 request의 반환 타입은 `Promise<unknown>`이다.

실제 [isRecord](../../../src/shared/api/http.ts)의 구현이다.

```ts
export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
```

`unknown`은 아직 어떤 값인지 모른다는 뜻이다. 임의 필드나 메서드를 바로 사용할 수 없다. `value is ...`는 함수가 true를 반환하는 분기에서 TypeScript에 어떤 타입으로 좁힐지 알려 주는 타입 서술부다. 실제 안전성은 함수 본문의 검사에 달려 있다. 반환 타입에 쓰는 것만으로 검증기가 생기지 않는다.

`Record<string, unknown>`으로 좁혀도 각 필드 값은 여전히 unknown이다. 그래서 parseToken이 이어서 검사한다. 다음은 그 함수의 실제 핵심 부분이다.

```ts
if (!isRecord(value) || typeof value.accessToken !== 'string' || !value.accessToken) {
  throw new ResponseFormatError();
}
if (typeof value.accessTokenExpiresAt !== 'string') throw new ResponseFormatError();
const expiresAt = Date.parse(value.accessTokenExpiresAt);
if (!Number.isFinite(expiresAt) || expiresAt <= Date.now()) throw new ResponseFormatError();
return { accessToken: value.accessToken, accessTokenExpiresAt: expiresAt };
```

문자열 필드가 있는지 확인한 뒤 날짜를 숫자로 바꿔 검사한다. 외부의 ISO 문자열과 내부의 만료 시각 숫자는 표현이 다르다. 이 변환 경계가 있어 프론트에 “로그인 후 30분”을 다시 계산하는 상수를 둘 필요가 없다.

내부 Token의 `accessTokenExpiresAt: number`는 필수 필드다. 외부 응답이 이 계약을 지키는지는 앞의 런타임 검사가 확인한다. TypeScript 타입 선언만으로 서버 JSON이 검증되지는 않는다.

서버가 만료 시각을 준다는 사실과 재발급 API가 준비됐다는 사실은 별개다. [AuthCapabilities](../../../src/features/auth/model/session.ts)는 다음처럼 사용 가능한 기능을 분리한다.

```ts
export interface AuthCapabilities {
  readonly refresh: boolean;
  readonly serverLogout: boolean;
}
```

`readonly`는 TypeScript 코드에서 프로퍼티에 재대입하지 못하게 한다. Java의 final 필드와 비슷한 의도지만 런타임 객체를 동결하지는 않는다. [capabilities.ts](../../../src/features/auth/model/capabilities.ts)는 환경 변수 문자열을 `=== 'true'`로 비교해 boolean으로 바꾼다. `Boolean('false')`는 true이므로 사용하지 않는다. Java/Spring의 설정 객체를 생성자에 주입하는 것처럼 AuthProvider가 이 값을 AuthSession에 전달한다. Vite에서는 빌드 시 반영되므로 변경 후 개발 서버 재시작·재빌드가 필요하다.

Java의 타입 캐스팅도 입력 검증이 아니듯 `value as Token`은 검증이 아니다. 특히 TypeScript의 단언은 런타임 형식 검사도 추가하지 않는다. `any`로 바꿔 오류를 없애지 않고 unknown에서 필요한 사실을 확인한다.

## 3. 함수 타입과 생성자 주입으로 테스트 경계를 만든다

실제 AuthSession의 타입 별칭과 생성자 일부다.

```ts
type Send = typeof request;
type Lock = <T>(operation: () => Promise<T>) => Promise<T>;

constructor(
  private readonly clearUserData: () => void,
  private readonly send: Send = request,
  private readonly lock: Lock = browserLock,
) {}
```

`typeof request`는 타입 위치에서 request 함수의 매개변수·반환 형태를 가져온다. 타입을 따로 복사해 실제 함수와 어긋나는 일을 줄인다. 런타임의 `typeof value === 'string'` 검사와는 쓰이는 위치가 다르다.

`Lock`의 `<T>`는 작업 결과 타입을 보존한다. 문자열을 반환하는 작업이면 잠금 함수도 문자열 Promise를 반환하고, 완료만 알리는 작업이면 void를 유지한다. 모든 결과를 unknown이나 any로 뭉개지 않기 위한 제네릭이다.

생성자의 `private readonly send`는 매개변수를 받고 같은 이름의 필드도 선언하는 TypeScript 축약이다. Java의 생성자에서 `this.send = send`를 하는 용도와 비교할 수 있다. readonly는 필드 재대입을 제한하고, private은 TypeScript의 접근 검사를 제공한다. JavaScript의 `#field`처럼 런타임 접근을 차단하는 선언은 아니다.

Spring 생성자 DI처럼 의존 동작을 외부에서 전달하지만 컨테이너가 자동 검색하지는 않는다. 앱은 기본 request/browserLock을 쓰고, [session.test.ts](../../../src/features/auth/model/session.test.ts)는 가짜 요청 함수와 잠금 함수를 전달한다. 그래서 단위 테스트에는 실제 백엔드도 모의 HTTP 서버도 필요 없다.

## 4. 유틸리티 타입으로 호출자의 책임을 제한한다

protectedRequest의 실제 매개변수 타입이다. 반환 타입과 본문은 생략했다.

```ts
protectedRequest = async (
  path: string,
  options: Omit<RequestOptions, 'accessToken'> = {},
) => { /* 본문 생략 */ };
```

`Omit<T, K>`는 T에서 K 필드를 제외한 타입을 만든다. 보호 요청의 호출자는 method·body·signal은 주되 Access Token은 auth가 관리하도록 표현한다. 매번 복사한 요청 DTO를 유지할 필요가 없다.

RequestOptions의 `signal?: AbortSignal`에서 `?`는 필드를 생략할 수 있다는 뜻이다. 현재 strict 설정의 `exactOptionalPropertyTypes`에서는 필드 생략과 명시적인 undefined 대입을 구분한다. request가 signal이 있을 때만 객체에 추가하는 조건부 전개를 사용하는 맥락이다.

이 타입이 런타임에서 accessToken 속성을 삭제하거나 악성 객체를 차단하는 것은 아니다. 실제 protectedRequest도 auth가 가진 토큰을 명시적으로 전달한다. 타입으로 호출 의도를 제한하고 실행 코드로 경계를 유지한다.

## 5. Promise를 공유하고 await 사이의 상태 변경을 검사한다

다음은 refresh 동작을 줄인 설명용 코드다. 실제 코드에는 잠금·검사·실패 처리·완료 후 기록 정리가 있다.

```ts
private refreshing: Promise<void> | null = null;
private refresh(): Promise<void> {
  if (this.refreshing) return this.refreshing;
  this.refreshing = 재발급요청();
  return this.refreshing;
}
```

`Promise<void>`는 완료를 기다리지만 반환값 자체는 사용하지 않는 비동기 작업이다. 두 번째 호출은 새 요청을 만들지 않고 같은 완료를 기다린다. Java의 CompletableFuture를 여러 호출자가 공유하는 목적과 비교할 수 있다. 다만 JavaScript의 await는 기다리는 동안 이 함수의 실행을 양보하며 Java의 blocking get처럼 현재 스레드를 점유해 기다리지 않는다. 비동기 작업 사이에는 다른 이벤트가 실행될 수 있다.

예를 들어 응답을 기다리던 중 로그아웃할 수 있다. AuthSession은 로그인 전환 때 epoch 숫자를 올리고 응답 후 같은 값인지 검사한다. 아래는 설명용으로 줄인 흐름이다.

```ts
const startedAt = this.epoch;
const value = await 재발급요청();
if (startedAt !== this.epoch) throw new SessionChangedError();
```

이 숫자는 버전 검사에 비유할 수 있지만 DB 트랜잭션 잠금이나 JPA의 @Version이 아니다. 브라우저의 오래된 결과를 사용하지 않기 위한 검사다. 별도 탭의 순서 조정은 Web Locks, 상태 전달은 BroadcastChannel, 서버의 원자적 교체는 백엔드 책임이다. 메모리 Promise 하나로 이 모든 범위를 동기화하지 않는다.

## 6. React가 인증 변경을 화면에 연결하는 방법

AuthProvider는 다음 실제 코드로 인증 객체를 유지하고 상태를 구독한다.

```tsx
const [session] = useState(() => new AuthSession(() => {
  void queryClient.cancelQueries();
  queryClient.clear();
}, undefined, undefined, authCapabilities));
const state = useSyncExternalStore(session.subscribe, session.getSnapshot);
```

useState는 새로 렌더링할 때마다 토큰·진행 중 요청이 초기화되지 않게 객체를 유지한다. 전달한 콜백은 사용자 전환 시 진행 중 Query를 취소하고 캐시를 비운다. 두 undefined 인자는 기본 요청 함수·브라우저 잠금 함수를 사용한다는 뜻이다. subscribe는 변경 알림 등록, getSnapshot은 현재 상태 읽기다. Context는 이를 하위 화면에 전달한다. AuthSession의 private 필드를 바꾸는 것만으로 화면이 자동으로 바뀌지는 않는다. update가 새 상태를 만들고 구독자에게 알려야 한다.

구독과 객체 수명의 React 원리는 [React 핵심](../react/state-and-lifecycle.md)에 모았다. Context에 서버 도서 목록까지 복사하지 않는 판단은 [상태 소유권 ADR](../../decisions/002-state-ownership.md)을 참고한다.

## 유지보수에서 꼭 확인할 것

연결 실패와 인증 무효를 구분한다. 현재 refresh의 401은 anonymous로 전환하고, 토큰이 없는 상태의 연결 실패·5xx는 unavailable로 둔다. 이미 로그인한 상태의 일시적 갱신 장애는 곧바로 사용자 캐시를 지우지 않는다. 이것은 서버 만료를 확인한 상황과 다르다.

GET은 인증 실패 후 최대 한 번 재조회하지만 쓰기 요청은 자동 재실행하지 않는다. await 이후 사용자 전환을 확인하고, 후속 Query 함수는 protectedRequest와 취소 signal을 사용해야 한다. 네트워크 오류로 응답만 유실된 경우 서버에서 Refresh 교체가 끝났을 수 있으므로 무조건 반복하지 않는다.

위 재발급 흐름은 해당 기능을 활성화했을 때 적용된다. 비활성 시 만료·보호 API 인증 실패에서 인증을 정리하고 자동 재발급·재실행을 하지 않는다. 서버 로그아웃 비활성 시에는 로컬만 정리하며 HttpOnly 쿠키와 서버 세션은 남는다. API 준비 상태를 응답 필드 존재 여부로 추론하지 않고 두 설정을 각각 검토한다. 응답 형식 오류와 연결 실패도 별도의 안내로 구분한다.

[모델 테스트](../../../src/features/auth/model/session.test.ts)는 동시 401·쓰기 재실행 금지·늦은 응답 차단을, [화면 테스트](../../../src/features/auth/ui/auth.test.tsx)는 입력과 메뉴·보호 경계를, [브라우저 테스트](../../../e2e/auth.spec.ts)는 로컬 모의 API로 탭·쿠키를 검사한다. 어느 테스트도 실제 Spring·DB·운영 쿠키의 계약 충족을 증명하지 않는다. 실행 결과는 [FE-2 기록](../../planning/feature-fe-2-authentication.md)에 둔다.

복습: unknown에서 Token으로 가려면 무엇을 확인해야 하는가? 생성자에 요청 함수를 주입하면 무엇을 대체할 수 있는가? 같은 Promise를 기다리는 것과 다른 브라우저 탭을 조정하는 것은 왜 다른가?
