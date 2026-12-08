import { expect, it } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useQueryClient } from '@tanstack/react-query';
import { AppProviders } from './AppProviders';

it('같은 앱의 재렌더링에는 캐시를 유지하고 서로 다른 앱 인스턴스에는 공유하지 않는다', () => {
  const first = renderHook(() => useQueryClient(), { wrapper: AppProviders });
  const original = first.result.current;
  original.setQueryData(['probe'], 'first app');

  first.rerender();
  expect(first.result.current).toBe(original);
  expect(first.result.current.getQueryData(['probe'])).toBe('first app');
  first.unmount();

  const second = renderHook(() => useQueryClient(), { wrapper: AppProviders });
  expect(second.result.current).not.toBe(original);
  expect(second.result.current.getQueryData(['probe'])).toBeUndefined();
});
