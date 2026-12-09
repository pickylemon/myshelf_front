import { describe, expect, it } from 'vitest';
import { advanceShelfStep, createShelfStep, getPanelOffset, getStepDirection } from './experiment';

describe('책장 비교 실험', () => {
  it.each([1, -1, 2])('%s면 전환이 역주행·반동 없이 정확히 끝난다', target => {
    const step = createShelfStep(0, target);
    let previous = advanceShelfStep(step, 10, false);
    expect(previous).toBe(0);
    for (let frame = 0; frame < 180; frame++) {
      const value = advanceShelfStep(step, 1 / 60, false);
      expect((value - previous) * Math.sign(target)).toBeGreaterThanOrEqual(0);
      expect(Math.abs(value)).toBeLessThanOrEqual(Math.abs(target));
      previous = value;
    }
    expect(previous).toBe(target);
  });

  it('짧은 흔들림은 무시하고 충분한 좌우 밀기만 한 면 전환으로 처리한다', () => {
    expect(getStepDirection(12, 800)).toBe(0);
    expect(getStepDirection(-100, 800)).toBe(1);
    expect(getStepDirection(100, 800)).toBe(-1);
  });

  it('고정 프레임에서는 두 묶음이 같은 간격으로 수평 이동한다', () => {
    for (const progress of [0, 0.25, 0.5, 1]) {
      const outgoing = getPanelOffset(false, false, progress, 1);
      const incoming = getPanelOffset(false, true, progress, 1);
      expect(incoming.x - outgoing.x).toBeCloseTo(3.1);
      expect(incoming.z).toBe(0);
    }
  });

  it('레일형은 앞 선반을 먼저 빼고 뒤 선반을 앞으로 가져온다', () => {
    expect(getPanelOffset(true, true, 0.5, 1)).toEqual({ x: 0, z: -0.8 });
    expect(getPanelOffset(true, false, 0.75, 1).x).toBe(-3.1);
    expect(getPanelOffset(true, true, 1, 1)).toEqual({ x: 0, z: -0 });
  });

  it('동작 줄이기에서는 전환을 즉시 완료한다', () => {
    expect(advanceShelfStep(createShelfStep(0, 1), 0, true)).toBe(1);
  });
});
