import { useEffect, useRef } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router';
import styles from './AppShell.module.css';
import { AuthControls } from '../../features/auth/ui/AuthControls';
import { useAuth } from '../../features/auth/model/context';

export function AppShell() {
  const { state } = useAuth();
  const { pathname } = useLocation();
  const previousPath = useRef(pathname);
  const mainRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const titles: Record<string, string> = {
      '/': '나만의 작은 서재',
      '/about': 'MyShelf 소개',
      '/shelf': '취향이 머무는 책장',
      '/login': '로그인',
      '/signup': '회원가입',
    };
    document.title = `MyShelf — ${titles[pathname] ?? '페이지를 찾을 수 없습니다'}`;

    if (previousPath.current !== pathname) {
      mainRef.current?.focus();
      previousPath.current = pathname;
    }
  }, [pathname]);

  return (
    <div className={styles.shell}>
      <a className={styles.skipLink} href="#main-content">본문으로 건너뛰기</a>
      <header className={styles.header}>
        <Link className={styles.brand} to="/" aria-label="MyShelf 홈">
          <svg width="25" height="27" viewBox="0 0 25 27" fill="none" aria-hidden="true">
            <path d="M3 3v20M9 3v20M15 4l6 18M1 24h23" stroke="currentColor" strokeWidth="2.5" />
          </svg>
          <span>MyShelf<span className={styles.brandDot}>.</span></span>
        </Link>
        <nav className={styles.navigation} aria-label="주 메뉴">
          <NavLink to="/" end>홈</NavLink>
          {state.status === 'authenticated' && <NavLink to="/shelf">내 서재</NavLink>}
          {state.status === 'checking' && <span className={styles.shelfPlaceholder} aria-hidden="true" />}
          <NavLink to="/about">MyShelf 소개</NavLink>
          <div className={styles.authControls}><AuthControls /></div>
        </nav>
      </header>
      <main id="main-content" className={styles.main} ref={mainRef} tabIndex={-1}>
        <Outlet />
      </main>
      <footer className={styles.footer}>
        <span>책과 함께, 나의 속도로.</span>
        <span className={styles.footerNote}>A little space for your stories.</span>
      </footer>
    </div>
  );
}
