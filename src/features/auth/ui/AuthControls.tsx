import { useState } from 'react';
import { Link } from 'react-router';
import { useAuth } from '../model/context';

export function AuthControls() {
  const { state, session } = useAuth();
  const [busy, setBusy] = useState(false);
  async function logout() {
    setBusy(true);
    try { await session.logout(); } catch { /* 아래에 서버 폐기 실패를 표시한다. */ }
    finally { setBusy(false); }
  }
  if (state.logoutPending) return (
    <div role="status">
      <span>{busy ? '로그아웃 처리 중…' : '이 화면에서는 로그아웃했지만 서버 처리를 확인하지 못했어요.'}</span>{' '}
      <button disabled={busy} onClick={() => void logout()}>서버 로그아웃 다시 시도</button>
    </div>
  );
  if (state.status === 'authenticated') return <button disabled={busy} onClick={() => void logout()}>로그아웃</button>;
  if (state.status === 'checking') return <span role="status">로그인 확인 중…</span>;
  if (state.status === 'unavailable') return (
    <div role="status">
      <span>로그인을 확인할 수 없어요.</span>{' '}
      <button onClick={() => void session.restore()}>다시 시도</button>
    </div>
  );
  return <Link to="/login">로그인</Link>;
}
