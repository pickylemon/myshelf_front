export const shelfExperiments = [
  { id: 'original', label: '기존 · 관성 회전', description: '손을 따라 돌고, 놓으면 관성으로 감속한 뒤 가까운 면에 정렬합니다.' },
  { id: 'quarter', label: '1 · 90도 회전', description: '관성과 되돌림 없이 한 면씩 전환합니다. 드래그는 놓을 때 전환을 요청합니다.' },
  { id: 'cues', label: '2 · 입체 단서 강화', description: '90도 전환에 낮춘 시점, 면 표식, 명암 대비, 고정 받침대를 더했습니다.' },
  { id: 'frame', label: '3 · 고정 프레임', description: '외곽은 제자리에 두고 선반과 책을 한 묶음으로 좌우 이동합니다.' },
  { id: 'rail', label: '4 · 레일 슬라이딩', description: '앞 선반이 옆으로 빠지며 뒤 선반을 드러내고, 뒤 선반이 앞으로 나옵니다.' },
] as const;

export type ShelfExperiment = typeof shelfExperiments[number]['id'];

export type ShelfStep = { from: number; to: number; elapsed: number; started: boolean; duration: number };

export function createShelfStep(from: number, to: number): ShelfStep {
  return { from, to, elapsed: 0, started: false, duration: 0.6 * Math.max(1, Math.abs(to - from)) };
}

/** 현재 위치를 반환하며, 종료 시 목표값에 정확히 도달한다. */
export function advanceShelfStep(step: ShelfStep, delta: number, reducedMotion: boolean): number {
  if (step.started) step.elapsed += Math.max(0, delta);
  step.started = true;
  const progress = reducedMotion ? 1 : Math.min(step.elapsed / step.duration, 1);
  return step.from + (step.to - step.from) * progress * progress * (3 - 2 * progress);
}

export function applyShelfStep(rotation: { position: number }, step: ShelfStep, delta: number, reducedMotion: boolean): boolean {
  rotation.position = advanceShelfStep(step, delta, reducedMotion);
  return rotation.position !== step.to;
}

export function getStepDirection(deltaX: number, width: number): number {
  return Math.abs(deltaX) < Math.max(40, width * 0.08) ? 0 : -Math.sign(deltaX);
}

export function getPanelOffset(rail: boolean, incoming: boolean, progress: number, direction: number) {
  if (!rail) return { x: (incoming ? 1 - progress : -progress) * direction * 3.1, z: 0 };
  // 먼저 앞 선반을 옆으로 빼고, 드러난 뒤 선반을 앞으로 가져온다.
  const smooth = (value: number) => value * value * (3 - 2 * value);
  if (!incoming) return { x: -direction * 3.1 * smooth(Math.min(progress / 0.75, 1)), z: 0 };
  return { x: 0, z: -0.8 * (1 - smooth(Math.max(0, (progress - 0.75) / 0.25))) };
}
