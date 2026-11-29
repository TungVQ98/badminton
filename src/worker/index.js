import { Hono } from 'hono';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import { signJwt, verifyJwt, verifyPassword } from './crypto.js';

const app = new Hono();

const ACCESS_TTL_SECONDS = 15 * 60; // 15 minutes
const REFRESH_TTL_SECONDS = 7 * 24 * 60 * 60; // 7 days
const LIVE_KV_KEY = 'live:snapshot';
const LIVE_ETAG_KEY = 'live:etag';

function extractAccessToken(c) {
  const auth = c.req.header('Authorization');
  if (auth && auth.startsWith('Bearer ')) {
    return auth.slice(7).trim();
  }
  return getCookie(c, 'vq_access_token') ?? null;
}

function cookieOptions(c, maxAge) {
  const isHttps = new URL(c.req.url).protocol === 'https:';
  return {
    httpOnly: true,
    secure: isHttps,
    sameSite: 'Lax',
    path: '/',
    maxAge,
  };
}

async function issueTokenPair(c, user) {
  const secret = c.env.JWT_SECRET;
  if (!secret) throw new Error('JWT_SECRET chưa được cấu hình trên Worker.');

  const { token: accessToken, payload } = await signJwt(
    { sub: user.id, username: user.username, role: user.role },
    secret,
    ACCESS_TTL_SECONDS
  );

  const refreshToken = crypto.randomUUID() + '-' + crypto.randomUUID();
  await c.env.AUTH_KV.put(
    `refresh:${refreshToken}`,
    JSON.stringify({ id: user.id, username: user.username, role: user.role }),
    { expirationTtl: REFRESH_TTL_SECONDS }
  );

  setCookie(c, 'vq_access_token', accessToken, cookieOptions(c, ACCESS_TTL_SECONDS));
  setCookie(c, 'vq_refresh_token', refreshToken, cookieOptions(c, REFRESH_TTL_SECONDS));

  return { accessToken, refreshToken, expiresAt: payload.exp };
}

async function requireAuth(c, next) {
  const token = extractAccessToken(c);
  if (!token) return c.json({ error: 'Chưa đăng nhập hoặc thiếu token.' }, 401);

  const payload = await verifyJwt(token, c.env.JWT_SECRET);
  if (!payload) return c.json({ error: 'Token không hợp lệ hoặc đã hết hạn.' }, 401);

  const blacklisted = await c.env.AUTH_KV.get(`blacklist:${payload.jti}`);
  if (blacklisted) return c.json({ error: 'Phiên đăng nhập đã bị thu hồi.' }, 401);

  c.set('user', { id: payload.sub, username: payload.username, role: payload.role });
  c.set('jwtPayload', payload);
  await next();
}

// ---------- AUTH ROUTES (NO PUBLIC REGISTER) ----------

app.post('/api/auth/login', async (c) => {
  try {
    const body = await c.req.json();
    const username = String(body?.username ?? body?.email ?? '').trim();
    const password = String(body?.password ?? '');
    if (!username || !password) {
      return c.json({ error: 'Vui lòng nhập đầy đủ tài khoản và mật khẩu.' }, 400);
    }

    const user = await c.env.DB.prepare('SELECT id, username, password_hash, role FROM users WHERE username = ?')
      .bind(username)
      .first();

    if (!user || !(await verifyPassword(password, user.password_hash))) {
      return c.json({ error: 'Sai tài khoản hoặc mật khẩu BTC.' }, 401);
    }

    const tokens = await issueTokenPair(c, user);
    return c.json({
      user: { id: user.id, username: user.username, role: user.role },
      accessToken: tokens.accessToken,
      expiresAt: tokens.expiresAt,
    });
  } catch (err) {
    return c.json({ error: err.message || 'Lỗi đăng nhập.' }, 500);
  }
});

app.get('/api/me', requireAuth, (c) => {
  return c.json({ user: c.get('user') });
});

app.get('/api/auth/me', requireAuth, (c) => {
  return c.json({ user: c.get('user') });
});

app.post('/api/auth/refresh', async (c) => {
  let body = {};
  try {
    body = await c.req.json();
  } catch {}

  const refreshToken = getCookie(c, 'vq_refresh_token') ?? body?.refreshToken;
  if (!refreshToken) return c.json({ error: 'Thiếu refresh token.' }, 401);

  const kvKey = `refresh:${refreshToken}`;
  const rawUser = await c.env.AUTH_KV.get(kvKey);
  if (!rawUser) return c.json({ error: 'Refresh token không hợp lệ hoặc đã hết hạn.' }, 401);

  // Refresh Token Rotation: delete old key before issuing new pair
  await c.env.AUTH_KV.delete(kvKey);
  const user = JSON.parse(rawUser);
  const tokens = await issueTokenPair(c, user);

  return c.json({
    user,
    accessToken: tokens.accessToken,
    expiresAt: tokens.expiresAt,
  });
});

app.post('/api/auth/logout', async (c) => {
  const token = extractAccessToken(c);
  if (token) {
    const payload = await verifyJwt(token, c.env.JWT_SECRET);
    if (payload?.jti && payload?.exp) {
      const remaining = Math.max(1, payload.exp - Math.floor(Date.now() / 1000));
      await c.env.AUTH_KV.put(`blacklist:${payload.jti}`, '1', { expirationTtl: remaining });
    }
  }

  const refreshToken = getCookie(c, 'vq_refresh_token');
  if (refreshToken) {
    await c.env.AUTH_KV.delete(`refresh:${refreshToken}`);
  }

  deleteCookie(c, 'vq_access_token', { path: '/' });
  deleteCookie(c, 'vq_refresh_token', { path: '/' });
  return c.json({ ok: true });
});

// ---------- PROTECTED BTC CRUD ROUTES ----------

app.get('/api/btc/tournament', requireAuth, async (c) => {
  const row = await c.env.DB.prepare('SELECT payload, updated_at, updated_by FROM tournaments WHERE id = ?')
    .bind('default')
    .first();
  if (!row) return c.json({ data: null });
  return c.json({
    data: JSON.parse(row.payload),
    updatedAt: row.updated_at,
    updatedBy: row.updated_by,
  });
});

app.put('/api/btc/tournament', requireAuth, async (c) => {
  const body = await c.req.text();
  if (!body || body.length > 2250000) {
    return c.json({ error: 'Dữ liệu giải không hợp lệ hoặc vượt quá giới hạn.' }, 400);
  }
  JSON.parse(body); // validate JSON
  const user = c.get('user');
  const now = Date.now();
  await c.env.DB.prepare(
    `INSERT INTO tournaments (id, payload, updated_at, updated_by)
     VALUES ('default', ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET payload = excluded.payload, updated_at = excluded.updated_at, updated_by = excluded.updated_by`
  )
    .bind(body, now, user.username)
    .run();
  return c.json({ ok: true, updatedAt: now });
});

app.delete('/api/btc/tournament', requireAuth, async (c) => {
  await c.env.DB.prepare('DELETE FROM tournaments WHERE id = ?').bind('default').run();
  return c.json({ ok: true });
});

app.post('/api/btc/tournament/delete', requireAuth, async (c) => {
  try {
    const body = await c.req.json();
    const eventId = String(body?.eventId ?? '').trim();
    const password = String(body?.password ?? '');
    if (!['nam', 'mixed', 'nữ'].includes(eventId)) {
      return c.json({ error: 'Nội dung thi đấu không hợp lệ.' }, 400);
    }
    if (!password) {
      return c.json({ error: 'Vui lòng nhập mật khẩu BTC để xác nhận xoá.' }, 400);
    }

    const sessionUser = c.get('user');
    const dbUser = await c.env.DB.prepare('SELECT id, username, password_hash FROM users WHERE id = ?')
      .bind(sessionUser.id)
      .first();

    if (!dbUser || !(await verifyPassword(password, dbUser.password_hash))) {
      return c.json({ error: 'Mật khẩu xác thực không đúng.' }, 403);
    }

    const now = Date.now();
    const row = await c.env.DB.prepare('SELECT payload FROM tournaments WHERE id = ?').bind('default').first();
    if (row?.payload) {
      const data = JSON.parse(row.payload);
      const eventsMap = data?.events ?? data;
      if (eventsMap && eventsMap[eventId]) {
        eventsMap[eventId] = { ...eventsMap[eventId], real: null };
        await c.env.DB.prepare(
          `INSERT INTO tournaments (id, payload, updated_at, updated_by)
           VALUES ('default', ?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET payload = excluded.payload, updated_at = excluded.updated_at, updated_by = excluded.updated_by`
        )
          .bind(JSON.stringify(data), now, sessionUser.username)
          .run();
      }
    }

    // Also remove the deleted event from the public live snapshot
    const liveRaw = await c.env.AUTH_KV.get(LIVE_KV_KEY);
    if (liveRaw) {
      const liveData = JSON.parse(liveRaw);
      if (liveData?.events && Object.hasOwn(liveData.events, eventId)) {
        delete liveData.events[eventId];
        const etag = `"${crypto.randomUUID()}"`;
        await Promise.all([
          c.env.AUTH_KV.put(LIVE_KV_KEY, JSON.stringify(liveData)),
          c.env.AUTH_KV.put(LIVE_ETAG_KEY, etag),
        ]);
      }
    }

    return c.json({ ok: true, eventId, deletedAt: now });
  } catch (err) {
    return c.json({ error: err.message || 'Không thể xoá giải.' }, 500);
  }
});

// Publish live snapshot: accepts BTC JWT OR legacy PUBLISH_KEY Bearer token
app.put('/api/live', async (c) => {
  const auth = c.req.header('Authorization') ?? '';
  const bearer = auth.startsWith('Bearer ') ? auth.slice(7).trim() : null;
  const legacyKey = c.env.PUBLISH_KEY;

  let authorized = false;
  if (legacyKey && bearer && bearer === legacyKey) {
    authorized = true;
  } else {
    const token = bearer ?? getCookie(c, 'vq_access_token');
    if (token) {
      const payload = await verifyJwt(token, c.env.JWT_SECRET);
      if (payload && !(await c.env.AUTH_KV.get(`blacklist:${payload.jti}`))) {
        authorized = true;
      }
    }
  }

  if (!authorized) {
    return c.json({ error: 'Không có quyền công bố dữ liệu trực tiếp.' }, 401);
  }

  const body = await c.req.text();
  if (!body || body.length > 2250000) {
    return c.json({ error: 'Payload không hợp lệ.' }, 400);
  }
  JSON.parse(body);

  const etag = `"${crypto.randomUUID()}"`;
  await Promise.all([
    c.env.AUTH_KV.put(LIVE_KV_KEY, body),
    c.env.AUTH_KV.put(LIVE_ETAG_KEY, etag),
  ]);

  return c.json({ ok: true, etag }, 200);
});

// ---------- PUBLIC VIEWER ROUTE (NO AUTH REQUIRED) ----------

app.get('/api/live', async (c) => {
  const [body, etag] = await Promise.all([
    c.env.AUTH_KV.get(LIVE_KV_KEY),
    c.env.AUTH_KV.get(LIVE_ETAG_KEY),
  ]);

  if (!body) {
    return new Response('null', {
      status: 200,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store',
      },
    });
  }

  const ifNoneMatch = c.req.header('If-None-Match');
  if (etag && ifNoneMatch === etag) {
    return new Response(null, { status: 304, headers: { ETag: etag, 'Cache-Control': 'no-store' } });
  }

  return new Response(body, {
    status: 200,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...(etag ? { ETag: etag } : {}),
    },
  });
});

// ---------- STATIC ASSETS & SPA FALLBACK ----------

app.all('*', (c) => c.env.ASSETS.fetch(c.req.raw));

export default app;
