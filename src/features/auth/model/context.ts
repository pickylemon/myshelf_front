import { createContext, useContext } from 'react';
import type { AuthSession, AuthState } from './session';

export const AuthContext = createContext<{ session: AuthSession; state: AuthState } | null>(null);

export function useAuth() {
  const auth = useContext(AuthContext);
  if (!auth) throw new Error('AuthProvider 안에서 사용해야 합니다.');
  return auth;
}
