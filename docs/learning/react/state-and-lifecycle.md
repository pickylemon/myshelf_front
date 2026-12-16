# 반드시 이해할 React — 상태·렌더링·수명

전체 학습의 React 30%에 해당하는 공통 원리다. CSS·애니메이션 기법을 제외하고 FE-0의 Provider, FE-1 선택 상태, FE-2 인증·제출 처리에 반복되는 개념만 읽는다. TypeScript 설명은 [타입 기초](../typescript/foundation.md)·[상태 모델링](../typescript/state-modeling.md)·[인증](../authentication/client-authentication.md)에 둔다.

## 1. 렌더링과 상태 갱신은 별개다

컴포넌트 함수는 현재 props·상태로 화면 구성을 계산한다. 사용자가 이벤트를 일으키면 setter로 상태 변경을 요청하고 React가 다음 화면을 계산한다. Java 객체의 필드를 바꿨다고 브라우저 화면이 저절로 갱신되는 모델이 아니다.

[BookshelfExperience](../../../src/features/bookshelf/ui/BookshelfExperience.tsx)의 실제 선택 코드 일부다.

```tsx
setInteraction({ kind: 'selected', bookId: id });
```

선택한 ID만 저장하고 currentBook은 books에서 계산한다. 원본 도서와 선택 도서를 각각 state에 복사하면 한쪽만 갱신될 수 있다. 같은 원본에서 계산 가능한 값은 파생 값으로 두는 것이 유지보수에 유리하다.

이전 값이 필요하면 `setInteraction(previous => ...)`처럼 React가 전달하는 상태로 계산한다. 함수가 만들어진 시점에 잡힌 interaction만 읽으면, 나중 이벤트에서 최신 상태와 어긋날 수 있기 때문이다. 이를 함수형 상태 갱신이라고 한다. 설명용으로 [상태 모델링](../typescript/state-modeling.md#react-연결-최신-상태와-파생-값)에 조건을 펼쳐 두었다.

setter는 현재 함수의 지역 변수를 즉시 새 값으로 바꾸는 대입문이 아니다. 같은 객체의 필드를 수정한 뒤 그대로 넘기는 대신 새로운 상태 객체를 만든다. 변경 기준과 알림을 예측하기 쉬워진다.

## 2. state는 화면, ref는 렌더링에 직접 쓰지 않는 값

[CredentialsForm](../../../src/features/auth/ui/CredentialsForm.tsx)의 실제 선언이다.

```tsx
const [busy, setBusy] = useState(false);
const submitting = useRef(false);
```

busy는 버튼 비활성화·처리 중 표시에 쓰인다. 바뀌면 화면을 갱신해야 하므로 state다. submitting.current는 같은 처리 안에서 중복 제출을 즉시 막는 값이다. ref를 바꿔도 렌더링을 요청하지 않는다. 그래서 busy setter만으로 같은 이벤트 구간의 중복 제출 제어를 대신하지 않았다.

두 값은 Spring singleton의 공유 필드가 아니다. 해당 컴포넌트 인스턴스에 보관되고, 컴포넌트가 해제됐다가 새로 생기면 다시 초기화된다. ref도 Java의 동시성 락이 아니다. 여러 브라우저 탭의 요청을 막는 용도로 사용할 수 없다.

DOM 요소도 ref에 보관할 수 있다. [AppShell](../../../src/app/layout/AppShell.tsx)의 mainRef는 화면 이동 후 focus를 옮기는 데 사용한다. 어떤 타입을 보관할지 지정하는 문법은 [TypeScript 기초](../typescript/foundation.md#3-제네릭은-이번-호출이-다룰-타입을-전달한다)를 참고한다.

## 3. Provider는 같은 객체를 유지하고 값을 전달한다

[AppProviders](../../../src/app/AppProviders.tsx)의 실제 코드다.

```tsx
const [queryClient] = useState(() => new QueryClient());
```

함수 본문에서 매번 new를 호출하면 재렌더링 때 캐시 객체가 교체될 수 있다. 초기화 함수를 넘겨 같은 마운트에서 객체를 유지한다. AuthProvider의 AuthSession도 같은 이유로 유지한다.

Spring Bean의 객체 수명을 생각하면 목적을 이해하기 쉽지만 수명 범위는 다르다. 서버 프로세스 전역 singleton이 아니라 해당 React 앱 트리의 Provider 인스턴스 범위다. [AppProviders.test.tsx](../../../src/app/AppProviders.test.tsx)는 재렌더링 때 유지되고 다른 앱 인스턴스와는 캐시를 공유하지 않는지 검사한다.

Context는 하위 컴포넌트가 그 값을 받을 통로다. 자동 Bean 검색·서버 저장·토큰 영속성을 제공하지 않는다. state 소유권과 값 전달은 다른 문제다.

## 4. effect는 외부 시스템과 연결하고 cleanup으로 해제한다

[AuthProvider](../../../src/features/auth/ui/AuthProvider.tsx)의 실제 코드다.

```tsx
useEffect(() => {
  const disconnect = session.connect();
  void session.restore();
  return disconnect;
}, [session]);
```

effect에서 탭 통신 채널을 연결하고 인증 복원을 시작한다. 반환한 disconnect는 effect를 정리할 때 호출된다. `[session]`은 effect가 참조하는 session이 바뀌면 이전 연결을 정리한 뒤 새로 연결한다는 의존성 선언이다. 단순히 Spring의 @PostConstruct/@PreDestroy와 일대일 대응하지 않는다. 재연결과 개발 모드의 추가 검사도 고려해야 한다.

`void session.restore()`는 Promise 결과를 이 위치에서 사용하지 않는다는 표현이다. 오류를 자동으로 잡는 연산자는 아니다. 이 코드에서는 restore 내부에서 실패를 인증 상태에 반영하고 처리한다. reject할 수 있는 다른 Promise에 같은 표현을 붙인다고 오류 처리가 끝나지는 않는다.

StrictMode는 개발 중 초기화나 effect 연결·정리를 추가로 검사할 수 있다. 생성자·렌더 본문에 네트워크 변경 작업을 넣지 않고, effect의 재실행과 cleanup이 안전한지 확인한다. FE-1의 Escape 이벤트 구독도 effect가 `addEventListener`/`removeEventListener`를 짝지어 처리하는 사례다.

## 5. 외부 상태 구독과 Router가 화면을 조합한다

AuthSession은 React 밖에서도 요청 생명주기를 관리하므로 AuthProvider가 `useSyncExternalStore(session.subscribe, session.getSnapshot)`로 읽는다. 상태가 안 바뀌면 getSnapshot은 같은 객체를 반환하고, 바뀌면 새 객체를 반환해 알린다. 구독을 끊는 함수도 제공해야 한다.

[AppRoutes](../../../src/app/AppRoutes.tsx)는 URL에 맞는 화면을, [AppShell](../../../src/app/layout/AppShell.tsx)의 Outlet은 그 화면이 들어갈 자리를 정한다. 공통 헤더를 화면마다 복사하지 않는다. [RequireAuth](../../../src/features/auth/ui/RequireAuth.tsx)는 확인 중·실패·비로그인·로그인에 따라 보호 화면 표시 여부를 고른다. 메뉴 숨김은 탐색 UI일 뿐, 서버의 인증·소유권 검증을 대신하지 않는다.

## 유지보수와 복습

상태를 추가할 때 소유자·수명·파생 가능성을 먼저 정한다. ref는 화면 갱신을 일으키지 않는다는 점, effect 의존성을 빼서 경고만 없애면 오래된 값을 참조할 수 있다는 점, 외부 구독은 정리해야 한다는 점을 확인한다. 서버 데이터를 Context에 중복 보관하지 않는다.

복습: 버튼 표시에는 왜 state를 쓰고 제출 가드에는 ref도 쓰는가? Context 제공과 상태 저장은 어떻게 다른가? effect가 여러 번 실행되어도 연결·해제가 안전하려면 무엇이 필요한가?
