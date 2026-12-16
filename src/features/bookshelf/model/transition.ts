export const DRAG_THRESHOLD = 8;
export type ShelfPosition = { position: number };
export type ShelfStep = { from: number; to: number; elapsed: number; started: boolean; duration: number };

export function createShelfStep(from: number, to: number): ShelfStep {
  return { from, to, elapsed: 0, started: false, duration: 0.6 * Math.max(1, Math.abs(to - from)) };
}

/** 유휴 시간을 제외하고 시작하며 역방향 보정 없이 목표 위치에서 멈춘다. */
export function advanceShelfStep(step: ShelfStep, delta: number, reducedMotion: boolean): number {
  if (step.started) step.elapsed += Math.max(0, delta);
  step.started = true;
  const progress = reducedMotion ? 1 : Math.min(step.elapsed / step.duration, 1);
  return step.from + (step.to - step.from) * progress * progress * (3 - 2 * progress);
}

export function applyShelfStep(position: ShelfPosition, step: ShelfStep, delta: number, reducedMotion: boolean): boolean {
  position.position = advanceShelfStep(step, delta, reducedMotion);
  return position.position !== step.to;
}

export function getStepDirection(deltaX: number, width: number): number {
  return Math.abs(deltaX) < Math.max(40, width * 0.08) ? 0 : -Math.sign(deltaX);
}

export function getPanelOffset(incoming: boolean, progress: number, direction: number) {
  return { x: (incoming ? 1 - progress : -progress) * direction * 3.1, z: 0 };
}
