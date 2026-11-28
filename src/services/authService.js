const TOKEN_STORAGE_KEY = 'vq-btc-access-token';

let accessToken = '';
try {
  accessToken = sessionStorage.getItem(TOKEN_STORAGE_KEY) ?? '';
} catch {}

export function getAccessToken() {
  return accessToken;
}

export function setAccessToken(token) {
  accessToken = token || '';
  try {
    if (accessToken) sessionStorage.setItem(TOKEN_STORAGE_KEY, accessToken);
    else sessionStorage.removeItem(TOKEN_STORAGE_KEY);
  } catch {}
}

export async function refreshSession() {
  const res = await fetch('/api/auth/refresh', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: '{}',
  });
  if (!res.ok) {
    setAccessToken('');
    return null;
  }
  const data = await res.json();
  if (data?.accessToken) setAccessToken(data.accessToken);
  return data;
}

export async function authFetch(url, options = {}, retry = true) {
  const headers = new Headers(options.headers || {});
  if (accessToken && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${accessToken}`);
  }
  const res = await fetch(url, {
    ...options,
    headers,
    credentials: 'include',
  });
  if (res.status === 401 && retry) {
    const refreshed = await refreshSession();
    if (refreshed?.accessToken) {
      return authFetch(url, options, false);
    }
  }
  return res;
}

export async function login(username, password) {
  const res = await fetch('/api/auth/login', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error || 'Đăng nhập thất bại.');
  }
  if (data?.accessToken) setAccessToken(data.accessToken);
  return data;
}

export async function getMe() {
  const res = await authFetch('/api/me', { cache: 'no-store' });
  if (!res.ok) return null;
  const data = await res.json().catch(() => null);
  return data?.user ?? null;
}

export async function logout() {
  try {
    await authFetch('/api/auth/logout', { method: 'POST' }, false);
  } finally {
    setAccessToken('');
  }
}

export async function saveBtcTournamentRemote(payload) {
  const res = await authFetch('/api/btc/tournament', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data?.error || 'Không thể lưu dữ liệu BTC lên máy chủ.');
  }
  return res.json();
}

export async function loadBtcTournamentRemote() {
  const res = await authFetch('/api/btc/tournament', { cache: 'no-store' });
  if (!res.ok) return null;
  const data = await res.json().catch(() => null);
  return data?.data ?? null;
}

export async function deleteBtcTournamentRemote(eventId, password) {
  const res = await authFetch('/api/btc/tournament/delete', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ eventId, password }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error || 'Không thể xoá giải đấu.');
  }
  return data;
}
