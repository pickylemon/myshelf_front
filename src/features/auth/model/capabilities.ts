import type { AuthCapabilities } from './session';

// 각 API의 서버 구현·검증이 끝난 뒤 해당 항목만 활성화한다.
export const authCapabilities: AuthCapabilities = {
  refresh: import.meta.env.VITE_AUTH_REFRESH_ENABLED === 'true',
  serverLogout: import.meta.env.VITE_AUTH_SERVER_LOGOUT_ENABLED === 'true',
};
