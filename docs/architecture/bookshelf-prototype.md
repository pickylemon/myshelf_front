# 책장 프로토타입 구조

> 현재 구현은 고정 프레임·내부 선반 수평 이동이다. 가상 도서를 사용하며 실제 API·인증은 후속 범위다. 과거 비교 실험은 Git 이력과 FE-1 기록에 보존한다.

## 책임과 흐름

```text
AppRoutes → ShelfPage → BookshelfExperience
  ├─ createDemoBooks → DisplayBook[]
  ├─ buildShelfPage → BookSlot[]
  ├─ ShelfCanvas → SceneMotion / SlidingShelf → SlidingPanel → BookMesh
  ├─ BookInformation
  └─ 일반 도서 목록
```

[book.ts](../../src/features/bookshelf/model/book.ts)는 화면 도서·선택 모델, [layout.ts](../../src/features/bookshelf/model/layout.ts)는 구역·단·좌표 계산을 담당한다. 기존 face 필드는 현재 4개 구역의 배치 인덱스로 사용하며 실제 회전 면을 뜻하지 않는다. 3단·단당 8권·구역 4개로 한 묶음에 최대 96권을 표현한다. 그 이상은 묶음으로 나누며 실제 등록 제한이 아니다.

## 이동과 선택

[transition.ts](../../src/features/bookshelf/model/transition.ts)는 이동 경과 시간과 위치를 계산한다. 외곽 프레임은 고정하고 나가는 선반과 들어오는 선반을 같은 간격으로 수평 이동한다. clipping plane으로 프레임 밖을 가린다. 관성·자동 회전 정렬·앞뒤 레일 이동·비교 선택 UI는 없다.

`turn`은 목표 구역, `displayedTurn`은 전환 완료된 구역이다. 목록·구역 번호·선택 대상은 displayedTurn을 따른다. 현재 좌표는 position ref, 진행 중인 이동은 step ref가 소유한다. `SceneMotion`은 프레임마다 갱신하고 완료 시 onSettled로 React 상태를 갱신한다. 전환 중 중복 입력·책 선택·미리보기를 막는다.

좌우 버튼·키보드·충분한 수평 밀기 후 놓기로 구역을 전환한다. 작은 흔들림과 세로 제스처는 넘김으로 해석하지 않는다. viewport가 pointer capture를 소유하며 취소 시 제스처만 정리한다. 드래그가 책 클릭으로 이어지지 않게 한다. Raycaster는 viewport의 실제 bounding rectangle을 사용한다.

도서 선택은 ID로 공유하고 책 객체는 현재 데이터에서 구한다. BookMesh의 책 꺼내기·표지 회전과 일반 DOM 정보 패널은 유지한다. 닫기·Esc 시 선택 출발점으로 포커스를 돌린다. Canvas는 접근성 트리에서 제외하고 동일 도서의 DOM 목록과 구역 버튼을 제공한다.

## 렌더링·자원·실패 처리

- Three.js·React Three Fiber, 지연 로딩, demand 렌더링, DPR 1~1.5를 유지한다. 외부 모델·이미지·폰트는 없다.
- 새 이동의 첫 delta는 유휴 시간이 포함될 수 있어 제외한다. 경과 시간으로 단방향 이동하고 목표에 도착하면 프레임 요청을 중단한다.
- reduced-motion이면 이동 연출을 생략한다. WebGL 초기화 실패·context loss는 상위에 알리고 즉시 전환 완료를 처리해 목록 조작을 유지한다.
- 선반의 구역이 바뀌거나 컴포넌트가 해제될 때 직접 만든 책등·표지 텍스처를 dispose한다.
- 정교한 GPU 성능·메모리 측정과 브라우저 조작 검증은 구분한다. 큰 3D 청크의 빌드 경고는 남아 있다.

검증·제약·과거 비교는 [FE-1 기록](../planning/feature-fe-1-bookshelf.md), 핵심 개념은 [학습 문서](../learning/typescript/state-modeling.md)를 따른다.
