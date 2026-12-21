import { DEFAULT_CONFIG, EVENT_NAMES, normalizeSkillLevel } from '../engine/constants.js';
import { cp, recoverRotations, verify } from '../engine/tournamentEngine.js';
import { parseCourtIds } from '../utils/formatters.js';

export function createEmptyRemoteState() {
  return {
    events: Object.fromEntries(Object.keys(EVENT_NAMES).map((id) => [id, { real: null, test: null }])),
    drafts: {},
    courtSettings: {},
  };
}

export function normalizeRemoteState(raw) {
  const base = createEmptyRemoteState();
  if (!raw || typeof raw !== 'object') return { state: base, loadNotice: '' };

  const eventsInput = raw.events && typeof raw.events === 'object' ? raw.events : raw;
  let loadNotice = '';

  for (const id of Object.keys(EVENT_NAMES)) {
    const bucket = eventsInput?.[id];
    if (!bucket || typeof bucket !== 'object') continue;
    for (const m of ['real', 'test']) {
      const saved = bucket[m];
      if (!saved?.state) continue;
      try {
        for (const state of [saved.state, saved.undo]) {
          for (const player of state?.players ?? []) player.skillLevel = normalizeSkillLevel(player.skillLevel);
        }
        verify(saved.state);
        if (m === 'real') {
          const recovered = cp(saved.state);
          if (recoverRotations(recovered)) {
            verify(recovered);
            saved.state = recovered;
          }
        }
        base.events[id][m] = saved;
      } catch (error) {
        loadNotice = `Không thể đọc dữ liệu ${id}/${m} · ${error.message}`;
      }
    }
  }

  if (raw.drafts && typeof raw.drafts === 'object') {
    base.drafts = raw.drafts;
  }
  if (raw.courtSettings && typeof raw.courtSettings === 'object') {
    base.courtSettings = raw.courtSettings;
  }

  return { state: base, loadNotice };
}

export function computeSetupForEvent(eventId, eventsMap, draftsMap, courtSettingsMap) {
  const eventBucket = eventsMap?.[eventId];
  const state = eventBucket?.real?.state ?? eventBucket?.test?.state ?? null;
  const draft = draftsMap?.[eventId] ?? null;
  const courts = courtSettingsMap?.[eventId] ?? null;

  const cfg = { ...DEFAULT_CONFIG, n: 0, ...state?.c, ...draft?.cfg, mode: eventId, contents: 1 };
  if (eventId === 'nữ') Object.assign(cfg, { format: 'round-robin', n: 6 });
  const roster = draft?.roster?.map(([name, gender, level]) => [name, gender, normalizeSkillLevel(level)])
    ?? state?.players?.map((p) => [p.name, p.gender, p.skillLevel]) ?? [];
  const approved = draft?.approved ?? false;
  const courtInput = draft?.courtInput ?? courts?.input ?? cfg.courtIds?.join(', ') ?? '';
  if (courts?.courts) cfg.courts = courts.courts;
  cfg.courtIds = parseCourtIds(courtInput);

  return { cfg, roster, approved, courtInput };
}
