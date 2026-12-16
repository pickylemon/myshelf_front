import { Navigate, Outlet, useLocation } from 'react-router';
import { useAuth } from '../model/context';

export function RequireAuth() {
  const { state, session } = useAuth();
  const location = useLocation();
  if (state.status === 'checking') return <p role="status">로그인 상태를 확인하고 있어요…</p>;
  if (state.status === 'unavailable') return (
    <section>
      <h1>로그인 상태를 확인할 수 없어요.</h1>
      <p>서버 연결이나 브라우저 지원 상태를 확인하고 다시 시도해 주세요.</p>
      <button onClick={() => void session.restore()}>다시 확인</button>
    </section>
  );
  if (state.status === 'anonymous') {
    return <Navigate to="/login" replace state={{ returnTo: location.pathname + location.search + location.hash }} />;
  }
  return <Outlet />;
}
