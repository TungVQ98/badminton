import { DEFAULT_CONFIG, EVENT_NAMES, FUNCTION_PAGES, STORAGE_KEYS } from '../engine/constants.js';
import { cp, recoverRotations, verify } from '../engine/tournamentEngine.js';
import { parseCourtIds } from '../utils/formatters.js';

export function loadInitialEventData(isLiveViewer = false) {
  const eventData = Object.fromEntries(Object.keys(EVENT_NAMES).map((id) => [id, { real: null, test: null }]));
  let initialEventId = 'nam';
  let loadNotice = '';

  for (const m of ['real', 'test']) {
    try {
      const legacyRaw = localStorage.getItem(STORAGE_KEYS.stateKey(m));
      const legacy = legacyRaw ? JSON.parse(legacyRaw) : null;
      for (const id of Object.keys(EVENT_NAMES)) {
        const raw = localStorage.getItem(STORAGE_KEYS.stateKey(m, id));
        const saved = raw ? JSON.parse(raw) : legacy?.state?.c?.mode === id ? legacy : null;
        if (saved) {
          verify(saved.state);
          if (m === 'real' && !isLiveViewer) {
            const recovered = cp(saved.state);
            if (recoverRotations(recovered)) {
              verify(recovered);
              try {
                const backupKey = `${STORAGE_KEYS.stateKey(m, id)}_before_rotation_recovery`;
                if (localStorage.getItem(backupKey) === null) {
                  localStorage.setItem(backupKey, JSON.stringify(saved));
                }
                const updated = { ...saved, state: recovered };
                localStorage.setItem(STORAGE_KEYS.stateKey(m, id), JSON.stringify(updated));
                saved.state = recovered;
              } catch (error) {
                loadNotice = `Chưa lưu được bản khôi phục đảo cặp: ${error.message}`;
              }
            }
          }
          eventData[id][m] = saved;
        }
      }
      if (m === 'real' && legacy?.state?.c?.mode && Object.hasOwn(EVENT_NAMES, legacy.state.c.mode)) {
        initialEventId = legacy.state.c.mode;
      }
    } catch (error) {
      loadNotice = `Không thể đọc dữ liệu ${m} · ${error.message}`;
    }
  }

  try {
    const selected = localStorage.getItem(STORAGE_KEYS.EVENT);
    if (selected && Object.hasOwn(EVENT_NAMES, selected)) {
      initialEventId = selected;
    }
  } catch {}

  return { eventData, initialEventId, loadNotice };
}

export function restoreSavedPage() {
  try {
    const stored = localStorage.getItem(STORAGE_KEYS.PAGE);
    if (FUNCTION_PAGES.some(([id]) => id === stored)) return stored;
  } catch {}
  return 'run';
}

export function persistPage(page) {
  try {
    localStorage.setItem(STORAGE_KEYS.PAGE, page);
  } catch {}
}

export function persistEventId(eventId) {
  try {
    localStorage.setItem(STORAGE_KEYS.EVENT, eventId);
  } catch {}
}

export function loadSetupForEvent(eventId, eventBucket) {
  const state = eventBucket?.real?.state ?? eventBucket?.test?.state;
  let draft = null;
  let courts = null;
  try {
    const draftRaw = localStorage.getItem(STORAGE_KEYS.draftKey(eventId));
    draft = draftRaw ? JSON.parse(draftRaw) : null;
    const courtRaw = localStorage.getItem(STORAGE_KEYS.courtSettingsKey(eventId));
    courts = courtRaw ? JSON.parse(courtRaw) : !state ? JSON.parse(localStorage.getItem('badminton_v11_courts') || 'null') : null;
  } catch {}

  const cfg = { ...DEFAULT_CONFIG, n: 0, ...state?.c, ...draft?.cfg, mode: eventId, contents: 1 };
  const roster = draft?.roster ?? state?.players?.map((p) => [p.name, p.gender, p.skillLevel]) ?? [];
  const approved = draft?.approved ?? false;
  const courtInput = draft?.courtInput ?? courts?.input ?? cfg.courtIds?.join(', ') ?? '';
  if (courts) cfg.courts = courts.courts;
  cfg.courtIds = parseCourtIds(courtInput);

  return { cfg, roster, approved, courtInput };
}

export function persistDraft(eventId, draft) {
  try {
    localStorage.setItem(STORAGE_KEYS.draftKey(eventId), JSON.stringify(draft));
  } catch {}
}

export function persistTournamentState(mode, eventId, payload) {
  localStorage.setItem(STORAGE_KEYS.stateKey(mode, eventId), JSON.stringify(payload));
}

export function readPersistedState(mode, eventId) {
  const raw = localStorage.getItem(STORAGE_KEYS.stateKey(mode, eventId)) ?? localStorage.getItem(STORAGE_KEYS.stateKey(mode));
  return raw ? JSON.parse(raw) : null;
}

export function persistCourtSettings(eventId, courts, courtInput) {
  localStorage.setItem(STORAGE_KEYS.courtSettingsKey(eventId), JSON.stringify({ courts, input: courtInput }));
}

export function clearTournamentState(mode, eventId) {
  localStorage.removeItem(STORAGE_KEYS.stateKey(mode, eventId));
  localStorage.removeItem(`${STORAGE_KEYS.stateKey(mode, eventId)}_before_rotation_recovery`);
  const legacyRaw = localStorage.getItem(STORAGE_KEYS.stateKey(mode));
  if (legacyRaw) {
    try {
      const legacy = JSON.parse(legacyRaw);
      if (legacy?.state?.c?.mode === eventId) {
        localStorage.removeItem(STORAGE_KEYS.stateKey(mode));
      }
    } catch {}
  }
}
