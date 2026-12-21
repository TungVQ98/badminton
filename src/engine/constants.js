export const SKILL_LEVELS = ['F', 'E', 'D', 'C', 'B', 'A'];
const LEGACY_SKILL_LEVELS = { Y: 'F', 'Y+': 'E', TBY: 'D', 'TB-': 'C', TB: 'B', 'TB+': 'A' };
export const normalizeSkillLevel = level => Object.hasOwn(LEGACY_SKILL_LEVELS, level) ? LEGACY_SKILL_LEVELS[level] : level;

export const DEFAULT_CONFIG = {
  n: 16,
  format: 'rotate',
  pairing: 'draw',
  mode: 'nam',
  courts: 3,
  mins: 10,
  rest: 5,
  draw: 3,
  budget: 300,
  seed: 824,
  contents: 1,
  medalBestOf: 1,
};

export const EVENT_NAMES = {
  nam: 'Đôi nam',
  mixed: 'Đôi nam nữ',
  'nữ': 'Đôi nữ',
};

export const FUNCTION_PAGES = [
  ['run', 'Vận hành'],
  ['overview', 'Sơ đồ toàn giải'],
  ['graph', 'Cây thi đấu'],
  ['courts', 'Lịch sân'],
  ['setup', 'Thiết lập'],
  ['athletes', 'Quản lý VĐV'],
  ['pool', 'Danh sách VĐV chung'],
  ['payments', 'Lệ phí'],
  ['attendance', 'Điểm danh VĐV'],
  ['draw', 'Bốc thăm'],
  ['export', 'Dữ liệu'],
];

export const CONFIG_FIELD_LABELS = {
  n: 'Số đội',
  courts: 'Số sân',
  mins: 'Phút mỗi trận',
  rest: 'Phút nghỉ',
  draw: 'Phút bốc thăm',
  budget: 'Phút thuê sân',
  seed: 'Seed giả lập',
};

export const GUIDE_LABELS = {
  'A · WW': 'A — Toàn thắng (WW)',
  'B · WL': 'B — Thắng rồi thua (WL)',
  'C · LW': 'C — Thua rồi thắng (LW)',
  'D · LL': 'D — Toàn thua (LL)',
  E: 'E — Tranh vé từ nhánh trên',
  F: 'F — Phân nhánh giữa',
  G: 'G — Tranh vé từ nhánh dưới',
  H: 'H — Tranh suất đi tiếp',
  I: 'I — Giành quyền đấu lượt cuối',
  J: 'J — Tranh vé cuối',
};

export const DEST_LABELS = {
  Q: 'khóa vé',
  X: 'bị loại',
  CHAMPION: 'giải nhất',
  RUNNER_UP: 'giải nhì',
  THIRD_PLACE: 'giải ba',
  FOURTH_PLACE: 'hạng tư',
};

export const RANK_LABELS = {
  CHAMPION: 'Giải nhất',
  RUNNER_UP: 'Giải nhì',
  THIRD_PLACE: 'Giải ba',
  FOURTH_PLACE: 'Hạng tư',
};

export const PODIUM_RANKS = [
  ['CHAMPION', '🥇 Giải nhất'],
  ['RUNNER_UP', '🥈 Giải nhì'],
  ['THIRD_PLACE', '🥉 Giải ba'],
  ['FOURTH_PLACE', 'Hạng tư'],
];

export const ROUND_KIND_LABELS = {
  'round-robin': 'Vòng tròn một lượt',
  adaptive: 'Vòng phân nhánh',
  'double-triangle': 'Hai cụm 16 đội',
  playin: 'Sơ loại',
  short: 'Vòng rút gọn',
  eight: 'Vòng 8 đội',
  triangle: 'Vòng chuẩn',
  medal: 'Tranh giải',
  knockout: 'Loại trực tiếp',
  'knockout-final': 'Chung kết',
};

export const LIVE_URL = 'https://vq-badminton.tungnove1998.chatgpt.site';

export const STORAGE_KEYS = {
  PAGE: 'vq-badminton-page',
  NAV_HIGHLIGHT: 'vq-badminton-highlight',
  EVENT: 'vq-badminton-event',
  LIVE_OUTBOX: 'badminton-v11-live-outbox',
  LIVE_SESSION: 'badminton-v11-live-session',
  stateKey: (mode, eventId) => `badminton_v10_${mode}${eventId ? `_${eventId}` : ''}`,
  courtSettingsKey: (eventId) => `badminton_v11_courts_${eventId}`,
  draftKey: (eventId) => `vq-badminton-draft_${eventId}`,
};
