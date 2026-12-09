# 선택 보충 — 책장 렌더링과 자원 정리

FE-1 학습 문서의 고유한 렌더링 설명을 보존한 자료다. TypeScript 70%·React 30%의 기본 학습 범위에는 포함하지 않는다. Three.js·애니메이션을 수정할 때만 읽는다. 전체 상태 타입과 공통 React 개념은 [상태 모델링](../typescript/state-modeling.md), [React 핵심](../react/state-and-lifecycle.md)에 있다.

## 이동 목표와 표시 중인 구역

다음 구역 버튼을 누르면 turn이 바뀐다. 선반이 이동하는 동안 이전 구역이 여전히 보이므로 목록을 먼저 바꾸면 화면의 책과 선택 가능한 책이 달라진다. 목표 turn과 완료된 displayedTurn을 나누고, 목록·구역 표시는 displayedTurn을 따른다.

```text
버튼 입력 → moving = true → 선반 이동 → onSettled → displayedTurn 갱신
```

설명용 흐름이다. 현재 좌표·경과 시간은 ref에 두고, `useFrame()`이 `applyShelfStep()`을 호출해 좌표를 갱신한다. 완료 시점에만 React에 알린다. 목록·패널을 매 프레임 다시 계산하지 않기 위한 경계다.

현재 Canvas는 `frameloop="demand"`로 동작하고, 움직임이 남아 있을 때만 invalidate로 다음 프레임을 요청한다. 새 이동의 첫 delta에는 유휴 시간이 포함될 수 있어 제외한다. 과거 전체 책장 회전·관성·비교 UI는 채택하지 않았으며 Git 이력으로 확인한다.

코드: [BookshelfExperience](../../../src/features/bookshelf/ui/BookshelfExperience.tsx)의 turn/displayedTurn/onSettled, [transition.ts](../../../src/features/bookshelf/model/transition.ts)의 ShelfPosition/ShelfStep/applyShelfStep, [ShelfCanvas](../../../src/features/bookshelf/scene/ShelfCanvas.tsx)의 SceneMotion/SlidingPanel.

## GPU 자원과 cleanup

텍스처는 표면에 붙이는 이미지이고 재질은 색·빛 반응 등을 정하는 설정이다. 책등 이미지는 동일 도서 객체에 대해 useMemo로 재사용하고, 큰 표지는 선택한 책에만 만든다. useMemo는 계산 결과 재사용 도구이며 영속 저장소가 아니다.

BookMesh의 effect를 풀어 쓴 설명용 코드다.

```tsx
useEffect(() => {
  return () => spine.dispose();
}, [spine]);
```

spine이 바뀌거나 컴포넌트가 해제될 때 이전 GPU 자원을 정리한다. JavaScript 객체를 참조하지 않게 되는 것과 GPU 자원 반환은 별개다. 선택 표지가 흰색으로 남았던 문제에서는 단색/이미지 재질 교체 시 이전 구성이 남지 않도록 Material의 key를 바꿨다.

코드: [bookTextures](../../../src/features/bookshelf/scene/bookTextures.ts)의 createBookTexture, [BookMesh](../../../src/features/bookshelf/scene/BookMesh.tsx)의 spine/cover/effect/key.

## 로딩·오류·접근성의 경계

lazy와 dynamic import는 필요할 때 3D 코드를 불러오고, Suspense는 로딩 중 표시를 담당한다. 오류 경계는 렌더링 오류에 일반 목록을 유지하도록 한다. WebGL context lost는 별도의 브라우저 이벤트라 직접 구독해 대체 화면으로 전환한다.

사용자의 ‘움직임 줄이기’ 설정은 [useReducedMotion](../../../src/features/bookshelf/ui/useReducedMotion.ts)이 useSyncExternalStore로 구독한다. 일반 DOM 목록도 같은 선택 상태를 사용하며, 선택 시 패널로 포커스를 옮기고 닫으면 출발점으로 돌려준다. 접근성의 목적은 공통 UI의 일부지만 세부 3D 조작은 이번 핵심 학습에서 제외한다.

코드: [CanvasBoundary](../../../src/features/bookshelf/ui/CanvasBoundary.tsx), ShelfCanvas의 CanvasLifecycle, BookshelfExperience의 returnFocusRef/closeBook, [BookInformation](../../../src/features/bookshelf/ui/BookInformation.tsx)의 closeRef/panelRef.

검증·GPU 측정의 환경과 한계는 [FE-1 기록](../../planning/feature-fe-1-bookshelf.md)을 따른다. 여기의 설명은 성능을 새로 측정했거나 시각 품질을 재확인했다는 뜻이 아니다.
