# TypeScript 기초 — Java 개발자가 코드의 경계를 읽는 법

FE-0의 진입점·Provider와 FE-2의 입력 타입을 사례로 삼는다. Java 문법에 대응되는 이름을 외우기보다, 어떤 값이 올 수 있고 어디에서 확인해야 하는지를 읽는다. 핵심 1~4가 TypeScript 학습이고 마지막 연결에서 React로 넘어간다.

## 1. 타입은 검사 규칙이며 실행 중 검증기가 아니다

실제 [Credentials](../../../src/features/auth/model/session.ts)는 로그인 입력의 형태를 정한다.

```ts
export interface Credentials { email: string; password: string }
```

`interface`는 객체가 가져야 할 필드와 타입을 설명한다. `email: string`은 email에 문자열을 사용한다는 뜻이다. 이 선언으로 런타임 객체나 생성자가 만들어지지 않으며 이메일 형식도 검사하지 않는다. JavaScript로 변환되면 타입 선언은 제거된다.

Java의 DTO 클래스나 record는 실행 중에도 클래스가 존재한다. 그 경우에도 Bean Validation이 별도로 필요하듯, TypeScript 타입 선언도 외부 입력 검증을 대신하지 않는다. 브라우저 JSON은 [인증 학습의 unknown 검사](../authentication/client-authentication.md#2-unknown을-검사해서-타입을-좁히기)에서 다룬다.

### 객체는 클래스 이름보다 구조로 맞춘다

다음은 [CredentialsForm.submit](../../../src/features/auth/ui/CredentialsForm.tsx)의 실제 호출이다.

```ts
await session.login({ email, password });
```

`{ email, password }`는 이름이 같은 변수로 객체를 만드는 JavaScript 축약 문법이다. `new Credentials(...)`를 호출하지 않는다. 필요한 필드의 이름과 타입이 맞으면 이 함수의 인자로 사용할 수 있다. 이를 구조적 타입 호환이라고 한다. Java처럼 같은 인터페이스를 `implements`했다고 선언해야만 호환되는 방식과 다르다.

유지보수할 때는 “Credentials 타입이니 이미 이메일 검증을 마쳤다”거나 “인증된 사용자의 입력이다”라고 해석하지 않는다. 그 사실은 검증·인증 경로에서 보장해야 한다.

## 2. null 가능성을 드러내고 제어 흐름으로 좁힌다

[main.tsx](../../../src/main.tsx)의 실제 코드를 줄여 읽는다. 마지막 render 구성은 생략했다.

```tsx
const container = document.getElementById('root');
if (!container) {
  throw new Error('앱을 표시할 root 요소를 찾을 수 없습니다.');
}
createRoot(container);
```

`container`의 타입은 반환값에서 `HTMLElement | null`로 추론된다. `|`는 두 타입 중 하나라는 뜻이다. 없는 경우 예외로 끝내므로 마지막 줄에는 HTML 요소만 도달한다. TypeScript도 이 흐름을 보고 타입을 `HTMLElement`로 좁힌다.

Java에서 nullable 참조를 검사한 뒤 사용한다는 목적과 비슷하다. 차이는 TypeScript가 이 가능성을 유니온에 명시해 검사한다는 것이다. 이를 없애려고 `container!`로 “반드시 있다”고 단언하면 실행 중 검사가 추가되지 않는다. 실제 실패 조건을 숨기지 않는 쪽을 택했다.

[AppShell](../../../src/app/layout/AppShell.tsx)은 DOM 참조가 아직 연결되지 않았을 수 있어 다음처럼 사용한다.

```tsx
mainRef.current?.focus();
```

`?.`는 JavaScript의 선택적 접근이다. 값이 null/undefined이면 호출을 건너뛴다. 앱의 root가 없을 때는 시작을 중단하지만, 포커스를 옮길 요소가 아직 없을 때는 건너뛸 수 있어 처리 방식이 다르다. 모든 null을 조용히 무시한다는 규칙은 아니다.

## 3. 제네릭은 이번 호출이 다룰 타입을 전달한다

실제 AppShell의 선언이다.

```tsx
const mainRef = useRef<HTMLElement>(null);
const previousPath = useRef(pathname);
```

`<HTMLElement>`는 함수에 전달하는 타입 인자다. Java의 `List<String>`처럼 어떤 종류의 값을 다루는지 제한한다. 첫 번째는 초기값 null만으로 나중의 DOM 타입을 알 수 없어 명시한다. React의 타입 정의는 초기 null도 허용한다. 두 번째는 pathname이 문자열이라 보관할 타입을 추론할 수 있다.

타입 인자는 실행 중 객체를 생성하는 인자가 아니다. 실제 초기값은 괄호 안의 `null` 또는 `pathname`이다. 타입 추론이 충분한 곳은 반복 선언하지 않고, 외부와 만나는 함수의 입력·반환과 null로 시작하는 경계는 명시하는 기준으로 읽는다.

## 4. 구조 분해와 타입 전용 import 구분하기

[AppProviders](../../../src/app/AppProviders.tsx)의 실제 선언 일부다.

```tsx
import { useState, type PropsWithChildren } from 'react';
export function AppProviders({ children }: PropsWithChildren) {
  // 본문 생략
}
```

`{ children }`은 props 객체에서 children을 꺼내는 JavaScript 구조 분해다. `: PropsWithChildren`이 TypeScript의 타입 표시다. `useState`는 실행할 함수이지만 `PropsWithChildren`은 검사에만 쓰는 타입이라 import에서도 `type`을 붙인다.

`PropsWithChildren`은 React 요소·문자열 등 렌더링할 내용을 children으로 받는 타입이다. children을 필수로 만들지는 않는다. Java의 메서드 매개변수에 객체를 받고 getter로 꺼내는 목적과 비교할 수 있지만, 이 코드는 생성된 DTO 메서드를 호출하는 것이 아니다.

## React 연결과 유지보수 기준

타입이 맞는 props를 받았다고 해서 값이 화면에 영구 보관되지는 않는다. 함수 컴포넌트는 상태가 바뀌면 다시 실행될 수 있다. 그래서 QueryClient와 AuthSession의 수명은 React 훅으로 유지한다. 이 부분은 [React 상태·생명주기](../react/state-and-lifecycle.md)에서 이어 읽는다.

- 명확한 타입 경계는 유지하되 모든 지역 변수에 타입을 반복해서 적지 않는다.
- `as`나 `!`를 런타임 검사로 생각하지 않는다. 외부 입력은 실제 조건으로 검사한다.
- 구조적으로 맞는 객체라는 사실과 검증된 업무 데이터라는 사실을 구분한다.
- `tsc` 타입 검사와 Vite 변환·번들링은 다른 작업이다. 현재 `build`가 `typecheck`를 먼저 호출하는 이유다. 이번 문서 수정에서 빌드를 새로 실행했다는 뜻은 아니다.

### 필요할 때: 검사할 환경과 실행 환경

기존 FE-0 학습의 설정 설명을 이곳에서 찾아볼 수 있다. 브라우저에는 document/window가 있지만 일반 Node 코드에는 없어서 타입 검사 대상을 나눴다.

| 설정 | 검사 대상 |
|---|---|
| [tsconfig.app.json](../../../tsconfig.app.json) | React 앱·컴포넌트 테스트, 브라우저 DOM·Vite 타입 |
| [tsconfig.node.json](../../../tsconfig.node.json) | Vite·Vitest·Playwright 설정 파일의 Node 타입 |
| [tsconfig.e2e.json](../../../tsconfig.e2e.json) | Node에서 실행하는 테스트와 page.evaluate 안의 브라우저 코드 |

DOM 타입을 알려 줬다고 Node에 document가 생기는 것은 아니다. Java 컴파일 시 API 타입이 보이는지와 실제 실행 환경이 그 기능을 제공하는지를 나누어 생각하는 것처럼, 선언과 런타임 지원을 구분한다.

[package.json](../../../package.json)의 typecheck는 타입 일치, build는 타입 검사 후 번들 생성, test는 jsdom 기반 동작, test:e2e는 실제 Chromium 흐름을 검사한다. 어느 하나가 나머지를 대신하지 않는다. 실제 명령·실행 결과는 [README](../../../README.md)와 Feature 기록에서 확인한다.

복습: 타입 선언이 제거되면 무엇이 남는가? null 검사 뒤에는 왜 createRoot에 전달할 수 있는가? 제네릭 타입 인자와 함수의 초기값은 무엇이 다른가?
