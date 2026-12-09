import { describe, expect, it } from 'vitest';
import { advanceRotation, getDragPosition, getReleaseTurn, settleRotation, type ShelfRotation } from './rotation';

describe('책장 조작감', () => {
  it('한 면을 드래그하는 거리와 놓은 뒤 정렬 기준이 같다', () => {
    const position = getDragPosition(0, -280, 800);
    expect(position).toBe(1);
    expect(getReleaseTurn(position, 0, 0)).toBe(1);
    expect(getDragPosition(0.4, 0, 800)).toBe(0.4);
    expect(getDragPosition(0, -5000, 800)).toBe(2);
  });

  it('작게 움직이면 복귀하고 절반 이상 돌리면 가까운 면으로 간다', () => {
    expect(getReleaseTurn(0.1, 0, 0)).toBe(0);
    expect(getReleaseTurn(0.6, 0, 0)).toBe(1);
    expect(getReleaseTurn(-0.6, 0, 0)).toBe(-1);
    expect(getReleaseTurn(0.02, 0, 20)).toBe(0);
  });

  it('빠른 밀기는 반영하되 관성으로 여러 면을 건너뛰지 않는다', () => {
    expect(getReleaseTurn(0.25, 0, 2)).toBe(1);
    expect(getReleaseTurn(-0.25, 0, -2)).toBe(-1);
    expect(getReleaseTurn(0.1, 0, 100)).toBe(0);
    expect(getReleaseTurn(2, 0, 100)).toBe(2);
  });

  it.each([0, 3, 100, -3])('시작 속도 %s에서도 반동 없이 목표에서 정확히 멈춘다', velocity => {
    const rotation: ShelfRotation = { position: 0.25, transition: null };
    settleRotation(rotation, 1, velocity);
    const positions = [rotation.position];
    for (let frame = 0; frame < 120; frame++) {
      advanceRotation(rotation, 1 / 60, false);
      positions.push(rotation.position);
    }
    expect(positions.every((position, i) => position >= (positions[i - 1] ?? 0.25) && position <= 1)).toBe(true);
    expect(rotation.position).toBe(1);
    expect(rotation.transition).toBeNull();
    expect(advanceRotation(rotation, 1, false)).toBe(false);
  });

  it('유휴 후 첫 프레임에서 건너뛰지 않고 부드럽게 출발한다', () => {
    const rotation: ShelfRotation = { position: 0, transition: null };
    settleRotation(rotation, 1);
    expect(advanceRotation(rotation, 20, false)).toBe(true);
    expect(rotation.position).toBe(0);
    advanceRotation(rotation, 1 / 60, false);
    expect(rotation.position).toBeGreaterThan(0);
    expect(rotation.position).toBeLessThan(0.02);
  });

  it('움직이는 도중 목표를 바꿔도 현재 위치는 이어진다', () => {
    const rotation: ShelfRotation = { position: 0, transition: null };
    settleRotation(rotation, 1);
    advanceRotation(rotation, 0, false);
    advanceRotation(rotation, 0.2, false);
    const position = rotation.position;
    settleRotation(rotation, -1);
    advanceRotation(rotation, 10, false);
    expect(rotation.position).toBe(position);
    advanceRotation(rotation, 1, false);
    expect(rotation.position).toBe(-1);
  });

  it('동작 줄이기 설정에서는 정렬 애니메이션을 생략한다', () => {
    const rotation: ShelfRotation = { position: 0.3, transition: null };
    settleRotation(rotation, 1);
    expect(advanceRotation(rotation, 0, true)).toBe(false);
    expect(rotation.position).toBe(1);
  });
});
