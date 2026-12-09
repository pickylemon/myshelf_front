export function safeReturnTo(value: unknown): string {
  return typeof value === 'string' && /^\/(?!\/)/.test(value) && !/[\\\r\n]/.test(value) &&
    value.split(/[?#]/)[0] !== '/login' && value.split(/[?#]/)[0] !== '/signup' ? value : '/shelf';
}
