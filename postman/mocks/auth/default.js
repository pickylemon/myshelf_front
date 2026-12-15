// 로컬 전용 모의 API. 실제 계정·비밀번호를 입력하지 않는다. 외부로 배포하지 않는다.
const http = require('node:http');
const { randomBytes, randomUUID, createHash } = require('node:crypto');

const users = new Map();
const refreshTokens = new Map();
const accessTokens = new Map();
const hash = value => createHash('sha256').update(value).digest('hex');
const lifetime = 7 * 24 * 60 * 60 * 1000;
const cookieName = 'myshelf_refresh';
const cookie = (token, remaining) => `${cookieName}=${token}; Path=/api/auth; HttpOnly; SameSite=Lax; Max-Age=${remaining}`;

function issue(session, res) {
  const refresh = randomBytes(32).toString('hex');
  const accessToken = randomBytes(32).toString('hex');
  session.current = hash(refresh);
  refreshTokens.set(session.current, session);
  const expiresAt = Date.now() + 30 * 60 * 1000;
  accessTokens.set(hash(accessToken), { userId: session.userId, expiresAt });
  res.setHeader('Set-Cookie', cookie(refresh, Math.max(0, Math.floor((session.expiresAt - Date.now()) / 1000))));
  return { accessToken, accessTokenExpiresAt: new Date(expiresAt).toISOString() };
}

const server = http.createServer(async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  function reply(status, value) {
    res.writeHead(status, { 'Content-Type': status >= 400 ? 'application/problem+json' : 'application/json' });
    res.end(status === 204 ? undefined : JSON.stringify(value));
  }
  function problem(status, code) { reply(status, { type: 'about:blank', title: 'Mock API Error', status, code }); }
  try {
    const path = new URL(req.url, 'http://localhost').pathname;
    if (req.method === 'GET' && path === '/__mock/health') return reply(200, { mock: true });
    if (!path.startsWith('/api/')) return problem(404, 'NOT_FOUND');
    if (req.method !== 'GET') {
      const allowedOrigin = /^http:\/\/(127\.0\.0\.1|localhost):(4173|5173)$/.test(req.headers.origin ?? '');
      if (req.headers['x-myshelf-request'] !== 'browser' || !allowedOrigin) return problem(403, 'CSRF_REJECTED');
    }
    let text = '';
    for await (const chunk of req) {
      text += chunk;
      if (text.length > 8192) return problem(413, 'REQUEST_TOO_LARGE');
    }
    let body;
    try { body = text ? JSON.parse(text) : {}; } catch { return problem(400, 'INVALID_REQUEST'); }
    if (req.method === 'POST' && (path === '/api/users' || path === '/api/auth/login')) {
      const { email, password } = body;
      if (typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
          typeof password !== 'string' || !password.trim()) return problem(400, 'INVALID_REQUEST');
      if (path === '/api/users') {
        if (!/^[\x21-\x7e]{8,64}$/.test(password)) return problem(400, 'INVALID_REQUEST');
        if (users.has(email)) return problem(409, 'DUPLICATE_EMAIL');
        const user = { id: randomUUID(), passwordHash: hash(password) };
        users.set(email, user);
        return reply(201, user.id);
      }
      const user = users.get(email);
      if (!user || user.passwordHash !== hash(password)) return problem(401, 'INVALID_CREDENTIALS');
      const previous = getSession();
      if (previous) previous.revoked = true;
      const session = { userId: user.id, expiresAt: Date.now() + lifetime, revoked: false, current: '' };
      return reply(200, issue(session, res));
    }
    function getRefreshHash() {
      const token = (req.headers.cookie ?? '').split(';').map(part => part.trim()).find(part => part.startsWith(`${cookieName}=`));
      return token ? hash(token.slice(cookieName.length + 1)) : '';
    }
    function getSession() { return refreshTokens.get(getRefreshHash()); }
    if (req.method === 'POST' && path === '/api/auth/refresh') {
      const session = getSession();
      if (!session || session.revoked || session.expiresAt <= Date.now()) {
        res.setHeader('Set-Cookie', cookie('', 0));
        return problem(401, 'REFRESH_AUTHENTICATION_FAILED');
      }
      if (session.current !== getRefreshHash()) {
        session.revoked = true;
        res.setHeader('Set-Cookie', cookie('', 0));
        return problem(401, 'REFRESH_AUTHENTICATION_FAILED');
      }
      return reply(200, issue(session, res));
    }
    if (req.method === 'POST' && path === '/api/auth/logout') {
      const session = getSession();
      if (session) session.revoked = true;
      res.setHeader('Set-Cookie', cookie('', 0));
      return reply(204);
    }
    if (req.method === 'GET' && path === '/api/shelves') {
      const access = accessTokens.get(hash((req.headers.authorization ?? '').replace(/^Bearer /, '')));
      if (!access || access.expiresAt <= Date.now()) return problem(401, 'AUTHENTICATION_FAILED');
      return reply(200, []);
    }
    problem(404, 'NOT_FOUND');
  } catch { problem(500, 'MOCK_ERROR'); }
});

server.listen(Number(process.env.PORT ?? 8081), '127.0.0.1', () => {
  process.stdout.write('MyShelf auth mock: http://127.0.0.1:' + server.address().port + '\n');
});
