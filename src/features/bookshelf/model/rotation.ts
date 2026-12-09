/** 회전 단위는 한 면(90도)이다. 렌더링할 때만 라디안으로 변환한다. */
export type ShelfRotation = {
  position: number;
  transition: {
    phase: 'coasting' | 'aligning';
    to: number;
    velocity: number;
    started: boolean;
  } | null;
};

export const DRAG_THRESHOLD = 8;
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(value, max));
const FRICTION = 5;
const ALIGN_SPEED = 0.6;
const ALIGN_FREQUENCY = 4.5;

export function getDragPosition(start: number, deltaX: number, width: number): number {
  const distancePerFace = Math.max(width * 0.35, 120);
  return start + clamp(-deltaX / distancePerFace, -2, 2);
}

/** 마찰로 자연스럽게 멈출 위치를 예측한다. 감속 자체를 이 면에 강제로 맞추지는 않는다. */
export function getReleaseTurn(position: number, velocity: number): number {
  return Math.round(position + velocity / FRICTION);
}

export type RotationSample = { position: number; time: number };

/** 놓기 전 멈춘 시간도 포함한다. 오래된 움직임을 새 flick으로 재사용하지 않는다. */
export function getReleaseVelocity(samples: readonly RotationSample[], now: number): number {
  const first = samples.find(sample => now - sample.time <= 100);
  const last = samples.at(-1);
  return first && last && now > first.time ? (last.position - first.position) / (now - first.time) * 1000 : 0;
}

/** 버튼으로 목표를 바꿔도 진행 중인 속도를 유지한다. 취소는 명시적으로 0을 전달한다. */
export function settleRotation(rotation: ShelfRotation, target: number, velocity = rotation.transition?.velocity ?? 0): void {
  rotation.transition = { phase: 'aligning', to: target, velocity, started: false };
}

export function releaseRotation(rotation: ShelfRotation, velocity: number): number {
  const target = getReleaseTurn(rotation.position, velocity);
  rotation.transition = { phase: 'coasting', to: target, velocity, started: false };
  return target;
}

/** 마찰 감속 후 임계 감쇠로 정렬한다. 단계가 바뀌어도 위치와 속도는 이어진다. */
export function advanceRotation(rotation: ShelfRotation, delta: number, reducedMotion: boolean): boolean {
  const transition = rotation.transition;
  if (!transition) return false;
  if (reducedMotion) {
    rotation.position = transition.to;
    rotation.transition = null;
    return false;
  }
  // demand 렌더링 재개 직후 delta에 포함된 유휴 시간은 새 동작에서 제외한다.
  let remaining = transition.started ? Math.max(delta, 0) : 0;
  transition.started = true;
  if (transition.phase === 'coasting') {
    const coastTime = Math.abs(transition.velocity) > ALIGN_SPEED
      ? Math.log(Math.abs(transition.velocity) / ALIGN_SPEED) / FRICTION : 0;
    const elapsed = Math.min(remaining, coastTime);
    const decay = Math.exp(-FRICTION * elapsed);
    rotation.position += transition.velocity * (1 - decay) / FRICTION;
    transition.velocity *= decay;
    remaining -= elapsed;
    if (elapsed < coastTime) return true;
    transition.phase = 'aligning';
  }
  // x'' + 2ωx' + ω²(x-target) = 0의 해를 직접 계산해 프레임 간격에 따른 적분 오차를 피한다.
  const offset = rotation.position - transition.to;
  const coefficient = transition.velocity + ALIGN_FREQUENCY * offset;
  const decay = Math.exp(-ALIGN_FREQUENCY * remaining);
  rotation.position = transition.to + (offset + coefficient * remaining) * decay;
  transition.velocity = (transition.velocity - ALIGN_FREQUENCY * coefficient * remaining) * decay;
  if (Math.abs(rotation.position - transition.to) < 0.00015 && Math.abs(transition.velocity) < 0.002) {
    rotation.position = transition.to;
    rotation.transition = null;
    return false;
  }
  return true;
}
