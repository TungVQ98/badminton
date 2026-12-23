import { Hono } from 'hono';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import { signJwt, verifyJwt, verifyPassword } from './crypto.js';
import { assignAthleteCodes, existingReal, recoverSharedLevels, registerAthleteWorkflow } from './athleteWorkflow.js';
import { normalizeSkillLevel, EVENT_NAMES } from '../engine/constants.js';
import { finishRotationDraw } from '../engine/tournamentEngine.js';
import { buildEventsSnapshot } from '../services/liveSyncService.js';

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

async function requireOrganizer(c, next) {
  return requireAuth(c, async () => {
    if (c.get('user').role !== 'admin') {
      c.res = c.json({ error: 'Cần quyền BTC.' }, 403);
      return;
    }
    await next();
  });
}

registerAthleteWorkflow(app, requireOrganizer);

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

app.put('/api/btc/tournament', requireOrganizer, async (c) => {
  const body = await c.req.text();
  if (!body || body.length > 2250000) {
    return c.json({ error: 'Dữ liệu giải không hợp lệ hoặc vượt quá giới hạn.' }, 400);
  }
  let data;
  try { data = JSON.parse(body); } catch { return c.json({ error: 'JSON không hợp lệ.' }, 400); }
  if (!data || typeof data !== 'object' || Array.isArray(data)) return c.json({ error: 'Dữ liệu giải không hợp lệ.' }, 400);
  const previous = await c.env.DB.prepare("SELECT payload FROM tournaments WHERE id = 'default'").first();
  const previousData = JSON.parse(previous?.payload ?? 'null');
  const signature = record => {
    const state = record?.state;
    if (!state) return null;
    const first = state.draws?.[0];
    return [
      state.c?.mode, state.c?.n, state.c?.format, state.c?.pairing, state.c?.seed,
      state.players?.map(player => [player.playerId, player.athleteId, player.name, player.gender, normalizeSkillLevel(player.skillLevel)]),
      first,
      first?.newIds?.map(id => state.teams?.find(team => team.id === id)?.players),
    ];
  };
  for (const id of Object.keys(EVENT_NAMES)) {
    const before = existingReal(previousData, id);
    const after = existingReal(data, id);
    const previousRotation = before?.state?.rotationPending;
    const nextRotation = after?.state?.rotationPending;
    if (previousRotation) {
      const { nodeId, drawId } = previousRotation;
      const lineup = state => state?.draws?.find(draw => draw.drawId === drawId && draw.nodeId === nodeId)
        ?.newIds.map(teamId => state.teams[teamId - 1]?.players);
      if (JSON.stringify(lineup(before.state)) !== JSON.stringify(lineup(after?.state)) ||
          (nextRotation && JSON.stringify(nextRotation) !== JSON.stringify(previousRotation))) {
        return c.json({ error: 'Lượt đảo đồng đội đã quay. Hãy chốt các cặp đã công bố.' }, 409);
      }
      if (nextRotation && (after.state.drawAnnouncement?.ids[0] !== drawId ||
          after.state.matches.some(match => match.nodeId === nodeId && (match.live || match.winner !== null)))) {
        return c.json({ error: 'Chờ chốt lượt đảo đồng đội trước khi bắt đầu trận.' }, 409);
      }
      if (!nextRotation) {
        try {
          finishRotationDraw(before.state, drawId);
        } catch (error) {
          return c.json({ error: error.message }, 409);
        }
      }
    } else if (after?.state?.draws?.some(draw => draw.kind === 'ROTATE' &&
        !before?.state?.draws?.some(old => old.nodeId === draw.nodeId) &&
        (nextRotation?.drawId !== draw.drawId || nextRotation.nodeId !== draw.nodeId))) {
      return c.json({ error: 'Hãy mở bảng chờ và xác nhận quay trước khi đảo đồng đội.' }, 409);
    }
    if (before?.state?.courtAllocationLocked && (!after?.state?.courtAllocationLocked ||
      JSON.stringify([before.state.c.courts, before.state.c.courtIds]) !==
      JSON.stringify([after.state.c?.courts, after.state.c?.courtIds]))) {
      return c.json({ error: 'Sân của nội dung đã được khóa sau bốc thăm.' }, 409);
    }
    if (Boolean(before) !== Boolean(after) || (after &&
      JSON.stringify(signature(before)) !== JSON.stringify(signature(after)))) {
      return c.json({ error: 'Danh sách giải thật chỉ được tạo qua quy trình bốc thăm đã chốt.' }, 409);
    }
  }
  const user = c.get('user');
  const now = Date.now();
  const result = await c.env.DB.prepare(
    `INSERT INTO tournaments (id, payload, updated_at, updated_by)
     SELECT 'default', ?, ?, ? WHERE (SELECT payload FROM tournaments WHERE id = 'default') IS ?
     ON CONFLICT(id) DO UPDATE SET payload = excluded.payload, updated_at = excluded.updated_at, updated_by = excluded.updated_by`
  )
    .bind(body, now, user.username, previous?.payload ?? null)
    .run();
  if (!result.meta.changes) return c.json({ error: 'Dữ liệu giải đã đổi. Hãy đồng bộ lại.' }, 409);
  return c.json({ ok: true, updatedAt: now });
});

app.post('/api/btc/tournament/delete', requireOrganizer, async (c) => {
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
    const db = c.env.DB;
    const [row, workflow] = await Promise.all([
      db.prepare("SELECT payload FROM tournaments WHERE id = 'default'").first(),
      db.prepare("SELECT payload, version FROM athlete_workflows WHERE tournament_id = 'default'").first(),
    ]);
    const tournament = JSON.parse(row?.payload ?? 'null');
    const events = tournament?.events ?? tournament;
    const doc = JSON.parse(workflow?.payload ?? 'null');
    const registration = doc?.events?.[eventId];
    const real = events?.[eventId]?.real;
    let archiveId = null;
    if (real || registration?.rosterVersion) {
      archiveId = 'archive/' + crypto.randomUUID();
      const ids = new Set(registration?.roster.map(player => player.id) ?? []);
      const archive = {
        eventId, real: real ?? null, registration: registration ?? null,
        attendance: Object.fromEntries(Object.entries(doc?.attendance ?? {}).filter(([id]) => ids.has(id))),
        courts: doc?.courtPlan?.allocations[eventId] ?? null,
      };
      const statements = [db.prepare(`INSERT INTO tournaments (id, payload, updated_at, updated_by)
        SELECT ?, json_set(?, '$.audit', json((SELECT json_group_array(json_object(
          'version', version, 'at', updated_at, 'by', updated_by, 'operation', json(operation)
        )) FROM athlete_workflow_audit
        WHERE tournament_id = 'default' AND json_extract(operation, '$.eventId') = ?
          AND version > COALESCE((SELECT MAX(version) FROM athlete_workflow_audit
            WHERE tournament_id = 'default' AND json_extract(operation, '$.eventId') = ?
              AND json_extract(operation, '$.action') = 'archiveAndReset'), 0)
        ))), ?, ?
        WHERE (SELECT payload FROM tournaments WHERE id = 'default') IS ?
          AND (SELECT version FROM athlete_workflows WHERE tournament_id = 'default') IS ?`)
        .bind(archiveId, JSON.stringify(archive), eventId, eventId, now, sessionUser.username,
          row?.payload ?? null, workflow?.version ?? null)];
      if (real) {
        events[eventId].real = null;
        statements.push(db.prepare(`UPDATE tournaments SET payload = ?, updated_at = ?, updated_by = ?
          WHERE id = 'default' AND EXISTS (SELECT 1 FROM tournaments WHERE id = ?)`)
          .bind(JSON.stringify(tournament), now, sessionUser.username, archiveId));
      }
      if (registration) {
        recoverSharedLevels(doc);
        delete doc.events[eventId];
        assignAthleteCodes(doc);
        const remaining = new Set(Object.values(doc.events).flatMap(event => event.roster.map(player => player.id)));
        for (const id of ids) if (!remaining.has(id)) delete doc.attendance[id];
        if (doc.courtPlan) doc.courtPlan.allocations[eventId] = [];
        statements.push(db.prepare(`UPDATE athlete_workflows SET payload = ?, version = version + 1,
          updated_at = ?, updated_by = ?, operation = ?, draw_event = NULL, draw_record = NULL
          WHERE tournament_id = 'default' AND EXISTS (SELECT 1 FROM tournaments WHERE id = ?)`)
          .bind(JSON.stringify(doc), now, sessionUser.username,
            JSON.stringify({ action: 'archiveAndReset', eventId, archiveId }), archiveId));
      }
      const [saved] = await db.batch(statements);
      if (!saved.meta.changes) return c.json({ error: 'Dữ liệu giải đã thay đổi. Vui lòng đồng bộ lại.' }, 409);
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

    return c.json({ ok: true, eventId, archiveId, deletedAt: now });
  } catch (err) {
    return c.json({ error: err.message || 'Không thể xoá giải.' }, 500);
  }
});

app.put('/api/live', requireOrganizer, async (c) => {
  const row = await c.env.DB.prepare("SELECT payload FROM tournaments WHERE id = 'default'").first();
  const document = JSON.parse(row?.payload ?? 'null');
  const snapshot = buildEventsSnapshot(document?.events ?? document ?? {}, 'real');
  if (!snapshot) return c.json({ error: 'Chưa có giải thật để công bố.' }, 409);
  const body = JSON.stringify(snapshot);

  const etag = `"${crypto.randomUUID()}"`;
  await Promise.all([
    c.env.AUTH_KV.put(LIVE_KV_KEY, body),
    c.env.AUTH_KV.put(LIVE_ETAG_KEY, etag),
  ]);

  return c.json({ ok: true, etag }, 200);
});

// ---------- PUBLIC VIEWER ROUTE (NO AUTH REQUIRED) ----------

app.post('/api/btc/draw-ready', requireOrganizer, async (c) => {
  const body = await c.req.json().catch(() => null);
  if (!body || !Object.hasOwn(EVENT_NAMES, body.eventId) || !['initial', 'round', 'rotation'].includes(body.kind)) {
    return c.json({ error: 'Lượt bốc thăm không hợp lệ.' }, 400);
  }
  const ready = { id: crypto.randomUUID(), eventId: body.eventId, kind: body.kind, at: Date.now() };
  await c.env.DB.prepare(`
    INSERT INTO tournaments (id, payload, updated_at, updated_by) VALUES ('draw-ready', ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET payload = excluded.payload, updated_at = excluded.updated_at, updated_by = excluded.updated_by
  `).bind(JSON.stringify(ready), ready.at, c.get('user').username).run();
  return c.json(ready);
});

app.get('/api/live', async (c) => {
  const ifNoneMatch = c.req.header('If-None-Match') ?? '';
  const row = await c.env.DB.prepare(`
    WITH live AS (
      SELECT saved.payload, ready.payload AS draw_ready,
        '"d1-' || COALESCE(saved.updated_at, 'empty') || '-' || COALESCE(json_extract(ready.payload, '$.id'), 'idle') || '"' AS etag
      FROM (SELECT 1)
      LEFT JOIN tournaments saved ON saved.id = 'default'
      LEFT JOIN tournaments ready ON ready.id = 'draw-ready' AND ready.updated_at >= ?
    )
    SELECT etag, draw_ready, CASE WHEN etag <> ? THEN payload END AS payload FROM live
  `).bind(Date.now() - 120_000, ifNoneMatch).first();
  const etag = row.etag;
  if (ifNoneMatch === etag) {
    return new Response(null, { status: 304, headers: { ETag: etag, 'Cache-Control': 'no-store' } });
  }

  const document = JSON.parse(row?.payload ?? 'null');
  const snapshot = buildEventsSnapshot(document?.events ?? document ?? {}, 'real');
  const ready = JSON.parse(row.draw_ready ?? 'null');
  const drawnAt = ready && snapshot?.events[ready.eventId]?.drawAnnouncement?.at;
  const body = JSON.stringify(ready && !(drawnAt >= ready.at)
    ? { events: snapshot?.events ?? {}, drawReady: ready }
    : snapshot);
  return new Response(body, {
    status: 200,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ETag: etag,
    },
  });
});

// ---------- STATIC ASSETS & SPA FALLBACK ----------

app.all('*', (c) => c.env.ASSETS.fetch(c.req.raw));

export default app;
