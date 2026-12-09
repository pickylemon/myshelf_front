# 책장 프로토타입 구조

> FE-1 구현 기준. 가상 도서를 사용하는 탐색 화면이며 실제 Shelf 선택·인증·조회 API는 후속 범위다.

## 책임과 흐름

```text
AppRoutes → ShelfPage (lazy)
  → BookshelfExperience
    ├─ createDemoBooks → DisplayBook[]
    ├─ buildShelfPage → BookSlot[]
    ├─ BookInteraction → 미리보기 / 선택
    ├─ ShelfCanvas (lazy) → RotatingShelf → BookMesh
    ├─ BookInformation → 표지·정보 패널
    └─ 일반 도서 목록 → 같은 preview/select 동작
```

모델은 [book.ts](../../src/features/bookshelf/model/book.ts), 배치는 [layout.ts](../../src/features/bookshelf/model/layout.ts), 시각 속성은 [appearance.ts](../../src/features/bookshelf/model/appearance.ts)로 나뉜다. 실제 도서와 다른 가상 fixture는 [demoBooks.ts](../../src/features/bookshelf/model/demoBooks.ts)에 있다.

`DisplayBook`은 화면 모델이며 백엔드 요청·응답 타입으로 취급하지 않는다. 도서에 3D 좌표를 저장하지 않고 별도의 BookSlot을 계산한다. 실제 API 연동 시 응답 변환을 추가할 수 있다.

## 배치·상태

- 한 화면은 4면·3단·단당 최대 8권이다. 96권보다 많으면 묶음으로 분할하며 마지막 묶음도 버리지 않는다.
- 회전 횟수 turn은 정수 목표값이고, normalizeFace로 현재 면 0~3을 얻는다. 반대 방향·여러 바퀴도 처리한다.
- 드래그·프레임별 현재 위치와 정렬 경로는 `rotation` ref가 소유한다. [rotation.ts](../../src/features/bookshelf/model/rotation.ts)는 한 면을 1로 계산하며 Three.js에 의존하지 않는다. Canvas가 마지막에 라디안으로 변환한다.
- BookInteraction은 browsing 또는 selected다. 선택 중에는 회전·묶음·표본 변경을 제한하고 Esc·닫기로 복귀한다.
- 선택한 도서 객체는 현재 books에서 구한다. 별도 객체 복사본을 상태로 보관하지 않는다.
- 목록과 3D는 ID 기반 콜백을 공유한다. 정보 패널은 일반 React DOM이다.

## 입력·접근성

`BookshelfExperience`의 viewport가 pointer capture를 소유한다. 8px 미만의 흔들림은 회전으로 처리하지 않고, 임계값을 넘으면 가로·세로 방향을 고정한다. 세로 스크롤 도중 가로 회전으로 바뀌지 않게 한다. 드래그 후 발생하는 클릭은 억제한다.

드래그 중에는 보간 지연 없이 현재 위치를 갱신한다. 화면 폭의 35%(최소 120px)를 한 면으로 사용하고, 한 제스처의 직접 이동은 양쪽 두 면까지 제한한다. 놓을 때는 최근 100ms의 이동과 놓기 전 멈춘 시간을 포함해 속도를 구한다. 100ms 이상 멈췄다면 이전의 빠른 움직임을 관성으로 재사용하지 않는다.

놓는 순간 속도를 목표 방향에 맞춰 자르지 않고 이어받는다. 먼저 속도 비례 마찰로 감속하고, 느려지면 위치·속도를 유지한 채 임계 감쇠로 면에 정렬한다. 빠르게 밀수록 추가 회전 거리가 커지며 직접 드래그의 두 면 제한은 관성 이동의 상한이 아니다. 목표 면은 마찰의 예상 정지 위치로 구한다. 감속을 목표 면까지 정해진 시간 안에 도착시키는 방식은 사용하지 않는다.

정렬은 약한 복원력을 사용하므로 정확한 면에 맞추기 위한 작은 방향 보정·가속이 있을 수 있다. 관성 구간의 단조 감속과 정렬 단계의 속도 연속성을 구분한다. 버튼은 완만하게 출발하고, 연속 입력으로 목표가 바뀌어도 현재 속도를 유지한다. 다시 잡으면 현재 위치에서 손을 따라가고, pointer cancel·capture 해제 시 관성 없이 가까운 면으로 정렬한다. `turn`과 면 버튼·목록은 예상 목표 면을 나타내므로 실제 3D 정렬 완료보다 먼저 바뀔 수 있다. 마찰·정렬 강도·종료 허용 오차는 `rotation.ts`의 조작감 조정값이며 비즈니스 규칙이 아니다.

Raycaster 입력은 viewport의 실제 bounding rectangle을 기준으로 client 좌표를 보정한다. 페이지 여백·스크롤 때문에 다른 책이 선택되지 않도록 한다.

3D canvas는 접근성 트리에서 제외하고 동일 도서의 DOM 버튼·면 선택·회전 버튼을 제공한다. 키보드 화살표·Enter·Esc와 선택 출발점의 포커스 복귀를 지원한다. 정보 패널은 비모달 aside이며 포커스를 가두지 않는다.

## 렌더링·자원

- Three.js + React Three Fiber. 보조 3D 라이브러리·외부 자산·폰트 요청은 없다.
- 책장·책·조명은 3D, 텍스트·정보·컨트롤은 일반 UI다. 책등·표지는 CanvasTexture로 만든다.
- demand 렌더링·DPR 1~1.5·시간 기반 보간을 사용한다. 실제 객체 위치는 ref로 갱신하고 목표에 도달하면 프레임 요청을 멈춘다.
- 새 동작의 첫 프레임에서는 유휴 시간이 포함될 수 있는 delta를 제외한다. 마찰·정렬은 프레임 간격에 대한 식으로 직접 계산하고, 단계 경계를 지나는 프레임도 남은 시간을 이어 계산한다. 위치·속도가 모두 종료 오차보다 작으면 목표값을 정확히 대입하고 추가 렌더링을 멈춘다. reduced-motion이면 관성·정렬 연출을 생략한다.
- 책등 텍스처는 도서당 재사용, 큰 표지 텍스처는 선택한 도서에만 생성한다. 교체·해제 시 직접 만든 텍스처를 dispose한다.
- lazy route와 lazy Canvas로 홈 번들과 3D 번들을 분리한다. 현재 3D 청크가 크다는 빌드 경고는 숨기지 않고 FE-1 기록에 남긴다.
- reduced-motion은 matchMedia 구독으로 반영한다. WebGL 초기화 실패·context loss 시에도 목록·정보는 유지한다.

테스트·실측 환경·한계는 [FE-1 기록](../planning/feature-fe-1-bookshelf.md), 개념은 [학습 문서](../learning/fe-1-bookshelf.md)에 정리한다.
