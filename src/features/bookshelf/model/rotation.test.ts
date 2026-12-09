import { describe, expect, it } from 'vitest';
import { advanceRotation, getDragPosition, getReleaseTurn, getReleaseVelocity, releaseRotation, settleRotation, type ShelfRotation } from './rotation';

function simulate(position: number, velocity: number, frameTime = 1 / 60) {
  const rotation: ShelfRotation = { position, transition: null };
  releaseRotation(rotation, velocity);
  advanceRotation(rotation, 0, false);
  for (let time = 0; time < 5; time += frameTime) advanceRotation(rotation, frameTime, false);
  return rotation;
}

describe('책장 관성과 정렬', () => {
  it('드래그는 손을 직접 따라가고 한 제스처의 거리는 두 면으로 제한한다', () => {
    expect(getDragPosition(0, -280, 800)).toBe(1);
    expect(getDragPosition(0.4, 0, 800)).toBe(0.4);
    expect(getDragPosition(0, -5000, 800)).toBe(2);
  });

  it('놓는 순간 위치와 속도를 강제로 바꾸지 않는다', () => {
    const rotation: ShelfRotation = { position: 0.25, transition: null };
    releaseRotation(rotation, 3);
    expect(rotation.position).toBe(0.25);
    expect(rotation.transition?.velocity).toBe(3);
    advanceRotation(rotation, 0, false);
    advanceRotation(rotation, 0.001, false);
    expect((rotation.position - 0.25) / 0.001).toBeCloseTo(3, 1);
  });

  it.each([3, -3])('속도 %s의 관성 구간에서는 같은 방향으로 계속 감속한다', velocity => {
    const rotation: ShelfRotation = { position: 0.25, transition: null };
    releaseRotation(rotation, velocity);
    advanceRotation(rotation, 0, false);
    let previousSpeed = Math.abs(velocity);
    for (let frame = 0; frame < 10; frame++) {
      const previousPosition = rotation.position;
      advanceRotation(rotation, 1 / 60, false);
      const speed = rotation.transition?.velocity ?? 0;
      expect(speed * velocity).toBeGreaterThan(0);
      expect(Math.abs(speed)).toBeLessThan(previousSpeed);
      expect((rotation.position - previousPosition) * velocity).toBeGreaterThan(0);
      previousSpeed = Math.abs(speed);
    }
  });

  it('감속에서 정렬로 넘어갈 때 속도가 끊기거나 위치가 점프하지 않는다', () => {
    const rotation: ShelfRotation = { position: 0.25, transition: null };
    releaseRotation(rotation, 3);
    advanceRotation(rotation, 0, false);
    const isCoasting = () => rotation.transition?.phase === 'coasting';
    while (isCoasting()) {
      const position = rotation.position;
      const velocity = rotation.transition?.velocity ?? 0;
      advanceRotation(rotation, 0.001, false);
      if (rotation.transition?.phase === 'aligning') {
        expect(Math.abs(rotation.transition.velocity - velocity)).toBeLessThan(0.01);
        expect((rotation.position - position) / 0.001).toBeCloseTo(velocity, 2);
      }
    }
  });

  it('빠르게 밀수록 더 진행하고, 느린 작은 이동은 원래 면으로 돌아온다', () => {
    expect(getReleaseTurn(0.25, 0)).toBe(0);
    expect(getReleaseTurn(0.25, 2)).toBe(1);
    expect(getReleaseTurn(0.25, 7)).toBe(2);
    expect(simulate(0.1, 0).position).toBe(0);
    expect(simulate(0.6, 0).position).toBe(1);
  });

  it.each([1 / 30, 1 / 60, 1 / 144])('프레임 간격 %s에서도 같은 면에서 멈추고 렌더링을 종료한다', frameTime => {
    const rotation = simulate(-0.25, -3, frameTime);
    expect(rotation.position).toBe(-1);
    expect(rotation.transition).toBeNull();
    expect(advanceRotation(rotation, 1, false)).toBe(false);
  });

  it('프레임 분할이 달라도 위치와 속도가 일치한다', () => {
    const one: ShelfRotation = { position: 0.25, transition: null };
    const many: ShelfRotation = { position: 0.25, transition: null };
    for (const rotation of [one, many]) { releaseRotation(rotation, 3); advanceRotation(rotation, 0, false); }
    advanceRotation(one, 0.6, false);
    for (let i = 0; i < 60; i++) advanceRotation(many, 0.01, false);
    expect(one.position).toBeCloseTo(many.position, 10);
    expect(one.transition?.velocity).toBeCloseTo(many.transition?.velocity ?? 0, 10);
  });

  it('유휴 후 첫 프레임을 건너뛰지 않고 버튼 목표 변경 시 위치와 속도를 보존한다', () => {
    const rotation: ShelfRotation = { position: 0, transition: null };
    settleRotation(rotation, 1);
    advanceRotation(rotation, 20, false);
    expect(rotation.position).toBe(0);
    advanceRotation(rotation, 0.2, false);
    const position = rotation.position;
    const velocity = rotation.transition?.velocity;
    settleRotation(rotation, -1);
    expect(rotation.position).toBe(position);
    expect(rotation.transition?.velocity).toBe(velocity);
  });

  it('놓기 전 멈춘 시간과 방향 전환을 최근 속도에 반영한다', () => {
    const samples = [{ position: 0, time: 0 }, { position: 0.2, time: 50 }];
    expect(getReleaseVelocity(samples, 50)).toBe(4);
    expect(getReleaseVelocity(samples, 100)).toBe(2);
    expect(getReleaseVelocity(samples, 200)).toBe(0);
    expect(getReleaseVelocity([], 100)).toBe(0);
    expect(getReleaseVelocity([{ position: 1, time: 100 }, { position: 0.8, time: 150 }], 150)).toBeCloseTo(-4);
  });

  it('동작 줄이기 설정에서는 관성과 정렬 연출을 생략한다', () => {
    const rotation: ShelfRotation = { position: 0.3, transition: null };
    releaseRotation(rotation, 3);
    expect(advanceRotation(rotation, 0, true)).toBe(false);
    expect(rotation.position).toBe(1);
  });
});
