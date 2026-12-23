import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { Hono } from 'hono';
import { DEFAULT_CONFIG, SKILL_LEVELS } from '../../src/engine/constants.js';
import { create, result, sample, sim, start, verify } from '../../src/engine/tournamentEngine.js';
import { assignAthleteCodes, registerAthleteWorkflow } from '../../src/worker/athleteWorkflow.js';

const origin = new URL(process.env.ATHLETE_QA_ORIGIN ?? 'http://127.0.0.1:19176');
assert.equal(origin.hostname, '127.0.0.1', 'This test writes only to an isolated loopback environment.');
const username = process.env.ATHLETE_QA_USER;
const password = process.env.ATHLETE_QA_PASSWORD;
assert.ok(username && password, 'Set the isolated QA fixture credentials.');
const screenshots = new URL('../screenshots/athlete-workflow-pool/', import.meta.url);
const screenshot = name => fileURLToPath(new URL(name + '.png', screenshots));
await mkdir(screenshots, { recursive: true });

async function request(path, { token, method = 'GET', data, status = 200 } = {}) {
  const response = await fetch(new URL(path, origin), {
    method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
    ...(data === undefined ? {} : { body: JSON.stringify(data) }),
  });
  const result = await response.json();
  assert.equal(response.status, status, JSON.stringify(result).slice(0, 300));
  return result;
}

const credentials = { username, password };
const login = async () => (await request('/api/auth/login', { method: 'POST', data: credentials })).accessToken;
const tokenA = await login();
const tokenB = await login();
const nam = '/api/btc/athlete-workflow/nam';
const read = (path = nam, token = tokenA) => request(path, { token });
const post = (data, status = 200, token = tokenA, path = nam) => request(path, { token, method: 'POST', data, status });
const initial = await read();
assert.equal(initial.phase, 'NEW', 'Use a fresh QA database.');
const settings = { ...DEFAULT_CONFIG, format: 'fixed', courtIds: [1, 2, 3] };
await request(nam, { status: 401 });
await post({ action: 'open', version: initial.version }, 422);
await post({ action: 'draw', version: initial.version, approved: true }, 422);
await request('/api/btc/tournament', { method: 'PUT', token: tokenA, data: { events: { nam: { real: {} } } }, status: 409 });
await request('/api/btc/tournament', { method: 'PUT', token: tokenA, data: {
  events: {}, drafts: { nam: { cfg: settings, courtInput: '1, 2, 3' } },
} });
const player = (i, gender = 'nam') => ({
  id: randomUUID(), code: 'QA-' + i, name: i === 0 || i === 1 ? 'Đặng Văn An' : 'Vận động viên ' + i,
  gender, level: SKILL_LEVELS[(i * 5) % SKILL_LEVELS.length], note: '',
});
const poolPath = '/api/btc/athlete-workflow/pool';
const candidates = Array.from({ length: 64 }, (_, i) => player(i));
const roster = candidates.slice(0, 32);
const mixedRoster = [roster[0], ...Array.from({ length: 3 }, (_, i) => player(101 + i, i === 1 ? 'nam' : 'nữ'))];
const unknown = player(110, '');
const legacyDoc = {
  attendance: {},
  pool: { roster: [{ ...roster[0], level: '' }, { ...roster[1], level: '', levelCleared: true }] },
  events: { nam: { roster: [{ ...roster[0], level: 'Y' }, roster[1]], phase: 'CLOSED' } },
};
const legacyApp = new Hono();
registerAthleteWorkflow(legacyApp, async (_c, next) => next());
const legacyDB = { prepare: sql => ({ first: async () => sql.includes('FROM athlete_workflows')
  ? { version: 4, payload: JSON.stringify(legacyDoc) } : null }) };
const legacyResponse = await legacyApp.request(poolPath, undefined, { DB: legacyDB });
assert.equal(legacyResponse.status, 200);
const recoveredPool = await legacyResponse.json();
assert.deepEqual(recoveredPool.roster.map(row => row.code), ['V001', 'V002']);
assert.deepEqual(recoveredPool.events.find(event => event.eventId === 'nam').roster.map(row => row.code), ['V001', 'V002']);
assert.deepEqual(recoveredPool.roster.map(row => row.level), [roster[0].level, '']);
assert.deepEqual(recoveredPool.events.find(event => event.eventId === 'nam').roster.map(row => row.level),
  [roster[0].level, '']);
console.log('PASS: Legacy level recovered by athlete ID; explicit blank stays blank even with a locked registration.');
const numberFixture = { pool: { roster: [{ ...roster[0], level: '' }, { ...roster[1], level: 'A' }] },
  events: { nam: { roster: roster.slice(0, 2) } } };
assignAthleteCodes(numberFixture);
assert.deepEqual(numberFixture.pool.roster.map(row => row.code), ['V002', 'V001']);
numberFixture.pool.roster.reverse();
assignAthleteCodes(numberFixture);
assert.deepEqual(numberFixture.pool.roster.map(row => row.code), ['V001', 'V002']);
numberFixture.pool.roster[0].level = 'F';
numberFixture.pool.roster[1].level = 'B';
assignAthleteCodes(numberFixture);
assert.deepEqual(numberFixture.events.nam.roster.map(row => row.code), ['V001', 'V002']);
const fullRoster = Array.from({ length: 1024 }, (_, index) => player(index + 200));
const full = { pool: { roster: fullRoster.slice(0, 256) }, events: {
  nam: { roster: fullRoster.slice(256, 512) },
  'nữ': { roster: fullRoster.slice(512, 768) },
  mixed: { roster: fullRoster.slice(768) },
} };
assignAthleteCodes(full);
const allCodes = Object.values(full.athleteCodes);
assert.equal(new Set(allCodes).size, fullRoster.length);
assert.ok(allCodes.every(code => /^V\d{3,4}$/.test(code)));
console.log('PASS: Rank-based codes preserve linked IDs and fit five characters even with 1,024 legacy profiles.');
await post({ action: 'save', version: initial.version, roster: [] }, 422);
await post({ action: 'save', version: initial.version, roster: [{ ...roster[0], level: 'invalid' }] }, 422);
await post({ action: 'save', version: initial.version, roster: [roster[0], roster[0]] }, 422);
await post({ action: 'save', version: initial.version, roster }, 422);
let state = await post({ action: 'save', version: initial.version,
  roster: [...candidates, ...mixedRoster.slice(1), unknown].map((p, index) => ({ ...p, paid: index !== 0 })) },
200, tokenA, poolPath);
const rejectedPayment = await post({ action: 'save', version: state.version, roster: [{ ...roster[0], paid: true }] }, 422);
assert.match(rejectedPayment.error, /chuyển khoản/);
assert.ok(state.roster.every(p => p.paid === false));
const payments = { action: 'savePayments', version: state.version, changes: state.roster.map(p => ({ id: p.id, paid: true })) };
await post(payments, 422);
state = await post(payments, 200, tokenA, poolPath);
assert.ok((await read(poolPath)).roster.every(p => p.paid === true));
await post({ action: 'save', version: state.version, roster: [{ ...unknown, gender: 'nam' }] }, 422);
await post({ action: 'save', version: state.version, roster: [{ ...mixedRoster[1], gender: 'nam' }] }, 422);
for (const count of [16, 44, 64, 32]) {
  const input = candidates.slice(0, count);
  state = await post({ action: 'save', version: state.version, roster: input });
  assert.deepEqual(state.roster.map(p => p.id), input.map(p => p.id));
}
assert.equal(state.roster[0].name, state.roster[1].name);
const mixedPath = '/api/btc/athlete-workflow/mixed';
const shared = roster[0];
state = await post({ action: 'save', version: state.version, roster: mixedRoster }, 200, tokenA, mixedPath);
assert.equal(state.roster[0].code, state.events.find(event => event.eventId === 'nam').roster[0].code);
const poolBefore = await read(poolPath);
const cleared = await post({ action: 'save', version: state.version, roster,
  levelEdits: [{ id: shared.id, level: '' }], poolRosterVersion: poolBefore.rosterVersion });
assert.equal((await read(mixedPath)).roster[0].level, '');
assert.equal(cleared.poolRoster.find(row => row.id === shared.id).level, '');
const restore = { action: 'save', version: cleared.version, roster,
  levelEdits: [{ id: shared.id, level: shared.level }], poolRosterVersion: poolBefore.rosterVersion };
await post(restore, 422);
state = await post({ ...restore, poolRosterVersion: cleared.poolRosterVersion });
assert.equal((await read(mixedPath)).roster[0].level, shared.level);
assert.equal((await read(poolPath)).roster.find(row => row.id === shared.id).level, shared.level);
console.log('PASS: Shared levels synchronize across event and pool reads; stale pool edits are rejected.');
await post({ action: 'draw', version: state.version, approved: true }, 422);
state = await post({ action: 'open', version: state.version });
await post({ action: 'close', version: state.version }, 422);
const version = state.version;
state = await post({ action: 'attendance', version, id: roster[0].id, status: 'PRESENT' });
assert.equal((await read(nam, tokenB)).roster[0].attendance.status, 'PRESENT');
await post({ action: 'attendance', version, id: roster[0].id, status: 'ABSENT' }, 409, tokenB);
const repeated = await post({ action: 'attendance', version: state.version, id: roster[0].id, status: 'PRESENT' });
assert.equal(repeated.version, state.version);
state = await post({ action: 'attendance', version: state.version, id: roster[0].id, status: 'PENDING' });
state = await post({ action: 'save', version: state.version, roster: [...roster, candidates[32]] });
assert.equal(state.roster.at(-1).attendance.status, 'PENDING');
state = await post({ action: 'save', version: state.version, roster });
for (const [index, athlete] of roster.slice(0, 28).entries()) {
  state = await post({ action: 'attendance', version: state.version, id: athlete.id, status: 'PRESENT' }, 200,
    index % 2 ? tokenA : tokenB);
}
state = await post({ action: 'absentAll', version: state.version });
assert.equal(state.roster.filter(p => p.attendance.status === 'ABSENT').length, 4);
await post({ action: 'draw', version: state.version, approved: true }, 422);
state = await post({ action: 'close', version: state.version });
const firstSnapshot = state.snapshot.version;
await post({ action: 'attendance', version: state.version, id: roster[0].id, status: 'PENDING' }, 422);
state = await post({ action: 'reopen', version: state.version });
assert.equal(state.snapshot, null);
await post({ action: 'draw', version: firstSnapshot, approved: true }, 409);
state = await post({ action: 'close', version: state.version });
assert.notEqual(state.snapshot.version, firstSnapshot);
const browser = await chromium.launch({ executablePath: process.env.ATHLETE_QA_CHROME });
try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 950 } });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', err => errors.push(err.message));
  await page.goto(origin.href);
  await page.locator('input[type=text]').first().fill(username);
  await page.locator('input[type=password]').fill(password);
  await page.getByRole('button', { name: 'Đăng nhập BTC' }).click();
  const nav = (name) => page.locator('#nav').getByRole('button', { name });
  await nav(/^Bốc thăm/).click();
  await page.getByText('Xem 28 VĐV đủ điều kiện theo điểm danh').waitFor();
  await page.getByRole('checkbox', { name: /Xác nhận cấu hình/ }).check();
  assert.equal(await page.getByRole('button', { name: 'Xác nhận tiến hành bốc thăm', exact: true }).isEnabled(), true);
  assert.equal(await page.getByRole('button', { name: 'Bốc thăm', exact: true }).isDisabled(), true);
  await page.screenshot({ path: screenshot('draw-ready') });
  await nav('Đôi nam nữ').click();
  await page.getByText('Bốc thăm · Đôi nam nữ').waitFor();
  const drawButton = page.getByRole('button', { name: 'Bốc thăm', exact: true });
  assert.equal(await drawButton.isDisabled(), true);
  await page.screenshot({ path: screenshot('draw-locked') });
  await nav(/^Quản lý VĐV/).click();
  await page.getByText('Đã kết nối máy chủ', { exact: true }).waitFor();
  const mixed = '/api/btc/athlete-workflow/mixed';
  const cross = await read(mixed);
  assert.equal(cross.roster[0].attendance.status, 'PRESENT');
  await page.getByText('Đã lưu vào D1', { exact: true }).waitFor();
  await page.screenshot({ path: screenshot('roster') });
  await nav(/^Điểm danh VĐV/).click();
  await page.getByRole('button', { name: 'Mở điểm danh' }).click();
  await page.getByRole('button', { name: 'Xác nhận có mặt', exact: true }).first().waitFor();
  await page.getByLabel('Tên, mã hoặc STT').fill('Dang Van An');
  assert.equal(await page.locator('.workflow-player').count(), 1);
  await page.getByRole('button', { name: 'Dạng danh sách' }).click();
  assert.equal(await page.locator('.workflow-list .workflow-player').count(), 1);
  await page.getByLabel('Tên, mã hoặc STT').fill('');
  await page.getByRole('button', { name: 'Dạng thẻ' }).click();
  await page.screenshot({ path: screenshot('attendance-desktop') });
  for (const width of [1920, 1440, 1280, 1024, 768, 390, 360]) {
    await page.setViewportSize({ width, height: 850 });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, 'Horizontal overflow at ' + width);
    assert.ok((await page.getByRole('button', { name: 'Xác nhận có mặt', exact: true }).first().boundingBox()).height >= 44);
  }
  await page.screenshot({ path: screenshot('attendance-mobile'), fullPage: true });
  let failedWrites = 0;
  await page.route('**/api/btc/athlete-workflow/*', async route => {
    if (route.request().method() !== 'POST') return route.continue();
    failedWrites++;
    return route.fulfill({ status: 503, json: { error: 'QA: D1 từ chối ghi' } });
  });
  await page.getByRole('button', { name: 'Xác nhận có mặt', exact: true }).first().click();
  await page.getByText('QA: D1 từ chối ghi', { exact: true }).waitFor();
  assert.equal(failedWrites, 1);
  assert.equal(await page.locator('.workflow-player.present').count(), 1);
  await page.unroute('**/api/btc/athlete-workflow/*');
  const phone = context.request;
  const fromOtherDevice = await read(mixed, tokenB);
  await post({ action: 'attendance', version: fromOtherDevice.version, id: mixedRoster[1].id, status: 'PRESENT' }, 200, tokenB, mixed);
  await page.locator('.workflow-player.present').nth(1).waitFor();
  await context.setOffline(true);
  await page.getByText(/Chưa kết nối máy chủ/).waitFor();
  await context.setOffline(false);
  await page.getByText('Đã kết nối máy chủ', { exact: true }).waitFor();
  await page.reload();
  await nav('Đôi nam nữ').click();
  await nav(/^Điểm danh VĐV/).click();
  await page.locator('.workflow-player.present').nth(1).waitFor();
  assert.equal((await phone.get(new URL('/viewer', origin).href)).ok(), true);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}

state = await read();
const payload = { action: 'draw', version: state.version, approved: true, settings };
const concurrent = [tokenA, tokenB].map(token => fetch(new URL(nam, origin), {
  method: 'POST', headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
  body: JSON.stringify(payload),
}));
const requests = await Promise.all(concurrent);
assert.deepEqual(requests.map(response => response.status).sort(), [200, 409]);
const drawn = await requests.find(response => response.ok).json();
assert.deepEqual(drawn.drawRecord.state.players.map(p => p.athleteId), roster.slice(0, 28).map(p => p.id));
assert.equal(drawn.drawRecord.state.c.n, 14);
await post({ action: 'save', version: drawn.version, roster }, 422);
const profileState = await read(poolPath);
const newLevel = SKILL_LEVELS.find(level => level !== shared.level);
await post({ action: 'save', version: profileState.version, roster: profileState.roster
  .map(player => player.id === shared.id ? { ...player, level: newLevel } : player) }, 200, tokenA, poolPath);
const updatedDrawn = await read();
assert.equal(updatedDrawn.roster[0].level, newLevel);
assert.equal(updatedDrawn.snapshot.present[0].level, shared.level);
assert.equal((await read(mixedPath)).roster[0].level, newLevel);
const official = await request('/api/btc/tournament', { token: tokenA });
assert.equal(official.data.events.nam.real.state.players.length, 28);
await request('/api/live', { token: tokenA, method: 'PUT', data: { events: {} } });
assert.equal((await request('/api/live')).events.nam.players.length, 28);
const audit = await request(nam + '/audit', { token: tokenA });
assert.equal(audit.history.filter(row => row.operation.action === 'draw').length, 1);
assert.equal(audit.history.find(row => row.operation.action === 'absentAll').operation.changes.length, 4);
const operations = structuredClone(official.data);
const played = operations.events.nam.real.state;
const courtQueue = played.matches.filter(match => match.court === 1).sort((a, b) => a.start - b.start);
assert.ok(courtQueue.length >= 2);
const [completed, live] = courtQueue;
start(played, completed.id);
result(played, completed.id, 0, '21-19');
start(played, live.id, { sets: 1, target: 21, cap: 25 });
live.liveScores = [8, 7];
await request('/api/btc/tournament', { token: tokenA, method: 'PUT', data: operations });
const courtVersion = (await read(poolPath)).version;
const plan = { ids: [2, 3, 11, 12], allocations: { nam: [2, 3, 11], mixed: [12] } };
await post({ action: 'saveCourts', version: courtVersion,
  courtPlan: { ...plan, allocations: { nam: [], mixed: [12] } } }, 422, tokenA, poolPath);
const courtsBrowser = await chromium.launch({ executablePath: process.env.ATHLETE_QA_CHROME });
let changedCourts;
try {
  const page = await courtsBrowser.newPage();
  await page.goto(origin.href);
  await page.locator('input[type=text]').first().fill(username);
  await page.locator('input[type=password]').fill(password);
  await page.getByRole('button', { name: 'Đăng nhập BTC' }).click();
  await page.locator('#nav').getByRole('button', { name: 'Thiết lập' }).click();
  const panel = page.getByRole('region', { name: 'Phân bổ sân theo nội dung' });
  const men = panel.getByRole('group', { name: /^Đôi nam ·/ });
  await men.getByRole('checkbox', { name: 'Sân 1', exact: true }).waitFor();
  await panel.getByLabel('Danh sách sân chung').fill('2, 3, 11, 12');
  await men.getByRole('checkbox', { name: /Sân 1 · Bỏ chọn/ }).click();
  assert.equal(await men.getByRole('checkbox', { name: /Sân 1 · Bỏ chọn/ }).count(), 0);
  await men.getByRole('checkbox', { name: 'Sân 11', exact: true }).check();
  await panel.getByRole('group', { name: 'Đôi nam nữ', exact: true }).getByRole('checkbox', { name: 'Sân 12', exact: true }).check();
  const saved = page.waitForResponse(response => response.url().includes('/api/btc/athlete-workflow/')
    && response.request().method() === 'POST' && response.ok());
  const publication = page.waitForResponse(response => response.url().endsWith('/api/live')
    && response.request().method() === 'PUT' && response.ok());
  await panel.getByRole('button', { name: 'Lưu phân bổ sân' }).click();
  changedCourts = await (await saved).json();
  await publication;
  await men.getByRole('checkbox', { name: 'Sân 2', exact: true }).uncheck();
  await men.getByRole('checkbox', { name: 'Sân 3', exact: true }).uncheck();
  const reduced = page.waitForResponse(response => response.url().includes('/api/btc/athlete-workflow/')
    && response.request().method() === 'POST' && response.ok());
  const republished = page.waitForResponse(response => response.url().endsWith('/api/live')
    && response.request().method() === 'PUT' && response.ok());
  await panel.getByRole('button', { name: 'Lưu phân bổ sân' }).click();
  assert.deepEqual((await (await reduced).json()).courtPlan.allocations.nam, [11]);
  await republished;
  await page.locator('#nav').getByRole('button', { name: 'Lịch sân' }).click();
  await page.locator('#nav').getByRole('button', { name: 'Thiết lập' }).click();
  assert.equal(await men.getByRole('checkbox', { name: 'Sân 11', exact: true }).isChecked(), true);
  assert.equal(await men.getByRole('checkbox', { name: 'Sân 2', exact: true }).isChecked(), false);
} finally {
  await courtsBrowser.close();
}
assert.deepEqual(changedCourts.courtPlan.allocations.nam, [11, 2, 3]);
const moved = (await request('/api/btc/tournament', { token: tokenA })).data.events.nam.real.state;
assert.deepEqual(moved.c.courtIds, [11]);
assert.equal(moved.matches[completed.id - 1].playedCourt, 1);
assert.equal(moved.matches[completed.id - 1].score, '21-19');
assert.deepEqual(moved.matches[live.id - 1].liveScores, [8, 7]);
assert.equal(moved.matches[live.id - 1].startedAt, live.startedAt);
assert.deepEqual(moved.matches.map(match => [match.id, match.teams]), played.matches.map(match => [match.id, match.teams]));
assert.equal(moved.matches[live.id - 1].start, live.start);
verify(moved);
await post({ action: 'saveCourts', version: courtVersion, courtPlan: plan }, 409, tokenB, poolPath);
await request('/api/btc/tournament', { token: tokenA, method: 'PUT', data: operations, status: 409 });
const newLive = (await request('/api/live')).events.nam.matches;
assert.equal(newLive.find(match => match.id === completed.id).court, 1);
assert.equal(newLive.find(match => match.id === live.id).court, 11);
console.log('PASS: changed an in-use court after draw, preserved the completed court and live points, protected stale writes, and published current courts.');
const deletePath = '/api/btc/tournament/delete';
const deletion = (password, status = 200) => request(deletePath, {
  token: tokenA, method: 'POST', data: { eventId: 'nam', password }, status,
});
await deletion('incorrect-fixture-password', 403);
assert.equal((await read()).hasReal, true);
const poolBeforeDelete = (await read(poolPath)).roster;
const mixedBeforeDelete = (await read(mixedPath)).roster;
const archived = await deletion(password);
assert.match(archived.archiveId, /^archive\/[0-9a-f-]{36}$/);
const clearedEvent = await read();
assert.equal(clearedEvent.hasReal, false);
assert.equal(clearedEvent.phase, 'NEW');
assert.deepEqual(clearedEvent.roster, []);
assert.deepEqual((await read(poolPath)).roster, poolBeforeDelete);
assert.deepEqual((await read(mixedPath)).roster, mixedBeforeDelete);
assert.deepEqual((await request(nam + '/audit', { token: tokenA })).history, []);
assert.equal((await request('/api/live')).events.nam, undefined);
assert.equal((await deletion(password)).archiveId, null);
console.log('PASS: Protected archive-and-reset; selected event cleared, shared pool and mixed event kept, Viewer updated, retry safe.');
for (const mode of ['nam', 'mixed', 'nữ']) {
  for (const n of [16, 22, 32]) {
    const config = { ...DEFAULT_CONFIG, n, mode };
    const test = create(config, sample(config), true);
    while (sim(test)) { /* Run to completion with the existing engine. */ }
    assert.equal(test.phase, 'DONE');
    assert.ok(test.podium);
    verify(test);
  }
}
console.log('PASS: protected Worker API, local D1 and audit, concurrency, browser widths 360–1920, offline/reload, canonical publication, 9 full Engine regressions.');
