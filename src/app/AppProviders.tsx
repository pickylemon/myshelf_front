import { useState, type PropsWithChildren } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider } from '../features/auth/ui/AuthProvider';

export function AppProviders({ children }: PropsWithChildren) {
  // 렌더링마다 캐시를 재생성하지 않는다. API별 조회 정책은 해당 Feature에서 정한다.
  const [queryClient] = useState(() => new QueryClient());

  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>{children}</AuthProvider>
    </QueryClientProvider>
  );
}
