# 001. 메모리 Access Token과 HttpOnly Refresh 쿠키로 인증 유지

> 상태: 기존 합의 채택. 프론트엔드 구현·모의 검증 완료, 실제 백엔드 Refresh·로그아웃 구현 및 운영 검증은 미완료.
> FE-2에서 합의한 판단을 사후 정리한 기록이다. 아래 대안 비교는 선택 이유를 설명하기 위한 것이며, 모든 대안의 구현 실험을 했다는 뜻은 아니다.

## Context

SPA는 새로고침 후에도 로그인을 복원하면서 보호 API에 Bearer Access Token을 전달해야 한다. 현재 백엔드는 Access Token만 발급한다. 영구 보관 위치와 복원 전략을 바꾸면 프론트·백엔드 계약, 쿠키·CSRF, 다중 탭과 로그아웃에 함께 영향을 준다.

## Decision

Access Token은 탭의 JavaScript 메모리에 보관하고, Refresh Token은 서버가 설정하는 HttpOnly 쿠키로 보관한다. 시작 시 재발급으로 복원하며 Refresh는 교체하되 최초 로그인부터 최대 7일인 만료일을 유지한다. 현재 로그인 기록만 로그아웃하고, 이미 발급한 Access Token은 만료까지 서버에서 유효할 수 있음을 허용한다. 현재 Access Token 30분은 유지하며 프론트에 수명을 중복 하드코딩하지 않는다.

## Alternatives

| 대안 | 선택하지 않은 이유·비용 |
|---|---|
| Access Token만 메모리 보관 | 새로고침할 때마다 재로그인이 필요해 복원 목표를 충족하지 못함 |
| Access/Refresh Token을 localStorage 등 JavaScript 접근 가능한 영구 저장소에 보관 | 구현은 단순하지만 스크립트가 읽을 수 있는 장기 자격 증명이 남음 |
| Access Token도 쿠키 인증으로 전환 | 가능하지만 현재 Bearer API 전반과 쿠키·CSRF 인증 경계를 재설계해야 함 |

## Trade-offs

메모리 Access Token은 새로고침 때 사라지므로 복원 요청과 확인 중 상태가 필요하다. 쿠키는 같은 브라우저 프로필의 탭이 공유하지만 메모리 토큰은 공유하지 않으므로, 탭 사이의 Refresh 교체와 로그아웃을 조정해야 한다. HttpOnly는 쿠키 원문을 JavaScript에서 읽지 못하게 하지만, XSS로 애플리케이션의 요청 동작을 악용하는 것까지 막지 못한다.

Refresh가 자동 전송되는 경로에는 CSRF 방어가 필요하며, 서버는 로그인 기록의 유효성·교체·폐기를 관리해야 한다. 전체 인증 시스템을 무상태라고 표현하지 않는다. 응답 유실과 정상 경쟁을 탈취 재사용과 구분하는 서버 정책은 별도 검토가 남아 있다.

## Consequences

토큰의 원문 보관·교체는 auth가 담당하고, 화면·일반 HTTP 함수에 흩어 두지 않는다. 연결 실패를 로그인 만료로 단정하지 않는다. 실제 계약·현재 코드·검증 한계는 [인증 구조](../architecture/authentication.md)와 [FE-2 기록](../planning/feature-fe-2-authentication.md)을 기준으로 확인한다. 이 ADR이 미구현 백엔드 기능의 완료를 뜻하지 않는다.
