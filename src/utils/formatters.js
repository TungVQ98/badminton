import { DEST_LABELS, GUIDE_LABELS, RANK_LABELS } from '../engine/constants.js';

export function courtNumber(state, index) {
  if (typeof index === 'object') return index.playedCourt ?? courtNumber(state, index.court);
  return state?.c?.courtIds?.[index - 1] ?? index;
}

export function groupLabel(nodes, node) {
  let index = (node.pool ? nodes.filter((n) => n.pool === node.pool) : nodes).indexOf(node) + 1;
  let letters = '';
  while (index > 0) {
    index--;
    letters = String.fromCharCode(65 + (index % 26)) + letters;
    index = Math.floor(index / 26);
  }
  return (node.pool ? `Cụm ${node.pool} · ` : '') + `Bảng ${letters}`;
}

export function matchGroup(state, match) {
  const index = match.roundId ?? Number(/^V(\d+)-/.exec(match.nodeId)?.[1]);
  const nodes = state?.rounds?.[index - 1]?.nodes ?? [];
  const node = nodes.find((n) => n.nodeId === match.nodeId);
  return node ? `Vòng ${index} · ${groupLabel(nodes, node)}` : '';
}

export function nodeTitle(node, nodes) {
  return `${groupLabel(nodes, node)} · ${(GUIDE_LABELS[node.label] ?? node.label).replace(/^[A-Z] — /, '')}`;
}

export function roundName(roundPlan, index) {
  return `Vòng ${index}${roundPlan.kind === 'playin' ? ' · Sơ loại' : roundPlan.kind === 'medal' ? ' · Tranh giải' : ''}`;
}

export function roundDrawName(round) {
  return `Vòng ${round.index}${round.plan.kind === 'medal' ? ' · Tranh giải' : ''}`;
}

export function destLabel(code) {
  return DEST_LABELS[code] || code;
}

export function rankLabel(code) {
  return RANK_LABELS[code];
}

export function parseCourtIds(courtInput) {
  return courtInput.trim()
    ? courtInput
        .trim()
        .split(/[\s,;]+/)
        .map((value) => (/^\d+$/.test(value) ? Number(value) : NaN))
    : undefined;
}

export function padTeamId(id) {
  return `Đ${String(id).padStart(2, '0')}`;
}

export function downloadTextFile(filename, content) {
  const a = document.createElement('a');
  const url = URL.createObjectURL(new Blob([content]));
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 500);
}

export function buildMatchesCsv(state) {
  const header = '\ufeffTrận,Vòng,Lượt,Nhánh,Sân,Bắt đầu,Kết thúc,Đội 1,Đội 2,Đội thắng\n';
  const rows = state.matches.map((m) =>
    [m.id, m.roundId, m.layer, m.nodeId, courtNumber(state, m), m.start, m.end, ...m.teams, m.winner === null ? '' : m.teams[m.winner]].join(',')
  );
  return header + rows.join('\n');
}
