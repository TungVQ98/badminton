import { SKILL_LEVELS, DEFAULT_CONFIG, PODIUM_RANKS, normalizeSkillLevel } from './constants.js';

export const L = SKILL_LEVELS;
export const D = DEFAULT_CONFIG;

export const ok = (v, m) => {
  if (!v) throw new Error(m);
};

export const cp = (x) => JSON.parse(JSON.stringify(x));
const sum = (a) => a.reduce((x, y) => x + y, 0);

function random(s) {
  s.seed = (Math.imul(s.seed, 1664525) + 1013904223) >>> 0;
  return s.seed / 4294967296;
}

function shuffle(a, s) {
  a = [...a];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random(s) * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function parse(raw, c) {
  const structured = Array.isArray(raw);
  const rows = structured ? raw : raw.trim().split(/\r?\n/).filter((x) => x.trim());
  const a = rows.map((r, id) => {
    let [name, g, l] = (structured ? r : r.split('|')).map((x) => String(x ?? '').trim());
    if (!structured && !l) {
      l = g;
      g = c.mode;
    }
    g = g?.toLowerCase();
    const skillLevel = normalizeSkillLevel(l?.toUpperCase());
    const skillPower = L.indexOf(skillLevel) + 1;
    ok(name && ['nam', 'nữ'].includes(g) && skillPower > 0, `VĐV số ${id + 1} cần đủ họ tên, giới tính và trình độ`);
    return {
      playerId: id,
      name,
      gender: g,
      skillLevel,
      skillPower,
      totalMatches: 0,
      totalWins: 0,
      totalLosses: 0,
      roundMatches: 0,
      status: 'REGISTERED',
      partnerHistory: [],
      opponentHistory: [],
      drawHistory: [],
      matchHistory: [],
    };
  });
  ok(a.length === 2 * c.n, `Cần đúng ${2 * c.n} VĐV; hiện có ${a.length}`);
  ok(
    c.mode === 'mixed' ? a.filter((p) => p.gender === 'nam').length === c.n : a.every((p) => p.gender === c.mode),
    'BLOCKED: danh sách chưa đủ cơ cấu giới tính'
  );
  return a;
}

export function sample(c, distribution = 'even') {
  const s = { seed: c.seed >>> 0 };
  return Array.from({ length: c.n * 2 }, (_, i) => {
    const r = random(s);
    const j =
      distribution === 'even'
        ? i % 6
        : Math.min(5, Math.floor(6 * (distribution === 'strong' ? Math.sqrt(r) : distribution === 'weak' ? r * r : r)));
    return `VĐV ${String(i + 1).padStart(2, '0')} | ${c.mode === 'mixed' ? (i % 2 ? 'nữ' : 'nam') : c.mode} | ${L[j]}`;
  }).join('\n');
}

export class TournamentGraph {
  static plan(c, legacy32 = false) {
    const fixed = c.format === 'fixed';
    const league = c.format === 'round-robin';
    ok(!league || (c.mode === 'nữ' && c.n === 6), 'Vòng tròn Đôi nữ cần đúng 12 VĐV (6 đội).');
    ok(Number.isInteger(c.n) && c.n >= (fixed ? 2 : 4) && c.n <= 128, `Nhập số VĐV chẵn từ ${fixed ? 4 : 8} đến 256.`);
    if (c.courtIds !== undefined) {
      ok(
        Array.isArray(c.courtIds) &&
          c.courtIds.length === c.courts &&
          c.courtIds.every((id) => Number.isSafeInteger(id) && id > 0) &&
          new Set(c.courtIds).size === c.courts,
        'Nhập đúng số lượng, số hiệu sân phải là số nguyên dương và không trùng.'
      );
    }
    for (const [k, a, b] of [
      ['courts', 1, 32],
      ['mins', 1, 180],
      ['rest', 0, 120],
      ['draw', 0, 120],
      ['budget', 1, 10000],
      ['contents', 1, 20],
      ['seed', 0, 4294967295],
    ]) {
      ok(Number.isInteger(c[k]) && c[k] >= a && c[k] <= b, `Cấu hình không hợp lệ: ${k}`);
    }
    ok(['nam', 'nữ', 'mixed'].includes(c.mode), 'Nội dung không hợp lệ');
    const medalBestOf = c.medalBestOf ?? 1;
    ok([1, 3, 5].includes(medalBestOf), 'Số trận vòng tranh giải phải là 1, 3 hoặc 5.');
    let n = c.n;
    const rounds = [];
    if (league) {
      rounds.push({ kind: 'round-robin', n, next: 0, matches: 15, max: 5 });
    } else if (fixed) {
      while (n > 1) {
        const next = n & (n - 1) ? 2 ** Math.floor(Math.log2(n)) : n / 2;
        rounds.push({
          kind: n === 2 ? 'knockout-final' : 'knockout',
          n,
          next: n === 2 ? 0 : next,
          matches: n - next,
          max: 1,
          automatic: 2 * next - n,
          opening: rounds.length === 0,
        });
        n = next;
      }
    } else {
      if (n === 32 && !legacy32) {
        rounds.push({ kind: 'double-triangle', n: 32, next: 16, matches: 72, max: 6 });
        n = 16;
      }
      while (!legacy32 && (n > 16 || n & (n - 1))) {
        const next = 2 ** Math.floor(Math.log2(n - 1));
        const odd = n % 2;
        rounds.push({ kind: 'adaptive', n, next, matches: 2 * n - next, max: 3, odd });
        n = next;
        if (n === 32) {
          rounds.push({ kind: 'double-triangle', n: 32, next: 16, matches: 72, max: 6 });
          n = 16;
        }
      }
      while (n > 16 || n & (n - 1)) {
        const next = n > 16 ? Math.max(16, Math.ceil(n / 2)) : 2 ** Math.floor(Math.log2(n));
        rounds.push({ kind: 'playin', n, next, matches: n - next, max: 1, automatic: 2 * next - n });
        n = next;
      }
      while (n > 4) {
        const k = n / 4;
        rounds.push({ kind: n === 8 ? 'short' : 'triangle', n, next: n / 2, matches: n === 8 ? 10 : n + k * (k + 1), max: n === 8 ? 3 : k + 2 });
        n /= 2;
      }
      rounds.push({ kind: 'medal', n: 4, next: 0, matches: 4, max: 2 });
    }
    const matches = sum(rounds.map((r) => r.matches));
    const max = sum(rounds.map((r) => r.max));
    return { rounds, matches, max, lower: Math.ceil((matches * c.contents) / c.courts) * c.mins };
  }

  static nodes(round, index) {
    if (round.kind === 'adaptive') {
      const count = 2 * (round.n - round.next);
      const make = (layer, branch, label, size, rotate = false) => ({
        nodeId: `V${index}-L${layer}-N${branch}`,
        roundId: index,
        layerIndex: layer,
        branchIndex: branch,
        label,
        expectedTeamCount: size,
        actualTeamCount: 0,
        drawRequired: rotate,
        drawStatus: 'PENDING',
        inputSources: [],
        matchIds: [],
        incoming: [],
        teamIds: [],
        nodeStatus: 'PENDING',
      });
      const nodes = [make(1, 1, 'Bốc thăm đầu vòng', round.n - round.odd, true), make(2, 1, 'Nhánh thắng và nhánh thua', round.n - round.odd)];
      if (round.odd) nodes.push(make(2, 2, 'Trận bù cho đội nghỉ', 2));
      for (let i = 0; i < count; i += 4) nodes.push(make(3, i / 4 + 1, `Tranh vé · Nhóm ${i / 4 + 1}`, Math.min(4, count - i), count - i >= 4));
      for (const node of nodes) {
        node.winnerDestination = node.layerIndex === 3 ? 'Q' : nodes[1].nodeId;
        node.loserDestination = node.layerIndex === 3 ? 'X' : nodes[1].nodeId;
      }
      return nodes;
    }
    if (round.kind === 'double-triangle') {
      const template = this.nodes({ kind: 'triangle', n: 16 }, index);
      return [1, 2].flatMap((pool) => {
        const id = (value) => (pool === 1 ? value : value.replace(/-N(\d+)$/, (_, n) => `-N${Number(n) + 20}`));
        return template.map((node) => ({
          ...node,
          pool,
          nodeId: id(node.nodeId),
          winnerDestination: id(node.winnerDestination),
          loserDestination: id(node.loserDestination),
          inputSources: node.inputSources.map((source) => ({ ...source, nodeId: id(source.nodeId) })),
          matchIds: [],
          incoming: [],
          teamIds: [],
        }));
      });
    }
    if (round.kind === 'round-robin' || round.kind.startsWith('knockout')) {
      const league = round.kind === 'round-robin';
      const final = round.kind === 'knockout-final';
      const label = final ? 'Chung kết' : round.automatic ? 'Sơ loại' : round.n === 4 ? 'Bán kết' : round.n === 8 ? 'Tứ kết' : `Vòng ${round.n} đội`;
      return [
        {
          nodeId: `V${index}-L1-N1`,
          roundId: index,
          layerIndex: 1,
          branchIndex: 1,
          label: league ? 'Vòng tròn một lượt' : label,
          inputSources: [],
          expectedTeamCount: league ? round.n : 2 * round.matches,
          actualTeamCount: 0,
          winnerDestination: league ? null : final ? 'CHAMPION' : 'Q',
          loserDestination: league ? null : final ? 'RUNNER_UP' : 'X',
          drawRequired: league || !!round.opening,
          drawStatus: 'PENDING',
          matchIds: [],
          nodeStatus: 'PENDING',
          incoming: [],
          teamIds: [],
        },
      ];
    }
    const r = round.n;
    const k = r / 4;
    const defs = [];
    const label = (layer, j) =>
      round.kind === 'playin'
        ? 'Sơ loại đã duyệt'
        : round.kind === 'medal'
          ? layer === 0
            ? 'Bán kết'
            : j === 0
              ? 'Chung kết'
              : 'Tranh hạng ba'
          : layer === 0
            ? 'Bốc thăm đầu vòng'
            : layer === 1
              ? j === 0
                ? 'Nhánh thắng'
                : 'Nhánh thua'
              : round.kind === 'eight'
                ? layer === 2
                  ? 'WL + LW · Đảo người'
                  : 'Chốt 2 vé · Giữ cặp'
                : round.kind === 'short'
                  ? 'Tranh vé WL + LW'
                  : layer === 2 && k === 4
                    ? ['A · WW', 'B · WL', 'C · LW', 'D · LL'][j]
                    : k === 4
                      ? ['EFG', 'HI', 'J'][layer - 3]?.[j] ?? ''
                      : `Nhóm ${j + 1}`;
    const counts =
      round.kind === 'playin'
        ? [1]
        : round.kind === 'medal'
          ? [1, 2]
          : round.kind === 'eight'
            ? [1, 2, 1, 1]
            : round.kind === 'short'
              ? [1, 2, 1]
              : [1, 2, ...Array.from({ length: k }, (_, i) => k - i)];
    const nodeId = (l, j) => `V${index}-L${l + 1}-N${j + 1}`;
    for (const [l, count] of counts.entries()) {
      for (let j = 0; j < count; j++) {
        let dest;
        if (round.kind === 'playin') dest = ['Q', 'X'];
        else if (round.kind === 'medal') dest = l === 0 ? [nodeId(1, 0), nodeId(1, 1)] : [j ? 'THIRD_PLACE' : 'CHAMPION', j ? 'FOURTH_PLACE' : 'RUNNER_UP'];
        else if (l === 0) dest = [nodeId(1, 0), nodeId(1, 1)];
        else if (l === 1) dest = ['short', 'eight'].includes(round.kind) ? (j === 0 ? ['Q', nodeId(2, 0)] : [nodeId(2, 0), 'X']) : [nodeId(2, 2 * j), nodeId(2, 2 * j + 1)];
        else if (round.kind === 'eight' && l === 2) dest = [nodeId(3, 0), nodeId(3, 0)];
        else dest = [j === 0 ? 'Q' : nodeId(l + 1, j - 1), j === count - 1 ? 'X' : nodeId(l + 1, j)];
        defs.push({
          nodeId: nodeId(l, j),
          roundId: index,
          layerIndex: l + 1,
          branchIndex: j + 1,
          label: label(l, j),
          inputSources: [],
          expectedTeamCount: round.kind === 'playin' ? 2 * round.matches : round.kind === 'medal' ? (l ? 2 : 4) : l === 0 ? r : l === 1 ? r / 2 : 4,
          actualTeamCount: 0,
          winnerDestination: dest[0],
          loserDestination: dest[1],
          drawRequired: l === 0 || (l >= 2 && l % 2 === 0),
          drawStatus: 'PENDING',
          matchIds: [],
          nodeStatus: 'PENDING',
          incoming: [],
          teamIds: [],
        });
      }
    }
    for (const d of defs) {
      for (const [res, id] of [
        ['W', d.winnerDestination],
        ['L', d.loserDestination],
      ]) {
        const target = defs.find((n) => n.nodeId === id);
        if (target) target.inputSources.push({ nodeId: d.nodeId, result: res });
      }
    }
    return defs;
  }
}

export const power = (s, t) => sum(t.map((i) => s.players[i].skillPower));
export const team = (s, id) => s.teams[id - 1];

function valid(s, a, b) {
  return s.c.mode === 'mixed' ? s.players[a].gender !== s.players[b].gender : s.players[a].gender === s.c.mode && s.players[b].gender === s.c.mode;
}

function score(s, ts) {
  const a = ts.map((t) => power(s, t));
  const avg = sum(a) / a.length;
  return [
    Math.max(...a) - Math.min(...a),
    sum(a.map((x) => (x - avg) ** 2)),
    sum(ts.map(([i, j]) => s.players[i].partnerHistory.filter((x) => x === j).length)),
  ];
}

export const pairingKey = (teams) =>
  teams
    .map((ps) => [...ps].sort((a, b) => a - b).join(','))
    .sort()
    .join('|');

function draw(s, ids, old, kind, node, avoid) {
  let best;
  let bs;
  let tried = 0;
  const blocked = old ? new Set(old.map((t) => [...t.players].sort((a, b) => a - b).join(','))) : new Set();
  const code = (a, b) => [Math.min(a, b), Math.max(a, b)].join(',');

  function consider(ts) {
    if (avoid && pairingKey(ts) === avoid) return;
    tried++;
    const a = score(s, ts);
    if (!bs || a.some((x, i) => x < bs[i] && a.slice(0, i).every((v, j) => v === bs[j]))) {
      best = ts;
      bs = a;
    }
  }

  if (old) {
    const search = (left, ts) => {
      if (!left.length) {
        consider(ts);
        return;
      }
      const [a, ...rest] = left;
      for (const [j, b] of rest.entries()) {
        if (valid(s, a, b) && !blocked.has(code(a, b))) {
          search(
            rest.filter((_, i) => i !== j),
            [...ts, [a, b]]
          );
        }
      }
    };
    search(shuffle(ids, s), []);
  } else if (['fixed', 'round-robin'].includes(s.c.format) && s.c.pairing === 'registered') {
    const pairs = Array.from({ length: ids.length / 2 }, (_, i) => ids.slice(2 * i, 2 * i + 2));
    ok(
      pairs.every(([a, b]) => valid(s, a, b)),
      'Mỗi cặp đăng ký phải có đúng cơ cấu giới tính của nội dung.'
    );
    consider(pairs);
  } else {
    for (let k = 0; k < 36; k++) {
      const a = shuffle(ids, s).sort((i, j) => s.players[i].skillPower - s.players[j].skillPower);
      if (s.c.mode === 'mixed') {
        const x = a.filter((i) => s.players[i].gender === 'nam');
        const y = a.filter((i) => s.players[i].gender === 'nữ').reverse();
        consider(x.map((i, j) => [i, y[j]]));
      } else {
        consider(a.slice(0, a.length / 2).map((i, j) => [i, a[a.length - 1 - j]]));
      }
    }
  }

  ok(best, 'BLOCKED: không tìm được cặp mới hợp lệ');
  const drawId = s.draws.length + 1;
  const newIds = best.map((ps) => {
    const t = { id: s.teams.length + 1, players: ps, games: 0, drawId, createdAt: s.matches.length, completedAt: null };
    s.teams.push(t);
    for (const [j, i] of ps.entries()) {
      const p = s.players[i];
      Object.assign(p, {
        currentTeamId: t.id,
        currentPairId: t.id,
        currentPartnerId: ps[1 - j],
        matchesWithCurrentPartner: 0,
        pairCreatedAt: t.createdAt,
        pairCompletedAt: null,
        lastDrawId: drawId,
      });
      p.partnerHistory.push(ps[1 - j]);
      p.drawHistory.push(drawId);
    }
    return t.id;
  });
  s.draws.push({ drawId, kind, nodeId: node.nodeId, roundId: node.roundId, old: old?.map((t) => t.id) ?? [], newIds, spread: bs[0], tried });
  return newIds;
}

function settle(s, r, node, id, dest) {
  const t = team(s, id);
  if (dest === 'Q' || dest === 'X') {
    const status = dest === 'Q' ? 'QUALIFIED' : 'ELIMINATED';
    r[dest].push({ id, layer: node.layerIndex, branch: node.label, games: t.games });
    for (const i of t.players) s.players[i].status = status;
    return;
  }
  if (['CHAMPION', 'RUNNER_UP', 'THIRD_PLACE', 'FOURTH_PLACE'].includes(dest)) {
    s.podium[dest] = id;
    for (const i of t.players) s.players[i].status = dest;
    return;
  }
  const to = r.nodes.find((n) => n.nodeId === dest);
  ok(to, 'Đích nhánh lỗi');
  to.incoming.push(id);
  for (const i of t.players) s.players[i].status = 'WAITING_BRANCH';
}

function schedule(s, node, a, b, ready, seriesInfo = null) {
  const people = [...team(s, a).players, ...team(s, b).players];
  const floor = Math.max(ready, ...people.map((i) => (s.lastEnd[i] === undefined ? 0 : s.lastEnd[i] + s.c.rest)));
  const starts = s.courts.map((windows) => {
    let t = floor;
    for (const w of windows) {
      if (t + s.c.mins <= w.start) break;
      if (t < w.end) t = w.end;
    }
    return t;
  });
  const start = Math.min(...starts);
  const j = starts.indexOf(start);
  const end = start + s.c.mins;
  const m = {
    id: s.matches.length + 1,
    nodeId: node.nodeId,
    roundId: node.roundId,
    layer: node.layerIndex,
    teams: [a, b],
    winner: null,
    start,
    end,
    court: j + 1,
    cycle: [team(s, a).games, team(s, b).games],
    totals: Object.fromEntries(people.map((i) => [i, s.players[i].totalMatches])),
    score: '',
    ...(seriesInfo ?? {}),
  };
  s.matches.push(m);
  s.courts[j].push({ start, end });
  s.courts[j].sort((x, y) => x.start - y.start);
  for (const i of people) {
    s.lastEnd[i] = end;
    Object.assign(s.players[i], { status: 'WAITING_MATCH', currentLayer: node.layerIndex, currentBranch: node.label });
  }
  node.matchIds.push(m.id);
}

function activate(s, r, node, ids = null, avoid) {
  const previous = node.inputSources.flatMap((u) => r.nodes.find((n) => n.nodeId === u.nodeId).matchIds.map((i) => s.matches[i - 1]));
  let ready = Math.max(r.start, node.readyAt ?? 0, ...previous.map((m) => m.end));
  let ts;
  if (ids) {
    ts = draw(
      s,
      ids,
      null,
      r.plan.kind === 'medal' ? 'FINAL' : s.c.format === 'fixed' && s.c.pairing === 'registered' ? 'REGISTERED' : 'ROUND',
      node
    );
    ready += s.c.draw;
    if (r.plan.kind === 'playin' || r.plan.kind.startsWith('knockout')) {
      const sorted = shuffle(ts, s);
      ts = sorted.slice(0, node.expectedTeamCount);
      for (const id of sorted.slice(node.expectedTeamCount)) {
        r.byes.push(id);
        settle(s, r, node, id, 'Q');
      }
    }
  } else {
    ts = [...node.incoming];
    if (!r.plan.kind.startsWith('knockout')) ts.sort((a, b) => a - b);
    ok(ts.length === node.expectedTeamCount, `Sai số đội đầu vào ${node.nodeId}`);
    if (node.drawRequired) {
      const old = ts.map((id) => team(s, id));
      ok(old.length === 4 && old.every((t) => t.games >= 2), 'Chu kỳ đảo người không hợp lệ');
      ts = draw(s, old.flatMap((t) => t.players), old, 'ROTATE', node, avoid);
      ready += s.c.draw;
    }
  }
  node.drawStatus = node.drawRequired ? 'DONE' : 'KEEP';
  node.actualTeamCount = ts.length;
  node.teamIds = ts;
  node.nodeStatus = 'OPEN';
  if (r.plan.kind === 'eight' && node.layerIndex === 4) {
    const prior = r.nodes.find((n) => n.layerIndex === 3).matchIds.map((id) => s.matches[id - 1]);
    prior.forEach((m, i) => {
      const other = prior[1 - i];
      schedule(s, node, m.teams[m.winner], other.teams[1 - other.winner], ready);
    });
    return;
  }
  if (!r.plan.kind.startsWith('knockout')) ts = shuffle(ts, s).sort((a, b) => power(s, team(s, a).players) - power(s, team(s, b).players));
  const bestOf = !r.scoring && r.plan.kind === 'medal' ? (r.bestOf ?? s.c.medalBestOf ?? 1) : 1;
  for (let j = 0; j < ts.length; j += 2) {
    const seriesInfo = bestOf > 1 ? { seriesId: `${node.nodeId}-S${j / 2 + 1}`, seriesGame: 1, bestOf } : null;
    schedule(s, node, ts[j], ts[j + 1], ready, seriesInfo);
  }
}

function adaptiveMatches(s, node, pairs, ready) {
  node.teamIds = pairs.flat();
  node.actualTeamCount = node.teamIds.length;
  node.nodeStatus = 'OPEN';
  node.drawStatus = node.drawRequired ? 'DONE' : 'KEEP';
  for (const [a, b] of pairs) schedule(s, node, a, b, ready);
}

function openAdaptive(s, r, ids) {
  const node = r.nodes[0];
  const teams = draw(s, ids, null, 'ROUND', node);
  const ordered = shuffle(teams, s);
  r.openingTeams = teams;
  r.ruleReview = !!s.requireCompetitionRules;
  r.resting = ordered.length % 2 ? ordered.pop() : null;
  ordered.sort((a, b) => power(s, team(s, a).players) - power(s, team(s, b).players));
  adaptiveMatches(
    s,
    node,
    Array.from({ length: ordered.length / 2 }, (_, i) => ordered.slice(2 * i, 2 * i + 2)),
    r.start + s.c.draw
  );
}

function advanceAdaptive(s, r, node, forceResolve = false) {
  const fixtures = node.matchIds.map((id) => s.matches[id - 1]);
  const ready = Math.max(...fixtures.map((m) => m.end));
  if (node.layerIndex === 1) {
    const branches = [0, 1].map((side) => fixtures.map((m) => m.teams[side ? 1 - m.winner : m.winner]));
    r.openingBranches = { winners: branches[0], losers: branches[1] };
    if (!forceResolve && s.requireCompetitionRules && (r.resting || branches[0].length % 2)) {
      r.needsRule = r.resting ? 'BTC cần chốt suất nghỉ và trận bù.' : 'BTC cần chốt cách xếp hai nhánh lẻ ở lượt 2.';
      return;
    }
    const ranks = branches.map((ids) => shuffle(ids, s));
    let extra = [];
    if (r.resting) {
      extra = ranks[0].length % 2 ? [ranks[0].pop(), ranks[1].pop()] : [ranks[0].pop(), ranks[0].pop()];
      r.makeup = [r.resting, extra[1]];
    } else if (ranks[0].length % 2) extra = [ranks[0].pop(), ranks[1].pop()];
    const pairs = ranks.flatMap((ids) => Array.from({ length: ids.length / 2 }, (_, i) => ids.slice(2 * i, 2 * i + 2)));
    if (extra.length) pairs.push(r.resting ? [r.resting, extra[0]] : extra);
    adaptiveMatches(s, r.nodes[1], pairs, ready);
    return;
  }
  if (r.makeup && node === r.nodes[1]) {
    adaptiveMatches(s, r.nodes[2], [r.makeup], ready);
    return;
  }
  const records = new Map(r.openingTeams.map((id) => [id, '']));
  for (const m of r.nodes.filter((n) => n.layerIndex < 3).flatMap((n) => n.matchIds).map((id) => s.matches[id - 1])) {
    m.teams.forEach((id, side) => records.set(id, records.get(id) + (m.winner === side ? 'W' : 'L')));
  }
  r.records = Object.fromEntries(records);
  if (!forceResolve && s.requireCompetitionRules) {
    for (const [id, record] of records) if (record.endsWith('LL')) settle(s, r, node, id, 'X');
    r.needsRule = 'BTC cần chốt vòng tính 3 điểm, ghép nhóm 3 × 3 và cách chốt vé sau khi loại LL.';
    return;
  }
  if (r.X.length) {
    for (const entry of r.X) {
      for (const pid of team(s, entry.id).players) {
        if (s.players[pid].status === 'ELIMINATED') s.players[pid].status = 'WAITING_BRANCH';
      }
    }
    r.X = [];
  }
  const ordered = shuffle(r.openingTeams, s).sort((a, b) => records.get(b).replaceAll('L', '').length - records.get(a).replaceAll('L', '').length);
  const early = 2 * r.plan.next - r.plan.n;
  for (const id of ordered.slice(0, early)) settle(s, r, node, id, 'Q');
  const remaining = ordered.slice(early);
  for (const group of r.nodes.filter((n) => n.layerIndex === 3)) {
    group.incoming = remaining.splice(0, group.expectedTeamCount);
    group.adaptiveReady = true;
    group.readyAt = ready;
    if (!s.manualRotation || !group.drawRequired) activate(s, r, group);
  }
}

export function resolveAdaptiveRule(s, roundIndex) {
  const r = s.rounds[roundIndex - 1];
  ok(r && r.plan.kind === 'adaptive' && r.needsRule, 'Vòng này không có quy tắc chờ BTC chốt.');
  delete r.needsRule;
  r.ruleReview = false;
  if (r.nodes[1].nodeStatus === 'PENDING') {
    advanceAdaptive(s, r, r.nodes[0], true);
  } else {
    const doneNode = r.nodes.findLast((n) => n.layerIndex === 2 && n.nodeStatus === 'DONE') ?? r.nodes[1];
    advanceAdaptive(s, r, doneNode, true);
  }
  s.resultLog?.push({ resolveRule: roundIndex });
}

function openRound(s, ids, qualifiers = null) {
  const index = s.rounds.length + 1;
  const plan = s.plan.rounds[index - 1];
  const r = {
    index,
    plan,
    nodes: TournamentGraph.nodes(plan, index),
    Q: [],
    X: [],
    byes: [],
    entry: ids,
    start: Math.max(0, ...s.matches.map((m) => m.end)),
    done: false,
  };
  s.rounds.push(r);
  s.phase = 'ACTIVE';
  for (const i of ids) {
    s.players[i].currentRound = index;
    s.players[i].roundMatches = 0;
    s.players[i].status = 'WAITING_DRAW';
  }
  if (plan.kind === 'round-robin') {
    const node = r.nodes[0];
    const teams = draw(s, ids, null, 'INITIAL', node);
    Object.assign(node, { teamIds: teams, actualTeamCount: teams.length, drawStatus: 'DONE', nodeStatus: 'OPEN' });
    const order = [...teams];
    for (let day = 0; day < teams.length - 1; day++) {
      for (let i = 0; i < teams.length / 2; i++) schedule(s, node, order[i], order.at(-1 - i), r.start);
      order.splice(1, 0, order.pop());
    }
  } else if (plan.kind === 'adaptive') openAdaptive(s, r, ids);
  else if (plan.kind === 'double-triangle') {
    const pools = [[], []];
    for (const gender of new Set(ids.map((id) => s.players[id].gender))) {
      const group = shuffle(
        ids.filter((id) => s.players[id].gender === gender),
        s
      );
      group.forEach((id, i) => pools[i % 2].push(id));
    }
    r.nodes.filter((node) => node.layerIndex === 1).forEach((node, i) => activate(s, r, node, pools[i]));
  } else if (qualifiers) {
    r.nodes[0].incoming = [...qualifiers];
    activate(s, r, r.nodes[0]);
  } else if (
    (s.manualRoundDraw && plan.n === 8 && (index === 2 || ['double-triangle', 'adaptive'].includes(s.plan.rounds[0].kind))) ||
    (s.manualMedalDraw && index > 1 && plan.kind === 'medal')
  ) {
    r.awaitingDraw = true;
  } else {
    activate(s, r, r.nodes[0], ids);
  }
}

export function create(c, raw, approved = false, legacy32 = false, requireCompetitionRules = false) {
  const plan = TournamentGraph.plan(c, legacy32);
  ok(plan.rounds[0].kind !== 'playin' || approved, 'BLOCKED: cần BTC phê duyệt sơ loại và suất miễn đấu');
  const players = parse(raw, c);
  const s = {
    schema: 10,
    c: cp(c),
    plan,
    players,
    seed: c.seed >>> 0,
    teams: [],
    draws: [],
    matches: [],
    rounds: [],
    courts: Array.from({ length: c.courts }, () => []),
    lastEnd: {},
    podium: {},
    resultLog: [],
    requireCompetitionRules,
    phase: 'ACTIVE',
  };
  openRound(
    s,
    players.map((p) => p.playerId)
  );
  return s;
}

function validateScoring({ sets, target, cap }) {
  ok(Number.isInteger(sets) && sets >= 1 && sets <= 5, 'Nhập số séc từ 1 đến 5.');
  ok(Number.isInteger(target) && Number.isInteger(cap) && target >= 1 && cap >= target && cap <= 999,
    'Điểm thắng và điểm chạm phải là số nguyên dương. Điểm chạm phải từ điểm thắng đến 999.');
}

export function canConfigureRound(s, roundId) {
  return Boolean(s?.rounds[roundId - 1]) && !s.matches.some(m =>
    m.roundId === roundId && (m.startedAt || m.live || m.winner !== null));
}

export function setRoundScoring(s, roundId, scoring) {
  ok(canConfigureRound(s, roundId), 'Chỉ đổi luật trước khi vòng bắt đầu.');
  validateScoring(scoring);
  const round = s.rounds[roundId - 1];
  round.scoring = { ...scoring };
  for (const match of s.matches.filter(m => m.roundId === roundId)) {
    // Pre-drawn legacy medal rounds have one scheduled entry per pairing before play.
    delete match.seriesId;
    delete match.seriesGame;
    delete match.bestOf;
    delete match.scoringPreset;
  }
  s.resultLog?.push({ roundScoring: roundId, scoring: round.scoring });
}

export function setWinner([a, b], { target, cap }) {
  const high = Math.max(a, b);
  const low = Math.min(a, b);
  return a !== b && high === Math.min(cap, Math.max(target, low + 2)) ? Number(b > a) : null;
}

function scorePairs(raw) {
  const pairs = String(raw ?? '').trim().split(/[,;\n]+/).map(value => value.trim().match(/^(\d{1,3})\s*[-–—:]\s*(\d{1,3})$/));
  ok(pairs.every(Boolean), 'Nhập tỷ số theo mẫu 21-19, mỗi séc cách nhau bằng dấu phẩy.');
  return pairs.map(([, a, b]) => [Number(a), Number(b)]);
}

function checkSetScores(scoring, scores) {
  const needed = Math.floor(scoring.sets / 2) + 1;
  const wins = [0, 0];
  let winner = null;
  for (const pair of scores) {
    ok(winner === null, 'Trận đã đủ số séc thắng.');
    const side = setWinner(pair, scoring);
    ok(side !== null, `Tỷ số chưa hợp lệ. Thắng ở ${scoring.target} điểm và cách 2, hoặc chạm ${scoring.cap} điểm.`);
    if (++wins[side] === needed) winner = side;
  }
  return winner;
}

export function configuredResult(match, raw) {
  const pairs = scorePairs(raw);
  const winner = checkSetScores(match.scoring, pairs);
  ok(winner !== null, 'Chưa đủ số séc thắng để chốt trận.');
  return { winner, score: pairs.map(pair => pair.join('-')).join(', '), pairs };
}

export function confirmMatchSet(s, id, raw, selectedWinner) {
  const match = s.matches[id - 1];
  ok(match?.scoring && match.live && match.winner === null, 'Trận chưa bắt đầu hoặc đã kết thúc.');
  const currentSet = String(raw ?? '').trim() ? scorePairs(raw) : [match.liveScores];
  ok(currentSet.length === 1, 'Chỉ nhập tỷ số của séc đang đánh.');
  const scores = [...match.setScores, currentSet[0]];
  const winner = checkSetScores(match.scoring, scores);
  if ([0, 1].includes(selectedWinner)) {
    ok(setWinner(currentSet[0], match.scoring) === selectedWinner, 'Tỷ số séc chưa khớp với đội thắng đã chọn.');
  }
  if (winner !== null) result(s, id, winner, scores.map(pair => pair.join('-')).join(', '));
  else {
    match.setScores = scores;
    match.liveScores = [0, 0];
  }
  return winner;
}

export function start(s, id, scoring = null) {
  const m = s.matches[id - 1];
  ok(m && m.winner === null && !m.live, 'Trận không còn chờ');
  ok(s.rotationPending?.nodeId !== m.nodeId, 'Hãy chốt kết quả đảo đồng đội trước khi bắt đầu trận.');
  if (s.c.format === 'round-robin') {
    ok(!s.matches.some(other => other.id !== id && other.winner === null &&
      (other.live || other.start < m.start) && other.teams.some(teamId => m.teams.includes(teamId))),
    'Một đội vẫn còn trận trước hoặc đang thi đấu.');
  }
  ok(
    !s.matches.some((x) => x.court === m.court && x.id !== m.id && (x.live || (x.winner === null && x.start < m.start))),
    'Sân còn trận trước'
  );
  scoring = s.rounds[m.roundId - 1].scoring ?? scoring ?? m.scoringPreset;
  if (scoring) {
    validateScoring(scoring);
    ok(!(m.bestOf > 1 && scoring.sets !== 1), 'Trận này thuộc loạt tranh giải. Mỗi lượt có một séc.');
    m.scoring = { ...scoring };
    m.setScores = [];
  }
  m.live = true;
  if (!m.startedAt) m.startedAt = Date.now();
  if (!Array.isArray(m.liveScores)) m.liveScores = [0, 0];
  for (const t of m.teams) for (const i of team(s, t).players) s.players[i].status = 'PLAYING';
}

export function adjustMatchLiveScore(s, id, side, delta) {
  const m = s.matches[id - 1];
  ok(m && m.live && m.winner === null && [0, 1].includes(side), 'Trận chưa bắt đầu hoặc đã kết thúc.');
  const prev = Array.isArray(m.liveScores) ? m.liveScores : [0, 0];
  if (m.scoring) {
    ok(delta === 1 || delta === -1, 'Chỉ cộng hoặc trừ từng điểm.');
    if (delta > 0) ok(setWinner(prev, m.scoring) === null, 'Séc đã đủ điểm thắng. Hãy xác nhận tỷ số.');
  }
  const nextVal = Math.max(0, (Number(prev[side]) || 0) + delta);
  m.liveScores = side === 0 ? [nextVal, Number(prev[1]) || 0] : [Number(prev[0]) || 0, nextVal];
  return m.liveScores;
}

function readyNode(round, node) {
  return (
    node.nodeStatus === 'PENDING' &&
    (node.adaptiveReady || (node.inputSources.length > 0 && node.inputSources.every((u) => round.nodes.find((n) => n.nodeId === u.nodeId).nodeStatus === 'DONE')))
  );
}

export function waitingRotations(s) {
  return s?.manualRotation
    ? s.rounds.flatMap((r) =>
        r.nodes.filter(
          (n) =>
            n.drawRequired &&
            n.expectedTeamCount === 4 &&
            readyNode(r, n) &&
            new Set(n.incoming).size === 4 &&
            n.incoming.length === 4 &&
            n.incoming.every((id) => team(s, id)?.games === 2)
        )
      )
    : [];
}

export function rotate(s, nodeId, attempt = 0, avoid, drawSeed) {
  const node = waitingRotations(s).find((n) => n.nodeId === nodeId);
  ok(node, 'Nhánh này chưa sẵn sàng hoặc đã đảo cặp.');
  ok(Number.isInteger(attempt) && attempt >= 0 && attempt <= 128, 'Lượt bốc thăm không hợp lệ');
  if (drawSeed !== undefined) s.seed = drawSeed;
  for (let i = 0; i < attempt; i++) random(s);
  activate(s, s.rounds[node.roundId - 1], node, null, avoid);
  s.resultLog?.push({ rotation: nodeId, ...(attempt ? { rotationAttempt: attempt, avoid } : {}),
    ...(drawSeed !== undefined ? { drawSeed } : {}) });
}

export const DRAW_LEAD_MS = 3000;
export const DRAW_TEAM_MS = 4700;
export const DRAW_REVEAL_MS = 2800;
export const drawRevealEndsAt = (at, count) => at + DRAW_LEAD_MS + (count - 1) * DRAW_TEAM_MS + DRAW_REVEAL_MS;

export function startRotationDraw(s, nodeId, at = Date.now(), drawSeed) {
  ok(!s.rotationPending, 'Hãy chốt lượt đảo đồng đội đang quay trước.');
  rotate(s, nodeId, 0, undefined, drawSeed);
  const draw = s.draws.at(-1);
  s.drawAnnouncement = { at, ids: [draw.drawId] };
  s.rotationPending = { nodeId, drawId: draw.drawId, at };
}

export function finishRotationDraw(s, drawId, now = Date.now()) {
  const pending = s.rotationPending;
  ok(pending?.drawId === drawId, 'Lượt đảo đồng đội này đã chốt hoặc không tồn tại.');
  const count = s.draws.find(draw => draw.drawId === drawId).newIds.length;
  const finishedAt = drawRevealEndsAt(pending.at, count);
  ok(now >= finishedAt, 'Chờ quay xong tất cả các cặp trước khi chốt.');
  delete s.rotationPending;
}

export function setSeriesBestOf(s, matchId, bestOf) {
  ok([1, 3, 5].includes(bestOf), 'Số trận phải là 1, 3 hoặc 5.');
  const m = s.matches[matchId - 1];
  ok(m && m.winner === null, 'Chỉ đổi số trận khi trận chưa kết thúc.');
  ok(!m.scoring, 'Luật thi đấu đã được chốt khi bắt đầu trận.');
  const r = s.rounds[m.roundId - 1];
  ok(!r?.scoring, 'Luật được đặt chung cho cả vòng.');
  ok(r?.plan.kind === 'medal', 'Chỉ áp dụng chọn số trận cho Vòng tranh giải.');
  const n = r.nodes.find((node) => node.nodeId === m.nodeId);
  if (!m.seriesId) {
    const idx = n.matchIds.indexOf(m.id);
    m.seriesId = `${n.nodeId}-S${idx + 1}`;
    m.seriesGame = 1;
  }
  const seriesMatches = n.matchIds.map((mid) => s.matches[mid - 1]).filter((x) => x.seriesId === m.seriesId);
  for (const sm of seriesMatches) {
    sm.bestOf = bestOf;
  }
  s.resultLog?.push({ setBestOf: { matchId: m.id, bestOf } });
}

export function drawRound(s, index, bestOf = null, drawSeed) {
  const round = s.rounds[index - 1];
  ok(round?.awaitingDraw && round.nodes[0].nodeStatus === 'PENDING', 'Vòng này chưa sẵn sàng hoặc đã bốc thăm.');
  if (round.plan.kind === 'medal' && bestOf !== null) {
    ok([1, 3, 5].includes(bestOf), 'Số trận vòng tranh giải phải là 1, 3 hoặc 5.');
    round.bestOf = bestOf;
    s.c.medalBestOf = bestOf;
  }
  if (drawSeed !== undefined) s.seed = drawSeed;
  activate(s, round, round.nodes[0], round.entry);
  round.awaitingDraw = false;
  s.resultLog?.push({ roundDraw: index, ...(bestOf !== null ? { bestOf } : {}),
    ...(drawSeed !== undefined ? { drawSeed } : {}) });
}

export function recoverRotations(s) {
  if (!s.requireCompetitionRules || s.phase !== 'ACTIVE') return false;
  let changed = false;
  for (const r of s.rounds.filter((r) => !r.done && ['eight', 'triangle', 'double-triangle'].includes(r.plan.kind))) {
    if (r.needsRule) {
      const falseEliminations = new Set(
        r.nodes
          .filter((n) => n.layerIndex === 2 && n.branchIndex === 2 && n.loserDestination !== 'X')
          .flatMap((n) => n.matchIds.map((id) => s.matches[id - 1]).filter((m) => m.winner !== null).map((m) => m.teams[1 - m.winner]))
      );
      r.X = r.X.filter((entry) => !falseEliminations.has(entry.id) || entry.layer !== 2);
      for (const id of falseEliminations) {
        for (const i of team(s, id).players) {
          if (s.players[i].status === 'ELIMINATED') s.players[i].status = 'WAITING_BRANCH';
        }
      }
      delete r.needsRule;
      changed = true;
    }
    if (r.plan.kind === 'eight' && r.nodes.some((n) => n.layerIndex === 3 && n.nodeStatus === 'PENDING')) {
      for (const n of r.nodes.filter((n) => n.layerIndex === 2 && n.winnerDestination === 'Q')) {
        for (const id of n.matchIds) {
          const m = s.matches[id - 1];
          const winner = m.teams[m.winner];
          if (m.winner !== null && !r.Q.some((entry) => entry.id === winner)) {
            settle(s, r, n, winner, 'Q');
            changed = true;
          }
        }
      }
    }
  }
  return changed;
}

export function leagueStandings(s) {
  const played = s.matches.filter(m => m.winner !== null);
  const diff = (row, match) => {
    const side = match.teams.indexOf(row.id);
    return side === -1 ? 0 : sum((match.setScores ?? scorePairs(match.score)).map(pair => pair[side] - pair[1 - side]));
  };
  const rows = s.teams.map((_, index) => {
    const id = index + 1;
    const games = played.filter(m => m.teams.includes(id));
    return { id, played: games.length, points: games.filter(m => m.teams[m.winner] === id).length, difference: sum(games.map(m => diff({ id }, m))) };
  });
  const groups = [];
  for (const points of [...new Set(rows.map(row => row.points))].sort((a, b) => b - a)) {
    const tied = rows.filter(row => row.points === points);
    const mutual = played.filter(match => match.teams.every(id => tied.some(row => row.id === id)));
    if (tied.length === 2 && mutual.length) {
      const match = mutual[0];
      const winner = match.teams[match.winner];
      groups.push([tied.find(row => row.id === winner)], [tied.find(row => row.id !== winner)]);
    } else if (tied.length >= 3) {
      for (const row of tied) row.mutual = sum(mutual.map(match => diff(row, match)));
      tied.sort((a, b) => b.mutual - a.mutual || b.difference - a.difference);
      let group = [];
      for (const row of tied) {
        if (group.length && (group[0].mutual !== row.mutual || group[0].difference !== row.difference)) {
          groups.push(group);
          group = [];
        }
        group.push(row);
      }
      groups.push(group);
    } else groups.push(tied);
  }
  let rank = 1;
  return groups.map(rows => {
    const group = { rank, rows };
    rank += rows.length;
    return group;
  });
}

function finishLeague(s, choices) {
  const round = s.rounds[0];
  const slots = leagueStandings(s).flatMap(({ rank, rows }) =>
    rows.slice(0, Math.max(0, 5 - rank)).map((_, index) => ({
      rank: rank + index,
      options: rows.map(row => row.id),
    })));
  const ids = slots.map(({ rank, options }) => options.length === 1 ? options[0] : Number(choices?.[rank]));
  const resolved = new Set(ids).size === 4 && slots.every(({ options }, index) => options.includes(ids[index]));
  if (choices) ok(resolved, 'Chọn đúng một đội khác nhau cho từng hạng còn hòa.');
  s.podium = {};
  for (const p of s.players) p.status = 'COMPLETED';
  round.needsLeagueRanking = !resolved;
  s.phase = resolved ? 'DONE' : 'ACTIVE';
  if (resolved) PODIUM_RANKS.forEach(([key], index) => settle(s, round, round.nodes[0], ids[index], key));
}

export function confirmLeagueRanking(s, choices) {
  ok(s.rounds[0]?.needsLeagueRanking, 'Bảng xếp hạng không có vị trí cần chốt.');
  finishLeague(s, choices ?? {});
  s.resultLog.push({ leagueRanking: choices });
}

export function result(s, id, w, scoreStr = '', simulated = false) {
  const m = s.matches[id - 1];
  ok(m && m.winner === null && [0, 1].includes(w), 'Trận không hợp lệ hoặc đã có kết quả');
  ok(s.rotationPending?.nodeId !== m.nodeId, 'Hãy chốt kết quả đảo đồng đội trước khi ghi tỷ số.');
  const r = s.rounds[m.roundId - 1];
  const league = r.plan.kind === 'round-robin';
  if (league) {
    ok(String(scoreStr).trim(), 'Nhập tỷ số để tính hiệu số điểm cầu.');
    scoreStr = validateScore(scoreStr, w);
  }
  if (m.scoring) {
    const scored = configuredResult(m, scoreStr);
    ok(scored.winner === w, 'Đội thắng chưa khớp tỷ số.');
    m.setScores = scored.pairs;
    m.liveScores = scored.pairs.at(-1);
  }
  const n = r.nodes.find((n) => n.nodeId === m.nodeId);
  m.winner = w;
  m.score = scoreStr;
  m.live = false;
  m.endedAt = Date.now();
  if (m.startedAt) {
    m.durationSec = Math.max(0, Math.round((m.endedAt - m.startedAt) / 1000));
  }
  s.resultLog?.push({
    id,
    simulated,
    manualRotation: !!s.manualRotation,
    manualRoundDraw: !!s.manualRoundDraw,
    manualMedalDraw: !!s.manualMedalDraw,
  });
  for (const [j, t] of m.teams.map((tid) => team(s, tid)).entries()) {
    t.games++;
    if (t.games === 2) t.completedAt = m.id;
    for (const i of t.players) {
      const p = s.players[i];
      p.totalMatches++;
      p.roundMatches++;
      p.totalWins += +(w === j);
      p.totalLosses += +(w !== j);
      p.matchesWithCurrentPartner = t.games;
      p.pairCompletedAt = t.completedAt;
      p.matchHistory.push(m.id);
      p.opponentHistory.push(...team(s, m.teams[1 - j]).players);
    }
    if (!league && (r.plan.kind !== 'adaptive' || n.layerIndex === 3)) {
      if (!(m.bestOf > 1 && m.seriesId)) {
        const dest = j === w ? n.winnerDestination : n.loserDestination;
        settle(s, r, n, t.id, dest);
      }
    }
  }
  if (league) {
    for (const id of m.teams) {
      const waiting = s.matches.some(match => match.winner === null && match.teams.includes(id));
      for (const i of team(s, id).players) s.players[i].status = waiting ? 'WAITING_MATCH' : 'COMPLETED';
    }
    if (n.matchIds.every(i => s.matches[i - 1].winner !== null)) {
      n.nodeStatus = 'DONE';
      r.done = true;
      finishLeague(s);
    }
    return;
  }
  if (m.bestOf > 1 && m.seriesId) {
    const seriesMatches = n.matchIds.map((mid) => s.matches[mid - 1]).filter((x) => x.seriesId === m.seriesId);
    const wins = [0, 0];
    for (const sm of seriesMatches) {
      if (sm.winner !== null) {
        const winTeam = sm.teams[sm.winner];
        wins[winTeam === m.teams[0] ? 0 : 1]++;
      }
    }
    const winsNeeded = Math.floor(m.bestOf / 2) + 1;
    if (wins[0] < winsNeeded && wins[1] < winsNeeded) {
      schedule(s, n, m.teams[0], m.teams[1], m.end, {
        seriesId: m.seriesId,
        seriesGame: seriesMatches.length + 1,
        bestOf: m.bestOf,
        ...(m.scoring ? { scoringPreset: m.scoring } : {}),
      });
    } else {
      const seriesWinnerIdx = wins[0] >= winsNeeded ? 0 : 1;
      settle(s, r, n, m.teams[seriesWinnerIdx], n.winnerDestination);
      settle(s, r, n, m.teams[1 - seriesWinnerIdx], n.loserDestination);
    }
  }
  if (n.matchIds.every((i) => s.matches[i - 1].winner !== null)) {
    n.nodeStatus = 'DONE';
    if (r.plan.kind === 'adaptive' && n.layerIndex < 3) advanceAdaptive(s, r, n);
    else {
      for (const q of r.nodes) if (readyNode(r, q) && !(s.manualRotation && q.drawRequired)) activate(s, r, q);
    }
  }
  if (r.nodes.every((node) => node.nodeStatus === 'DONE')) {
    r.done = true;
    if (!r.plan.next) s.phase = 'DONE';
    else {
      ok(r.Q.length === r.plan.next, 'Sai số vé');
      if (r.plan.kind === 'knockout') {
        const winners = r.nodes[0].matchIds.map((mid) => {
          const matchObj = s.matches[mid - 1];
          return matchObj.teams[matchObj.winner];
        });
        const teams = [...winners, ...r.byes];
        openRound(
          s,
          teams.flatMap((tid) => team(s, tid).players),
          teams
        );
      } else {
        openRound(
          s,
          r.Q.flatMap((x) => team(s, x.id).players)
        );
      }
    }
  }
}

export const pending = (s) =>
  s.matches.filter((m) => m.winner === null).sort((a, b) => Number(!!b.live) - Number(!!a.live) || a.start - b.start || a.court - b.court);

export function sim(s, policy = 'random', id = null) {
  const m = id === null ? pending(s)[0] : s.matches[id - 1];
  if (!m) return false;
  const [a, b] = m.teams.map((t) => power(s, team(s, t).players));
  const prob = policy === 'weighted' ? 1 / (1 + Math.exp((b - a) * 0.35)) : 0.5;
  let winner = random(s) < prob ? 0 : 1;
  let score = s.c.format === 'round-robin' ? (winner === 0 ? '21-15' : '15-21') : '';
  const roundScoring = s.rounds[m.roundId - 1].scoring;
  if (!m.scoring && roundScoring) {
    m.scoring = { ...roundScoring };
    m.setScores = [];
  }
  if (m.scoring) {
    const pairs = [...m.setScores];
    const target = m.scoring.target;
    while (checkSetScores(m.scoring, pairs) === null) pairs.push(winner === 0 ? [target, 0] : [0, target]);
    winner = checkSetScores(m.scoring, pairs);
    score = pairs.map(pair => pair.join('-')).join(', ');
  }
  result(s, m.id, winner, score, true);
  return true;
}

export function changeCourtAllocation(s, ids, liveFixtures = s.matches.filter(m => m.live).map(m => fixture(s, m))) {
  const old = s.c.courtIds ?? Array.from({ length: s.c.courts }, (_, i) => i + 1);
  if (ids.length === old.length && ids.every((id, i) => id === old[i])) return;
  s.initialCourtAllocation ??= { courts: s.c.courts, courtIds: old };
  const live = s.matches.filter(m => m.winner === null && liveFixtures.includes(fixture(s, m)));
  ok(ids.length >= Math.max(live.length, 1), 'Cần ít nhất một sân cho mỗi trận đang đánh.');

  if (ids.length === old.length) {
    for (const match of s.matches) {
      if (match.winner !== null && old[match.court - 1] !== ids[match.court - 1]) {
        match.playedCourt ??= old[match.court - 1];
      }
    }
  } else {
    const active = new Map(live.filter(m => ids.includes(old[m.court - 1]))
      .map(m => [m.id, ids.indexOf(old[m.court - 1])]));
    const free = ids.map((_, i) => i).filter(i => ![...active.values()].includes(i));
    for (const match of live) if (!active.has(match.id)) active.set(match.id, free.shift());
    s.courts = ids.map(() => []);
    for (const match of live) {
      match.court = active.get(match.id) + 1;
      s.courts[match.court - 1].push({ start: match.start, end: match.end });
    }
    s.lastEnd = {};
    for (const match of s.matches) {
      const people = match.teams.flatMap(id => team(s, id).players);
      if (match.winner !== null) {
        match.playedCourt ??= old[match.court - 1];
        match.court = ids.length + match.id;
      } else if (!active.has(match.id)) {
        const duration = match.end - match.start;
        const earliest = Math.max(match.start, ...people.map(i => s.lastEnd[i] === undefined ? 0 : s.lastEnd[i] + s.c.rest));
        const starts = s.courts.map(windows => {
          let start = earliest;
          for (const window of windows) {
            if (start + duration <= window.start) break;
            start = Math.max(start, window.end);
          }
          return start;
        });
        match.start = Math.min(...starts);
        match.end = match.start + duration;
        match.court = starts.indexOf(match.start) + 1;
        const windows = s.courts[match.court - 1];
        windows.push({ start: match.start, end: match.end });
        windows.sort((a, b) => a.start - b.start);
      }
      for (const i of people) s.lastEnd[i] = match.end;
    }
  }
  s.c.courtIds = ids;
  s.c.courts = ids.length;
  s.courtAllocationLocked = true;
  s.resultLog?.push({ courtAllocation: ids, liveFixtures });
  verify(s);
}

export function verify(s) {
  ok(s.schema === 10 && s.players.length === 2 * s.c.n, 'Schema / roster');
  const totals = s.players.map(() => [0, 0]);
  const seen = new Set();
  const last = new Map();
  const done = new Map();
  const pGames = {};
  const court = {};
  for (const t of s.teams) ok(t.players.length === 2 && t.players[0] !== t.players[1] && valid(s, ...t.players), 'Cặp sai giới tính');
  for (const m of s.matches) {
    const people = m.teams.flatMap((id) => team(s, id).players);
    ok(new Set(people).size === 4 && !seen.has(m.id), 'Trùng trận hoặc VĐV');
    seen.add(m.id);
    const rr = s.rounds[m.roundId - 1];
    const node = rr.nodes.find((n) => n.nodeId === m.nodeId);
    ok(node?.matchIds.includes(m.id) && m.teams.every((t) => node.teamIds.includes(t)), 'Sai nhánh');
    for (const [j, id] of m.teams.entries()) {
      const t = team(s, id);
      ok(rr.plan.kind === 'round-robin' || m.cycle[j] === (pGames[id] || 0), 'Sai chu kỳ');
      for (const i of t.players) {
        const prev = last.get(i);
        ok(!prev || prev.end + s.c.rest <= m.start, 'Sai nghỉ');
        last.set(i, m);
        const dead = done.get(i);
        ok(!dead || (dead.dest !== 'X' && dead.round !== m.roundId), 'Người khóa vé hoặc bị loại đấu lại');
        if (m.winner !== null) {
          totals[i][0]++;
          totals[i][1] += +(m.winner === j);
          const dest = m.winner === j ? node.winnerDestination : node.loserDestination;
          if (dest === 'X' || dest === 'Q') done.set(i, { dest, round: m.roundId });
        }
      }
      if (m.winner !== null) pGames[id] = (pGames[id] || 0) + 1;
    }
    (court[m.court] ??= []).push(m);
  }
  for (const a of Object.values(court)) {
    a.sort((x, y) => x.start - y.start);
    ok(a.every((m, i) => !i || a[i - 1].end <= m.start), 'Trùng sân');
  }
  for (const d of s.draws) {
    if (d.kind === 'ROTATE') {
      const a = d.old.map((i) => team(s, i));
      const b = d.newIds.map((i) => team(s, i));
      const canon = (ts) => ts.flatMap((t) => t.players).sort((x, y) => x - y).join();
      ok(
        a.length === 4 &&
          b.length === 4 &&
          a.every((t) => t.games === 2) &&
          canon(a) === canon(b) &&
          b.every((t) => !a.some((u) => u.players.every((i) => t.players.includes(i)))),
        'Sai DrawEvent'
      );
      for (const t of a) ok(t.completedAt && t.completedAt <= b[0].createdAt, 'Đảo quá sớm');
    }
  }
  for (const r of s.rounds) {
    const out = [...r.Q, ...r.X].flatMap((x) => team(s, x.id).players);
    ok(new Set(out).size === out.length && out.every((i) => r.entry.includes(i)), 'Trùng hoặc mất người khi chuyển nhánh');
    for (const n of r.nodes) {
      if (n.nodeStatus !== 'PENDING') {
        const nodeMatches = n.matchIds.map((i) => s.matches[i - 1]);
        const hasSeriesInNode = nodeMatches.some((m) => (m.bestOf ?? 1) > 1);
        ok(
          n.actualTeamCount === n.expectedTeamCount &&
            (r.plan.kind === 'round-robin'
              ? n.matchIds.length === r.plan.matches && new Set(nodeMatches.map(m => [...m.teams].sort().join())).size === r.plan.matches
              : hasSeriesInNode ? n.matchIds.length >= n.teamIds.length / 2 : n.matchIds.length * 2 === n.teamIds.length) &&
            new Set(n.teamIds.flatMap((t) => team(s, t).players)).size === 2 * n.teamIds.length,
          'Sai quân số node'
        );
        if (n.inputSources.length) {
          const source = n.inputSources.flatMap((u) => {
            const srcNode = r.nodes.find((x) => x.nodeId === u.nodeId);
            const srcMatches = srcNode.matchIds.map((i) => s.matches[i - 1]);
            if (!srcMatches.some((m) => (m.bestOf ?? 1) > 1)) {
              return srcMatches.map((m) => m.teams[u.result === 'W' ? m.winner : 1 - m.winner]);
            }
            const bySeries = new Map();
            for (const m of srcMatches) {
              const sid = m.seriesId ?? `M${m.id}`;
              if (!bySeries.has(sid)) bySeries.set(sid, []);
              bySeries.get(sid).push(m);
            }
            return [...bySeries.values()].map((list) => {
              const first = list[0];
              const w0 = list.filter((x) => x.winner !== null && x.teams[x.winner] === first.teams[0]).length;
              const w1 = list.filter((x) => x.winner !== null && x.teams[x.winner] === first.teams[1]).length;
              const winIdx = w0 >= w1 ? 0 : 1;
              return first.teams[u.result === 'W' ? winIdx : 1 - winIdx];
            });
          });
          ok([...source].sort().join() === [...n.incoming].sort().join(), 'Nguồn nhánh không khớp');
          if (!n.drawRequired) ok([...n.teamIds].sort().join() === [...n.incoming].sort().join(), 'Đổi đồng đội khi nhập nhánh');
        }
      }
    }
    if (r.done && r.plan.next) ok(out.length === r.entry.length && r.Q.length === r.plan.next, 'Sai số người chốt vòng');
  }
  ok(
    s.players.every((p, i) => p.totalMatches === totals[i][0] && p.totalWins === totals[i][1] && p.totalLosses === p.totalMatches - p.totalWins),
    'Sai thống kê'
  );
  if (['fixed', 'round-robin'].includes(s.c.format)) {
    ok(
      s.teams.length === s.c.n && s.draws.length === 1 && new Set(s.teams.flatMap((t) => t.players)).size === s.players.length,
      'Sai danh sách cặp cố định'
    );
    for (const round of s.rounds.slice(1)) {
      const previous = s.rounds[round.index - 2];
      ok(round.nodes[0].teamIds.every((id) => previous.Q.some((t) => t.id === id)), 'Đội vào vòng sau phải giữ cặp');
    }
  }
  if (s.phase === 'DONE') {
    const hasMulti = (s.c.medalBestOf ?? 1) > 1 || s.matches.some((m) => (m.bestOf ?? 1) > 1);
    ok(
      (hasMulti ? s.matches.length >= s.plan.matches : s.matches.length === s.plan.matches) &&
        new Set(Object.values(s.podium).flatMap((id) => team(s, id).players)).size === (s.c.format === 'fixed' ? 4 : 8),
      'Sai kết quả cuối'
    );
  }
  return true;
}

export function fixture(s, m) {
  return `${m.nodeId}|${m.teams.map((id) => [...team(s, id).players].sort((a, b) => a - b).join(',')).join('|')}${m.seriesGame ? `|G${m.seriesGame}` : ''}`;
}

function replayResults(source, log, edit) {
  const roster = source.players.map((p) => [p.name, p.gender, p.skillLevel]);
  const next = create({ ...source.c, ...source.initialCourtAllocation }, roster, true, source.plan.rounds[0].kind === 'playin', source.requireCompetitionRules);
  source.players.forEach((player, index) => {
    if (player.athleteId) next.players[index].athleteId = player.athleteId;
  });
  if (source.courtAllocationLocked) next.courtAllocationLocked = true;
  const fixtures = new Map();
  let indexed = 0;
  let removed = 0;
  let edited = false;
  for (const event of log) {
    if (event.leagueRanking) {
      if (!edit) confirmLeagueRanking(next, event.leagueRanking);
      continue;
    }
    if (event.courtAllocation) {
      changeCourtAllocation(next, event.courtAllocation, event.liveFixtures);
      continue;
    }
    if (event.roundScoring) {
      if (canConfigureRound(next, event.roundScoring)) setRoundScoring(next, event.roundScoring, event.scoring);
      else if (!edit || !edited) throw new Error('Không thể khôi phục luật của vòng đã lưu.');
      continue;
    }
    if (event.setBestOf) {
      const { matchId: mid, bestOf } = event.setBestOf;
      if (next.matches[mid - 1]?.winner === null) setSeriesBestOf(next, mid, bestOf);
      continue;
    }
    if (event.resolveRule) {
      if (next.rounds[event.resolveRule - 1]?.needsRule) resolveAdaptiveRule(next, event.resolveRule);
      else if (!edit || !edited) throw new Error('Không thể khôi phục bước chốt quy tắc vòng đã lưu.');
      continue;
    }
    if (event.roundDraw) {
      if (next.rounds[event.roundDraw - 1]?.awaitingDraw) drawRound(next, event.roundDraw, event.bestOf ?? null, event.drawSeed);
      else if (!edit || !edited) throw new Error('Không thể khôi phục lượt bốc thăm vòng đã lưu.');
      continue;
    }
    if (event.rotation) {
      if (waitingRotations(next).some((n) => n.nodeId === event.rotation)) rotate(next, event.rotation, event.rotationAttempt ?? 0, event.avoid, event.drawSeed);
      else if (!edit || !edited) throw new Error('Không thể khôi phục lượt đảo cặp đã lưu.');
      continue;
    }
    next.manualRotation = !!event.manualRotation;
    next.manualRoundDraw = !!event.manualRoundDraw;
    next.manualMedalDraw = !!event.manualMedalDraw;
    for (; indexed < next.matches.length; indexed++) {
      const m = next.matches[indexed];
      fixtures.set(fixture(next, m), m);
    }
    const old = source.matches[event.id - 1];
    const matchObj = fixtures.get(fixture(source, old));
    const target = edit?.id === old.id;
    if (!matchObj || matchObj.winner !== null) {
      if (!edit || target || !edited) throw new Error('Không thể khôi phục đúng cặp đấu đã lưu.');
      removed++;
      continue;
    }
    if (event.simulated) random(next);
    if (old.scoring) matchObj.scoring = old.scoring;
    if (old.playedCourt !== undefined) matchObj.playedCourt = old.playedCourt;
    result(next, matchObj.id, target ? edit.winner : old.winner, target ? edit.score : old.score, event.simulated);
    if (target) edited = true;
  }
  next.manualRotation = !!source.manualRotation;
  next.manualRoundDraw = !!source.manualRoundDraw;
  next.manualMedalDraw = !!source.manualMedalDraw;
  let liveRemoved = 0;
  for (const old of source.matches.filter((m) => m.live)) {
    const matchObj = next.matches.find((m) => fixture(next, m) === fixture(source, old));
    if (matchObj && matchObj.winner === null && matchObj.court === old.court && matchObj.start === old.start) {
      try {
        start(next, matchObj.id, old.scoring);
        if (old.scoring) {
          matchObj.setScores = cp(old.setScores);
          matchObj.liveScores = [...old.liveScores];
          matchObj.startedAt = old.startedAt;
        }
        continue;
      } catch (error) {
        if (!edit) throw error;
      }
    }
    liveRemoved++;
  }
  verify(next);
  return { next, removed, liveRemoved, edited };
}

export function prepareResult(source, id, winner, scoreStr, testMode, undo) {
  const matchObj = source.matches[id - 1];
  ok(matchObj && [0, 1].includes(winner), 'Trận hoặc đội thắng không hợp lệ.');
  if (matchObj.winner !== null) return rebuildResult(source, id, winner, scoreStr, testMode, undo);
  const next = cp(source);
  result(next, id, winner, scoreStr);
  verify(next);
  return { next, removed: 0, liveRemoved: 0 };
}

export function rebuildResult(source, id, winner, scoreStr, testMode, undo) {
  const matchObj = source.matches[id - 1];
  ok(matchObj && matchObj.winner !== null && [0, 1].includes(winner), 'Không tìm thấy kết quả cần sửa.');
  if (matchObj.winner === winner) {
    const next = cp(source);
    const edited = next.matches[id - 1];
    if (edited.scoring) {
      const scored = configuredResult(edited, scoreStr);
      ok(scored.winner === winner, 'Đội thắng chưa khớp tỷ số.');
      edited.setScores = scored.pairs;
      edited.liveScores = scored.pairs.at(-1);
    }
    edited.score = scoreStr;
    if (next.c.format === 'round-robin') {
      ok(String(scoreStr).trim(), 'Nhập tỷ số để tính hiệu số điểm cầu.');
      edited.score = validateScore(scoreStr, winner);
      if (next.rounds[0].done && edited.score !== matchObj.score) {
        next.resultLog = next.resultLog.filter(event => !event.leagueRanking);
        finishLeague(next);
      }
    }
    return { next, removed: 0, liveRemoved: 0 };
  }
  const completed = source.matches.filter((m) => m.winner !== null);
  let log = source.resultLog;
  const results = log?.filter((e) => e.id);
  if (
    !results ||
    results.length !== completed.length ||
    new Set(results.map((e) => e.id)).size !== completed.length ||
    results.some((e) => !completed.includes(source.matches[e.id - 1]))
  ) {
    log = null;
    const prior = undo?.matches[id - 1];
    if (
      prior &&
      prior.winner === null &&
      JSON.stringify(undo.c) === JSON.stringify(source.c) &&
      fixture(undo, prior) === fixture(source, matchObj) &&
      undo.matches.filter((m) => m.winner !== null).length === completed.length - 1 &&
      completed.every(
        (m) =>
          m.id === id ||
          (undo.matches[m.id - 1]?.winner === m.winner &&
            undo.matches[m.id - 1].score === m.score &&
            fixture(undo, undo.matches[m.id - 1]) === fixture(source, m))
      )
    ) {
      const next = cp(undo);
      if (matchObj.scoring) next.matches[id - 1].scoring = cp(matchObj.scoring);
      if (matchObj.playedCourt !== undefined) next.matches[id - 1].playedCourt = matchObj.playedCourt;
      result(next, id, winner, scoreStr);
      verify(next);
      return { next, removed: 0, liveRemoved: 0 };
    }
    const orders = [completed, [...completed].sort((a, b) => a.start - b.start || a.court - b.court)];
    for (const order of orders) {
      for (const simulated of [testMode, !testMode]) {
        const candidate = order.map((m) => ({ id: m.id, simulated }));
        try {
          const { next } = replayResults(source, candidate);
          if (
            next.seed === source.seed &&
            next.matches.length === source.matches.length &&
            next.matches.every((m, i) => fixture(next, m) === fixture(source, source.matches[i]) && m.winner === source.matches[i].winner && m.score === source.matches[i].score)
          ) {
            log = candidate;
            break;
          }
        } catch {}
      }
      if (log?.length === completed.length) break;
    }
    ok(log?.length === completed.length, 'Bản lưu cũ thiếu thứ tự xác nhận kết quả để sửa an toàn. Hãy dùng Hoàn tác thao tác cuối nếu đây là kết quả vừa nhập.');
  }
  const change = replayResults(source, log, { id, winner, score: scoreStr });
  ok(change.edited, 'Không tìm thấy kết quả trong lịch sử xác nhận.');
  return change;
}

export function roundLedger(s, index) {
  const rows = s.players.map((p) => ({ playerId: p.playerId, points: 0, lossStreak: 0, matches: [] }));
  for (const m of s.matches.filter((m) => m.roundId === index && m.winner !== null).sort((a, b) => a.start - b.start || a.id - b.id)) {
    m.teams.forEach((id, side) => {
      for (const i of team(s, id).players) {
        const row = rows[i];
        row.matches.push(m.id);
        if (side === m.winner) {
          row.points++;
          row.lossStreak = 0;
        } else {
          row.lossStreak++;
        }
      }
    });
  }
  return rows;
}

export function stats(s) {
  return {
    matches: s.matches.filter((m) => m.winner !== null).length,
    max: Math.max(0, ...s.players.map((p) => p.totalMatches)),
    minutes: Math.max(0, ...s.matches.map((m) => m.end)),
    rotation: s.draws.filter((x) => x.kind === 'ROTATE').length,
    spread: s.draws.length ? Math.max(...s.draws.map((x) => x.spread)) : 0,
    partners: s.players.length ? sum(s.players.map((p) => new Set(p.partnerHistory).size)) / s.players.length : 0,
  };
}

export function resolveScoreAndWinner(raw, fallbackWinner = 0) {
  const trimmed = String(raw ?? '').trim();
  if (!trimmed) {
    ok([0, 1].includes(fallbackWinner), 'Vui lòng chọn đội thắng.');
    return { winner: fallbackWinner, score: '' };
  }
  const games = trimmed.split(/[,;\n]+/).map((game) => game.trim().match(/^(\d{1,3})\s*[-–—:]\s*(\d{1,3})$/));
  ok(games.every(Boolean), 'Nhập mỗi ván theo dạng 21-9 hoặc 9-21, cách nhau bằng dấu phẩy.');
  const wins = [0, 0];
  const scores = games.map(([, left, right]) => {
    const a = Number(left);
    const b = Number(right);
    ok(a !== b, 'Tỷ số của một ván đã kết thúc không thể hòa.');
    wins[Number(b > a)]++;
    return `${a}-${b}`;
  });
  ok(wins[0] !== wins[1], 'Tổng số ván thắng của hai đội đang bằng nhau.');
  const winner = wins[1] > wins[0] ? 1 : 0;
  return { winner, score: scores.join(', ') };
}

export function validateScore(raw, winner) {
  if (!raw) return '';
  const games = raw.split(/[,;\n]+/).map((game) => game.trim().match(/^(\d{1,3})\s*[-–—:]\s*(\d{1,3})$/));
  ok(games.every(Boolean), 'Nhập mỗi ván theo dạng 21-17, cách nhau bằng dấu phẩy.');
  const wins = [0, 0];
  const scores = games.map(([, left, right]) => {
    const a = Number(left);
    const b = Number(right);
    ok(a !== b, 'Tỷ số của một ván đã kết thúc không thể hòa.');
    wins[Number(b > a)]++;
    return `${a}-${b}`;
  });
  ok(wins[winner] > wins[1 - winner], 'Tỷ số và đội thắng đang chọn không khớp.');
  return scores.join(', ');
}
