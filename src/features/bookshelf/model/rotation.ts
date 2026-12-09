/** 회전 단위는 한 면(90도)이다. 렌더링할 때만 라디안으로 변환한다. */
export type ShelfRotation = {
  position: number;
  transition: {
    from: number;
    to: number;
    velocity: number;
    elapsed: number;
    duration: number;
    started: boolean;
  } | null;
};

export const DRAG_THRESHOLD = 8;
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(value, max));

export function getDragPosition(start: number, deltaX: number, width: number): number {
  const distancePerFace = Math.max(width * 0.35, 120);
  return start + clamp(-deltaX / distancePerFace, -2, 2);
}

/** 짧은 흔들림에는 관성을 적용하지 않고, 빠른 밀기는 최대 0.35면만 예측한다. */
export function getReleaseTurn(position: number, start: number, velocity: number): number {
  const projection = Math.abs(position - start) >= 0.08 ? clamp(velocity * 0.14, -0.35, 0.35) : 0;
  return clamp(Math.round(position + projection), Math.round(start) - 2, Math.round(start) + 2);
}

export function settleRotation(rotation: ShelfRotation, target: number, velocity = 0): void {
  const distance = target - rotation.position;
  const duration = clamp(0.32 + Math.abs(distance) * 0.12, 0.32, 0.56);
  // 목표 반대 방향의 속도와 과도한 관성은 제거해 정렬 중 역주행·반동을 막는다.
  const initialVelocity = Math.sign(distance) * clamp(velocity * Math.sign(distance), 0, 3 * Math.abs(distance) / duration);
  rotation.transition = { from: rotation.position, to: target, velocity: initialVelocity, elapsed: 0, duration, started: false };
}

/** 시작 속도를 이어받고 끝에서는 멈추는 cubic Hermite 보간. 반환값은 추가 프레임 필요 여부다. */
export function advanceRotation(rotation: ShelfRotation, delta: number, reducedMotion: boolean): boolean {
  const transition = rotation.transition;
  if (!transition) return false;
  // demand 렌더링의 첫 delta에는 유휴 시간이 포함될 수 있어 새 애니메이션에서 제외한다.
  if (transition.started) transition.elapsed += delta;
  transition.started = true;
  const t = Math.min(transition.elapsed / transition.duration, 1);
  if (reducedMotion || t === 1) {
    rotation.position = transition.to;
    rotation.transition = null;
    return false;
  }
  const progress = t * t * (3 - 2 * t);
  const momentum = t * (1 - t) * (1 - t);
  rotation.position = transition.from + (transition.to - transition.from) * progress
    + transition.velocity * transition.duration * momentum;
  return true;
}
