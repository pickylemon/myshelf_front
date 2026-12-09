import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router';
import { HomePage } from '../pages/home/HomePage';
import { AboutPage } from '../pages/about/AboutPage';
import { NotFoundPage } from '../pages/not-found/NotFoundPage';
import { AppShell } from './layout/AppShell';
import { RequireAuth } from '../features/auth/ui/RequireAuth';
import { CredentialsForm } from '../features/auth/ui/CredentialsForm';

const ShelfPage = lazy(() => import('../pages/shelf/ShelfPage'));

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route index element={<HomePage />} />
        <Route path="about" element={<AboutPage />} />
        <Route path="login" element={<CredentialsForm key="login" mode="login" />} />
        <Route path="signup" element={<CredentialsForm key="signup" mode="signup" />} />
        <Route element={<RequireAuth />}>
          <Route path="shelf" element={<Suspense fallback={<p role="status">서재를 열고 있어요…</p>}><ShelfPage /></Suspense>} />
        </Route>
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
