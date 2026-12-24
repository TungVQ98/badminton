import { DEFAULT_CONFIG, EVENT_NAMES, SKILL_LEVELS, normalizeSkillLevel } from '../engine/constants.js';
import { changeCourtAllocation, create, parse, TournamentGraph, verify } from '../engine/tournamentEngine.js';

const pending = { status: 'PENDING', checkedInAt: null, note: '' };
const emptyEvent = () => ({ roster: [], rosterVersion: 0, phase: 'NEW', snapshot: null, title: '', date: '' });
const empty = () => ({ events: {}, attendance: {} });
const requireCondition = (condition, message) => {
  if (!condition) throw new Error(message);
};
export const existingReal = (data, id) => (data?.events ?? data)?.[id]?.real;
const entries = roster => roster.map(({ name, gender, level }) => [name, gender, level]);
const physicalCourts = config => config?.courtIds ?? Array.from({ length: config?.courts ?? 0 }, (_, i) => i + 1);

function validateCourtPlan(plan, tournament) {
  const ids = plan?.ids;
  const validIds = values => Array.isArray(values) && values.every(id => Number.isSafeInteger(id) && id > 0)
    && new Set(values).size === values.length;
  requireCondition(validIds(ids) && ids.length >= 1 && ids.length <= 32, 'Nhập từ 1 đến 32 số hiệu sân nguyên dương, không trùng.');
  requireCondition(plan.allocations && typeof plan.allocations === 'object'
    && Object.keys(plan.allocations).every(id => Object.hasOwn(EVENT_NAMES, id)), 'Phân bổ sân không hợp lệ.');
  const occupied = new Set();
  const allocations = Object.fromEntries(Object.keys(EVENT_NAMES).map(id => {
    const selected = plan.allocations[id] ?? [];
    requireCondition(validIds(selected) && selected.every(court => ids.includes(court)), 'Chỉ chọn sân trong danh sách sân chung.');
    for (const court of selected) {
      requireCondition(!occupied.has(court), `Sân ${court} đã được chọn cho nội dung khác.`);
      occupied.add(court);
    }
    const active = existingReal(tournament, id)?.state;
    if (!active) return [id, selected];
    const previous = physicalCourts(active.c);
    const liveCount = active.matches.filter(match => match.live && match.winner === null).length;
    requireCondition(selected.length >= Math.max(1, liveCount),
      `Chọn ít nhất ${Math.max(1, liveCount)} sân cho ${EVENT_NAMES[id]}.`);
    if (selected.length !== previous.length) return [id, selected];
    const replacements = selected.filter(court => !previous.includes(court));
    return [id, previous.map(court => selected.includes(court) ? court : replacements.shift())];
  }));
  return { ids, allocations };
}

function replaceTournamentCourts(tournament, plan) {
  let changed = false;
  for (const eventId of Object.keys(EVENT_NAMES)) {
    const record = existingReal(tournament, eventId);
    if (!record?.state) continue;
    const old = physicalCourts(record.state.c);
    const ids = plan.allocations[eventId];
    if (ids.length === old.length && ids.every((court, index) => court === old[index])) continue;
    changeCourtAllocation(record.state, ids);
    if (record.undo) {
      try {
        changeCourtAllocation(record.undo, ids);
      } catch {
        // The old undo state can have more live matches than the new allocation supports.
        record.undo = null;
      }
    }
    changed = true;
  }
  return changed;
}

export function drawEligibility(event, settings = {}) {
  const roster = event.snapshot?.present ?? [];
  const assigned = event.courtPlan?.allocations[event.eventId];
  const cfg = {
    ...DEFAULT_CONFIG,
    ...Object.fromEntries(Object.keys(DEFAULT_CONFIG).filter(key => Object.hasOwn(settings, key))
      .map(key => [key, settings[key]])),
    courtIds: assigned ?? settings.courtIds,
    mode: event.eventId,
    n: roster.length / 2,
    contents: 1,
  };
  if (event.eventId === 'nữ') cfg.format = 'round-robin';
  if (assigned) cfg.courts = assigned.length;
  const checks = {
    saved: event.rosterVersion > 0,
    resolved: event.roster.length > 0 && event.roster.every(player => player.attendance.status !== 'PENDING'),
    closed: event.phase === 'CLOSED' && event.snapshot?.rosterVersion === event.rosterVersion,
    count: false,
    levels: roster.length > 0 && roster.every(player => SKILL_LEVELS.includes(player.level)),
    gender: roster.length > 0 && roster.every(player => ['nam', 'nữ'].includes(player.gender)) && (event.eventId === 'mixed'
      ? roster.filter(player => player.gender === 'nam').length === cfg.n
      : roster.every(player => player.gender === event.eventId)),
    courts: !assigned || assigned.length > 0,
  };
  let error = '';
  if (checks.closed) {
    try {
      requireCondition(checks.courts, 'Hãy phân sân cho nội dung này trong Thiết lập trước khi bốc thăm.');
      requireCondition(Number.isInteger(cfg.n), 'Số VĐV có mặt phải là số chẵn.');
      requireCondition(['fixed', 'rotate', 'round-robin'].includes(cfg.format) && ['draw', 'registered'].includes(cfg.pairing),
        'Thể thức hoặc cách ghép cặp không hợp lệ.');
      TournamentGraph.plan(cfg);
      checks.count = true;
      const overlap = physicalCourts(cfg).find(court => event.otherCourts?.includes(court));
      if (overlap !== undefined) checks.courts = false;
      requireCondition(checks.courts, `Sân ${overlap} đã được dùng cho nội dung khác. Hãy phân sân riêng trong Thiết lập.`);
      requireCondition(checks.levels && roster.every(player => player.gender), 'Cần bổ sung giới tính và trình độ cho VĐV có mặt trước khi bốc thăm.');
      parse(entries(roster), cfg);
      if (['fixed', 'round-robin'].includes(cfg.format) && cfg.pairing === 'registered') {
        const eligible = new Set(roster.map(player => player.id));
        requireCondition(event.roster.length % 2 === 0 && event.roster.every((player, index) =>
          eligible.has(player.id) === eligible.has(event.roster[index ^ 1].id)),
        'Có cặp đăng ký chỉ có một VĐV có mặt hoặc chưa đủ hai người.');
      }
    } catch (err) {
      error = err.message;
    }
  }
  return { cfg, checks, error, ready: !event.hasReal && !error && Object.values(checks).every(Boolean) };
}

function view(doc, eventId, tournament) {
  if (eventId === 'pool') return { ...emptyEvent(), ...doc.pool, eventId, hasReal: false, courtPlan: doc.courtPlan ?? null };
  const event = doc.events[eventId] ?? emptyEvent();
  const hasReal = Boolean(existingReal(tournament, eventId));
  const profiles = new Map((doc.pool?.roster ?? []).map(player => [player.id, player]));
  return { ...event, eventId, hasReal,
    courtPlan: doc.courtPlan ?? null,
    activeCourts: physicalCourts(existingReal(tournament, eventId)?.state?.c),
    liveCourtCount: existingReal(tournament, eventId)?.state?.matches.filter(match => match.live && match.winner === null).length ?? 0,
    otherCourts: Object.keys(EVENT_NAMES).filter(id => id !== eventId)
      .flatMap(id => physicalCourts(existingReal(tournament, id)?.state?.c)),
    roster: event.roster.map(player => {
      const profile = profiles.get(player.id);
      return {
        ...player,
        name: profile?.name ?? player.name,
        level: profile?.level ?? player.level,
        attendance: doc.attendance[player.id] ?? pending,
      };
    }) };
}

export function recoverSharedLevels(doc) {
  const normalize = row => ({ ...row, level: normalizeSkillLevel(row.level) });
  for (const event of Object.values(doc.events)) {
    event.roster = event.roster.map(normalize);
    if (event.snapshot) event.snapshot.present = event.snapshot.present.map(normalize);
  }
  if (!doc.pool) return;
  doc.pool.roster = doc.pool.roster.map(normalize);
  // Old registrations could store their own level. Only recover a value when they agree by ID.
  const registrations = new Map();
  for (const event of Object.values(doc.events)) {
    for (const player of event.roster) {
      if (!SKILL_LEVELS.includes(player.level)) continue;
      if (!registrations.has(player.id)) registrations.set(player.id, new Set());
      registrations.get(player.id).add(player.level);
    }
  }
  doc.pool.roster = doc.pool.roster.map(profile => {
    const levels = registrations.get(profile.id);
    if (profile.level || profile.levelCleared || levels?.size !== 1) return profile;
    return { ...profile, level: levels.values().next().value };
  });
}

export function assignAthleteCodes(doc) {
  // Use the shared profile when linked, and keep UUIDs as the registration keys.
  const profiles = new Map((doc.pool?.roster ?? []).map(player => [player.id, player]));
  for (const eventId of Object.keys(EVENT_NAMES)) {
    for (const player of doc.events[eventId]?.roster ?? []) {
      if (!profiles.has(player.id)) profiles.set(player.id, player);
    }
  }
  const names = new Intl.Collator('vi', { sensitivity: 'accent' });
  const ranked = [...profiles.values()].sort((a, b) =>
    SKILL_LEVELS.indexOf(b.level) - SKILL_LEVELS.indexOf(a.level)
    || names.compare(a.name, b.name) || a.id.localeCompare(b.id));
  const codes = Object.fromEntries(ranked.map((player, index) => [
    player.id, 'V' + String(index + 1).padStart(3, '0'),
  ]));
  doc.athleteCodes = codes;
  const assign = player => {
    const code = codes[player.id] ?? player.code;
    return player.code === code ? player : { ...player, code };
  };
  if (doc.pool) doc.pool.roster = doc.pool.roster.map(assign);
  for (const eventId of Object.keys(EVENT_NAMES)) {
    const event = doc.events[eventId];
    if (!event) continue;
    event.roster = event.roster.map(assign);
    if (event.snapshot) event.snapshot.present = event.snapshot.present.map(assign);
  }
}

function validatedRoster(raw, eventId, doc) {
  requireCondition(Array.isArray(raw) && raw.length > 0 && raw.length <= 256, 'Danh sách phải có từ 1 đến 256 VĐV.');
  const ids = new Set();
  return raw.map(player => {
    requireCondition(player && typeof player === 'object', 'Dòng VĐV không hợp lệ.');
    const { id, gender = '' } = player;
    const level = normalizeSkillLevel(player.level ?? '');
    const name = typeof player.name === 'string' ? player.name.trim() : '';
    const note = typeof player.note === 'string' ? player.note.trim() : '';
    requireCondition(typeof id === 'string' && /^[0-9a-f-]{36}$/.test(id) && !ids.has(id), 'ID VĐV không hợp lệ hoặc bị trùng.');
    requireCondition(name.length > 0 && name.length <= 120, 'Họ tên VĐV không hợp lệ.');
    requireCondition(note.length <= 500 && (level === '' || SKILL_LEVELS.includes(level)), 'Trình độ hoặc ghi chú không hợp lệ.');
    requireCondition(gender === '' || ((gender === 'nam' || gender === 'nữ') && (['mixed', 'pool'].includes(eventId) || gender === eventId)), 'Giới tính không phù hợp.');
    const pooled = doc.pool?.roster.find(row => row.id === id);
    const registered = doc.events[eventId]?.roster.find(row => row.id === id);
    if (eventId !== 'pool' && !registered) {
      requireCondition(pooled, 'Thêm VĐV vào Danh sách VĐV chung trước khi đăng ký nội dung.');
      requireCondition(pooled.paid === true, 'Xác nhận VĐV đã chuyển khoản trong danh sách chung trước khi đăng ký.');
      requireCondition(pooled.gender && (eventId === 'mixed' || pooled.gender === eventId),
        'Bổ sung giới tính phù hợp trong Danh sách VĐV chung trước khi đăng ký.');
      requireCondition(gender === pooled.gender && name === pooled.name,
        'Thông tin VĐV đã đổi. Hãy chọn lại từ Danh sách VĐV chung.');
    }
    const code = doc.athleteCodes[id] ?? '';
    for (const [otherId, other] of Object.entries(doc.events)) {
      if (otherId === eventId) continue;
      const linked = other.roster.find(row => row.id === id);
      requireCondition(!linked || pooled || eventId === 'pool'
        || (linked.gender === gender && linked.name === name),
        'Thông tin VĐV liên kết không trùng khớp.');
    }
    ids.add(id);
    if (eventId === 'pool') {
      return { id, code, name, gender, level, note, paid: pooled?.paid === true,
        ...(!level && (pooled?.level || pooled?.levelCleared) ? { levelCleared: true } : {}) };
    }
    // Retain unresolved legacy values in storage until BTC assigns a shared level.
    const savedLevel = pooled?.level || pooled?.levelCleared ? pooled.level
      : pooled ? registered?.level ?? '' : level;
    return { id, code, name, gender, level: savedLevel, note };
  });
}

function saveSharedLevels(body, roster, pool, audit) {
  if (body.levelEdits === undefined) return;
  requireCondition(Array.isArray(body.levelEdits) && body.levelEdits.length <= roster.length, 'Danh sách sửa trình độ không hợp lệ.');
  if (!body.levelEdits.length) return;
  requireCondition(pool && body.poolRosterVersion === pool.rosterVersion,
    'Danh sách VĐV chung đã thay đổi. Hủy bản sửa và tải lại danh sách.');
  const levels = new Map();
  for (const edit of body.levelEdits) {
    const level = normalizeSkillLevel(edit?.level);
    requireCondition(edit && !levels.has(edit.id) && roster.some(player => player.id === edit.id)
      && pool.roster.some(player => player.id === edit.id) && (level === '' || SKILL_LEVELS.includes(level)),
    'Trình độ VĐV chung không hợp lệ.');
    levels.set(edit.id, level);
  }
  audit.levelChanges = [];
  pool.roster = pool.roster.map(player => {
    if (!levels.has(player.id) || levels.get(player.id) === player.level) return player;
    const level = levels.get(player.id);
    audit.levelChanges.push({ id: player.id, before: player.level, after: level });
    return { ...player, level, levelCleared: level === '' };
  });
  if (audit.levelChanges.length) pool.rosterVersion++;
}

export function registerAthleteWorkflow(app, authenticate) {
  const url = '/api/btc/athlete-workflow/:eventId';
  app.on(['GET', 'POST'], url, authenticate, async c => {
    const eventId = c.req.param('eventId');
    const isPool = eventId === 'pool';
    if (!isPool && !Object.hasOwn(EVENT_NAMES, eventId)) return c.json({ error: 'Nội dung không hợp lệ.' }, 404);
    c.header('Cache-Control', 'no-store');
    const db = c.env.DB;
    try {
      const row = await db.prepare("SELECT version, payload FROM athlete_workflows WHERE tournament_id = 'default'").first();
      const tournamentRow = await db.prepare("SELECT payload, updated_at FROM tournaments WHERE id = 'default'").first();
      const tournament = JSON.parse(tournamentRow?.payload ?? 'null');
      const doc = row ? JSON.parse(row.payload) : empty();
      recoverSharedLevels(doc);
      assignAthleteCodes(doc);
      const version = row?.version ?? 0;
      const current = view(doc, eventId, tournament);
      const response = () => ({
        poolRoster: doc.pool?.roster ?? [],
        poolRosterVersion: doc.pool?.rosterVersion ?? 0,
        events: Object.keys(EVENT_NAMES).map(id => view(doc, id, tournament)),
        legacyRoster: tournament?.drafts?.[eventId]?.roster ?? [],
        ...(isPool ? { legacyRosters: Object.fromEntries(Object.keys(EVENT_NAMES)
          .map(id => [id, tournament?.drafts?.[id]?.roster ?? []])) } : {}),
      });
      if (c.req.method === 'GET') return c.json({ version, ...current, ...response() });
      let body;
      try { body = await c.req.json(); } catch { return c.json({ error: 'JSON không hợp lệ.' }, 400); }
      if (!body || body.version !== version) return c.json({ error: 'Dữ liệu đã thay đổi. Thử lại sau khi đồng bộ.' }, 409);
      const event = isPool ? (doc.pool ??= emptyEvent()) : (doc.events[eventId] ??= emptyEvent());
      const now = Date.now();
      const user = c.get('user').username;
      const audit = { action: body.action, eventId };
      let drawRecord = null;
      let courtUpdate = null;
      try {
        requireCondition(!isPool || ['save', 'saveCourts', 'savePayments'].includes(body.action), 'Danh sách chung chỉ dùng để quản lý hồ sơ VĐV.');
        requireCondition(body.action === 'saveCourts' || (!current.hasReal && event.phase !== 'DRAWN'), 'Nội dung đã có kết quả bốc thăm.');
        switch (body.action) {
          case 'savePayments': {
            requireCondition(isPool && Array.isArray(body.changes) && body.changes.length > 0
              && body.changes.length <= event.roster.length, 'Danh sách đối soát không hợp lệ.');
            const byId = new Map(event.roster.map(player => [player.id, player]));
            const updates = new Map();
            for (const change of body.changes) {
              requireCondition(change && byId.has(change.id) && !updates.has(change.id)
                && typeof change.paid === 'boolean', 'Xác nhận chuyển khoản không hợp lệ.');
              updates.set(change.id, change.paid);
            }
            event.roster = event.roster.map(player => updates.has(player.id)
              ? { ...player, paid: updates.get(player.id) } : player);
            event.rosterVersion++;
            audit.payments = body.changes.map(({ id, paid }) => ({ id, paid }));
            break;
          }
          case 'saveCourts':
            doc.courtPlan = validateCourtPlan(body.courtPlan, tournament);
            if (replaceTournamentCourts(tournament, doc.courtPlan)) {
              audit.courtChangeId = crypto.randomUUID();
              courtUpdate = { data: tournament, updatedAt: Math.max(now, (tournamentRow?.updated_at ?? 0) + 1) };
            }
            break;
          case 'save': {
            requireCondition(event.phase !== 'CLOSED', 'Mở lại điểm danh trước khi sửa danh sách.');
            const roster = validatedRoster(body.roster, eventId, doc);
            const previousPool = doc.pool?.roster ?? [];
            if (!isPool) saveSharedLevels(body, roster, doc.pool, audit);
            event.roster = roster;
            if (isPool) recoverSharedLevels(doc);
            const sharedLevels = new Map([...previousPool, ...(doc.pool?.roster ?? [])]
              .filter(player => player.level || player.levelCleared)
              .map(player => [player.id, player.level]));
            for (const [id, linked] of Object.entries(doc.events)) {
              if (!['NEW', 'OPEN'].includes(linked.phase) || existingReal(tournament, id)) continue;
              linked.roster = linked.roster.map(player => ({
                ...player, level: sharedLevels.get(player.id) ?? player.level,
              }));
            }
            assignAthleteCodes(doc);
            if (typeof body.title === 'string') event.title = body.title.trim().slice(0, 120);
            if (typeof body.date === 'string') {
              requireCondition(!body.date || (/^\d{4}-\d{2}-\d{2}$/.test(body.date)
                && Number.isFinite(Date.parse(body.date)) && new Date(body.date).toISOString().startsWith(body.date)),
              'Ngày tổ chức không hợp lệ.');
              event.date = body.date;
            }
            event.rosterVersion++;
            break;
          }
          case 'open':
            requireCondition(event.phase === 'NEW' && event.rosterVersion > 0, 'Cần lưu danh sách trước khi điểm danh.');
            event.phase = 'OPEN';
            break;
          case 'attendance':
          case 'importAttendance':
          case 'absentAll': {
            requireCondition(event.phase === 'OPEN', 'Điểm danh chưa mở hoặc đã khóa.');
            const bulk = body.action === 'absentAll';
            const importing = body.action === 'importAttendance';
            const status = bulk ? 'ABSENT' : importing ? 'PRESENT' : body.status;
            requireCondition(['PENDING', 'PRESENT', 'ABSENT'].includes(status), 'Trạng thái không hợp lệ.');
            const affected = importing ? current.roster.filter(player => Array.isArray(body.ids)
              && body.ids.includes(player.id) && player.attendance.status === 'PENDING')
              : bulk ? current.roster.filter(player => player.attendance.status === 'PENDING')
              : current.roster.filter(player => player.id === body.id);
            requireCondition(affected.length > 0, 'Không có VĐV phù hợp để điểm danh.');
            audit.changes = [];
            for (const player of affected) {
              const before = player.attendance;
              if (before.status === status) continue;
              requireCondition(before.status === 'PENDING' || status === 'PENDING', 'Hoàn tác trạng thái trước khi thay đổi.');
              requireCondition(!Object.values(doc.events).some(other => ['CLOSED', 'DRAWN'].includes(other.phase)
                && other.roster.some(item => item.id === player.id)), 'VĐV đã nằm trong một nội dung bị khóa.');
              const after = { status, checkedInAt: status === 'PRESENT' ? now : null,
                note: typeof body.note === 'string' ? body.note.trim().slice(0, 500) : '', updatedAt: now, updatedBy: user };
              doc.attendance[player.id] = after;
              audit.changes.push({ id: player.id, before, after });
            }
            if (!audit.changes.length) return c.json({ version, ...current, ...response() });
            break;
          }
          case 'close':
            requireCondition(event.phase === 'OPEN' && current.roster.length &&
              current.roster.every(player => player.attendance.status !== 'PENDING'), 'Còn VĐV chưa điểm danh hoặc phiên chưa mở.');
            event.phase = 'CLOSED';
            event.snapshot = { rosterVersion: event.rosterVersion, version: version + 1, at: now, by: user,
              present: current.roster.filter(player => player.attendance.status === 'PRESENT') };
            break;
          case 'reopen':
            requireCondition(event.phase === 'CLOSED', 'Chỉ mở lại phiên đã chốt và chưa bốc thăm.');
            event.phase = 'OPEN';
            event.snapshot = null;
            break;
          case 'draw': {
            const result = drawEligibility(current, body.settings ?? {});
            requireCondition(result.ready, result.error || 'Chưa đủ điều kiện bốc thăm.');
            requireCondition(body.approved === true, 'BTC cần xác nhận cấu hình và danh sách bốc thăm.');
            // Official draws start with server randomness; the stored seed keeps replays reproducible.
            const seed = crypto.getRandomValues(new Uint32Array(1))[0];
            const state = create({ ...result.cfg, seed }, entries(current.snapshot.present), body.approved === true, false, true);
            state.drawAnnouncement = { at: now, ids: state.draws.map(draw => draw.drawId) };
            state.manualRotation = state.manualRoundDraw = state.manualMedalDraw = true;
            state.courtAllocationLocked = true;
            state.players.forEach((player, index) => { player.athleteId = current.snapshot.present[index].id; });
            verify(state);
            drawRecord = { state, undo: null };
            event.phase = 'DRAWN';
            event.drawVersion = current.snapshot.version;
            break;
          }
          default:
            throw new Error('Thao tác không hợp lệ.');
        }
      } catch (err) {
        return c.json({ error: err.message }, 422);
      }
      await db.prepare("INSERT OR IGNORE INTO athlete_workflows VALUES ('default', 0, ?, ?, ?, '{}', NULL, NULL)")
        .bind(JSON.stringify(empty()), now, user).run();
      const updateWorkflow = db.prepare(`UPDATE athlete_workflows
        SET version = version + 1, payload = ?, updated_at = ?, updated_by = ?, operation = ?, draw_event = ?, draw_record = ?
        WHERE tournament_id = 'default' AND version = ?
          AND (SELECT payload FROM tournaments WHERE id = 'default') IS ?`)
        .bind(JSON.stringify(doc), now, user, JSON.stringify(audit), drawRecord ? eventId : null,
          drawRecord ? JSON.stringify(drawRecord) : null, version, tournamentRow?.payload ?? null);
      const [result] = courtUpdate ? await db.batch([updateWorkflow, db.prepare(`UPDATE tournaments
        SET payload = ?, updated_at = ?, updated_by = ?
        WHERE id = 'default' AND EXISTS (
          SELECT 1 FROM athlete_workflows WHERE tournament_id = 'default' AND version = ?
            AND json_extract(operation, '$.courtChangeId') = ?
        )`).bind(JSON.stringify(courtUpdate.data), courtUpdate.updatedAt, user, version + 1, audit.courtChangeId)])
        : [await updateWorkflow.run()];
      if (!result.meta.changes) return c.json({ error: 'Dữ liệu đã thay đổi. Thử lại sau khi đồng bộ.' }, 409);
      if (drawRecord) return c.json({ version: version + 1, ...view(doc, eventId, { [eventId]: { real: drawRecord } }), drawRecord });
      return c.json({ version: version + 1, ...view(doc, eventId, tournament), ...response(), ...(courtUpdate ? { courtUpdate } : {}) });
    } catch {
      return c.json({ error: 'Không thể truy cập cơ sở dữ liệu điểm danh.' }, 503);
    }
  });
  app.get(url + '/audit', authenticate, async c => {
    const eventId = c.req.param('eventId');
    if (!Object.hasOwn(EVENT_NAMES, eventId)) return c.json({ error: 'Nội dung không hợp lệ.' }, 404);
    const rows = await c.env.DB.prepare(`SELECT version, updated_at, updated_by, operation FROM athlete_workflow_audit
      WHERE tournament_id = 'default' AND json_extract(operation, '$.eventId') = ?
      AND version > COALESCE((SELECT MAX(version) FROM athlete_workflow_audit
        WHERE tournament_id = 'default' AND json_extract(operation, '$.eventId') = ?
          AND json_extract(operation, '$.action') = 'archiveAndReset'), 0)
      ORDER BY version DESC LIMIT 100`)
      .bind(eventId, eventId).all();
    return c.json({ history: rows.results.map(row => ({ ...row, operation: JSON.parse(row.operation) })) });
  });
}
