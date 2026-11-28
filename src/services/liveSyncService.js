import { EVENT_NAMES, LIVE_URL, STORAGE_KEYS } from '../engine/constants.js';
import { courtNumber } from '../utils/formatters.js';
import { authFetch, getAccessToken } from './authService.js';

export function buildLiveSnapshot(state) {
  const { players, teams, rounds, matches, podium, plan } = state;
  return {
    players: players.map(({ playerId, name }) => ({ playerId, name })),
    teams: teams.map(({ players: ps }) => ({ players: ps })),
    rounds: rounds.map(({ index, plan: rPlan, nodes, Q, X, byes, entry, done, openingBranches, needsRule, resting, records, ruleReview }) => ({
      index,
      plan: rPlan,
      openingBranches,
      needsRule,
      resting,
      records,
      ruleReview,
      nodes: nodes.map((n) => (n.drawRequired && n.nodeStatus === 'PENDING' ? { ...n, incoming: [] } : n)),
      Q,
      X,
      byes,
      entry,
      done,
    })),
    matches: matches.map(({ id, nodeId, teams: ts, court, start, end, winner, live, score }) => ({
      id,
      nodeId,
      teams: ts,
      court: courtNumber(state, court),
      start,
      end,
      winner,
      live,
      score,
    })),
    podium,
    plan: { rounds: plan.rounds },
  };
}

export function buildEventsSnapshot(eventData, mode) {
  const events = {};
  for (const id of Object.keys(EVENT_NAMES)) {
    const state = eventData[id]?.[mode]?.state;
    if (state) events[id] = buildLiveSnapshot(state);
  }
  return Object.keys(events).length ? { events } : null;
}

export function readStoredLiveKey(localPublisher) {
  if (localPublisher) return 'local';
  try {
    return sessionStorage.getItem(STORAGE_KEYS.LIVE_SESSION) ?? '';
  } catch {
    return '';
  }
}

export function saveStoredLiveKey(value) {
  try {
    if (value) sessionStorage.setItem(STORAGE_KEYS.LIVE_SESSION, value);
    else sessionStorage.removeItem(STORAGE_KEYS.LIVE_SESSION);
  } catch {}
}

export function readPendingOutbox() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.LIVE_OUTBOX);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function savePendingOutbox(job) {
  try {
    if (job) localStorage.setItem(STORAGE_KEYS.LIVE_OUTBOX, JSON.stringify(job));
    else localStorage.removeItem(STORAGE_KEYS.LIVE_OUTBOX);
  } catch {}
}

export async function pushLiveJob({ job, liveKey, localPublisher }) {
  const options = { body: job.snapshot, signal: AbortSignal.timeout(10000) };
  let response;
  if (localPublisher) {
    response = await fetch('/admin/sync', { ...options, method: 'POST' });
  } else if (getAccessToken()) {
    response = await authFetch('/api/live', {
      ...options,
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
    });
  } else {
    response = await fetch(`${LIVE_URL}/api/live`, {
      ...options,
      method: 'PUT',
      headers: { Authorization: `Bearer ${liveKey}` },
    });
  }

  if (response.status === 403) {
    saveStoredLiveKey('');
    const err = new Error('Mã đồng bộ không hợp lệ. Chọn lại tệp mã đồng bộ.');
    err.code = 403;
    throw err;
  }
  if (!response.ok) throw new Error('Lỗi đồng bộ');
  return response;
}

export async function fetchPublisherStatus() {
  const response = await fetch('/admin/sync', { cache: 'no-store', signal: AbortSignal.timeout(2000) });
  if (!response.ok) throw new Error('Failed to fetch publisher status');
  return response.json();
}

export async function fetchLiveViewerPayload(etag = '') {
  const response = await fetch('/api/live', {
    headers: etag ? { 'If-None-Match': etag } : {},
    cache: 'no-store',
    signal: AbortSignal.timeout(9000),
  });
  if (response.status === 304) return { notModified: true, etag };
  if (!response.ok) throw new Error('Network error');
  const payload = await response.text();
  return {
    notModified: false,
    etag: response.headers.get('ETag') ?? '',
    payload,
  };
}
