import { useRef, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { ApiError, ResponseFormatError } from '../../../shared/api/http';
import { useAuth } from '../model/context';
import { safeReturnTo } from '../model/returnTo';
import styles from './auth.module.css';

function errorMessage(error: unknown): string {
  if (error instanceof ResponseFormatError) return '서버 응답을 처리하지 못했어요. 잠시 후 다시 시도해 주세요.';
  if (error instanceof ApiError) {
    if (error.code === 'INVALID_CREDENTIALS') return '이메일 또는 비밀번호를 확인해 주세요.';
    if (error.code === 'DUPLICATE_EMAIL') return '이미 가입된 이메일입니다. 로그인해 주세요.';
    if (error.status === 400) return '입력한 이메일과 비밀번호 형식을 확인해 주세요.';
    if (error.status === 403) return '요청을 확인하지 못했어요. 페이지를 새로고침하고 다시 시도해 주세요.';
  }
  return '요청을 완료하지 못했어요. 서버 연결을 확인하고 다시 시도해 주세요.';
}

export function CredentialsForm({ mode }: { mode: 'login' | 'signup' }) {
  const { session, state } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [busy, setBusy] = useState(false);
  const submitting = useRef(false);
  const [error, setError] = useState('');
  const signup = mode === 'signup';
  const returnTo: unknown = location.state?.returnTo;
  const registered = location.state?.registered === true;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current || state.logoutPending) return;
    const data = new FormData(event.currentTarget);
    const email = String(data.get('email') ?? '').trim();
    const password = String(data.get('password') ?? '');
    if (signup && (!/^[\x21-\x7e]{8,64}$/.test(password) || password !== data.get('confirmation'))) {
      setError('비밀번호는 공백 없는 영문·숫자·특수문자 8~64자로 입력하고, 확인 값도 같게 입력해 주세요.');
      return;
    }
    submitting.current = true;
    setBusy(true);
    setError('');
    try {
      if (signup) {
        await session.signUp({ email, password });
        navigate('/login', { replace: true, state: { registered: true, returnTo: safeReturnTo(returnTo) } });
      } else {
        await session.login({ email, password });
        navigate(safeReturnTo(returnTo), { replace: true });
      }
    } catch (cause) { setError(errorMessage(cause)); }
    finally { submitting.current = false; setBusy(false); }
  }

  return (
    <section className={styles.card} aria-labelledby="auth-title">
      <p className={styles.eyebrow}>YOUR PERSONAL LIBRARY</p>
      <h1 id="auth-title">{signup ? '나만의 서재를 시작해요.' : '다시 만나 반가워요.'}</h1>
      <p>{signup ? '이메일과 비밀번호로 가입할 수 있어요.' : '로그인하고 나의 책과 기록을 이어가세요.'}</p>
      {registered && !signup && <p role="status">회원가입을 완료했어요. 로그인해 주세요.</p>}
      {state.status === 'authenticated' && <p><Link to="/shelf">이미 로그인했어요. 내 서재로 이동</Link></p>}
      <form onSubmit={event => void submit(event)} aria-busy={busy}>
        <fieldset disabled={busy || state.logoutPending} className={styles.fields}>
          <legend className={styles.legend}>{signup ? '회원가입 정보' : '로그인 정보'}</legend>
          <label htmlFor="email">이메일</label>
          <input id="email" name="email" type="email" autoComplete="username" required />
          <label htmlFor="password">비밀번호</label>
          <input id="password" name="password" type="password" autoComplete={signup ? 'new-password' : 'current-password'}
            required minLength={signup ? 8 : undefined} maxLength={signup ? 64 : undefined}
            aria-describedby={signup ? 'password-help' : undefined} />
          {signup && <>
            <p id="password-help" className={styles.hint}>공백 없는 영문·숫자·특수문자 8~64자. 각 종류를 모두 넣을 필요는 없어요.</p>
            <label htmlFor="confirmation">비밀번호 확인</label>
            <input id="confirmation" name="confirmation" type="password" autoComplete="new-password" required />
          </>}
          <button type="submit">{busy ? '처리 중…' : signup ? '회원가입' : '로그인'}</button>
        </fieldset>
        {error && <p className={styles.error} role="alert">{error}</p>}
      </form>
      <p>{signup ? '이미 가입하셨나요? ' : '처음 오셨나요? '}
        <Link to={signup ? '/login' : '/signup'} state={{ returnTo: safeReturnTo(returnTo) }}>{signup ? '로그인' : '회원가입'}</Link>
      </p>
    </section>
  );
}
