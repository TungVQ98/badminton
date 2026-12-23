import React from 'react';
import { power, team } from '../../engine/tournamentEngine.js';
import { courtNumber, destLabel, matchGroup, nodeTitle, padTeamId } from '../../utils/formatters.js';

export function usesReferenceTree(round) {
  return (
    ['adaptive', 'double-triangle'].includes(round.plan.kind) ||
    (round.plan.n === 16 && round.plan.kind === 'triangle') ||
    ['eight', 'short', 'medal'].includes(round.plan.kind)
  );
}

export function referenceOutcome(state, node, branch) {
  const dest = branch === 0 ? node.winnerDestination : node.loserDestination;
  const matches = (node.matchIds || []).map((id) => state?.matches?.[id - 1]).filter((m) => m && m.winner !== null);
  const teams = matches.map((m) => m.teams[branch === 0 ? m.winner : 1 - m.winner]);
  return { dest, matches, teams };
}

export function DisplayTeam({ state, teamId, isViewer = false, pickedPlayer = null }) {
  const t = team(state, teamId);
  if (!t) return null;
  return (
    <div className="v-team">
      <strong>Đội {String(teamId).padStart(2, '0')}</strong>{' '}
      {!isViewer && <small>· Lực {power(state, t.players)}</small>}
      {t.players.map((pid) => {
        const pl = state.players[pid];
        return (
          <span key={pid} className={pickedPlayer === pid ? 'player-hit' : ''} data-player={pid}>
            {pl.name} {pl.skillLevel && <small>{pl.skillLevel}</small>}
          </span>
        );
      })}
    </div>
  );
}

export function DrawBlock({ state, draw, isViewer = false, pickedPlayer = null, onOpenLottery }) {
  if (!draw) return null;
  const replayBtn = onOpenLottery ? (
    <button type="button" className="btn-sm" onClick={() => onOpenLottery(draw.drawId)}>
      {draw.kind === 'ROTATE' ? 'Xem lại đảo cặp' : 'Quay số công bố cặp'}
    </button>
  ) : null;

  if (draw.kind !== 'ROTATE') {
    const summaryText =
      draw.kind === 'FINAL'
        ? 'Bốc thăm lần cuối · Khóa đồng đội'
        : 'Danh sách đội sau bốc thăm';
    return (
      <details className="v-draw">
        <summary>
          {summaryText} · Chênh lực {draw.spread}
        </summary>
        <div style={{ margin: '6px 0' }}>{replayBtn}</div>
        <div className="v-tiles">
          {draw.newIds.map((tid) => (
            <DisplayTeam key={tid} state={state} teamId={tid} isViewer={isViewer} pickedPlayer={pickedPlayer} />
          ))}
        </div>
      </details>
    );
  }

  const from = draw.old.flatMap((t) => team(state, t).players);
  const to = draw.newIds.flatMap((t) => team(state, t).players);

  return (
    <section className="v-draw" data-draw>
      <h5>
        ⇄ Đảo người · Chênh lực {draw.spread} · {draw.tried} phương án
      </h5>
      <div style={{ marginBottom: 6 }}>{replayBtn}</div>
      <div className="v-draw-roster">
        <div>
          <b>4 đội cũ · 2/2</b>
          {draw.old.map((tid) => (
            <DisplayTeam key={tid} state={state} teamId={tid} isViewer={isViewer} pickedPlayer={pickedPlayer} />
          ))}
        </div>
        <div>
          <b>8 VĐV tách đội</b>
          {from.map((pid) => (
            <span key={pid}>
              {state.players[pid].name} <small>{state.players[pid].skillLevel ?? ''}</small>
            </span>
          ))}
        </div>
        <div>
          <b>4 đội mới · 0/2</b>
          {draw.newIds.map((tid) => (
            <DisplayTeam key={tid} state={state} teamId={tid} isViewer={isViewer} pickedPlayer={pickedPlayer} />
          ))}
        </div>
      </div>
      <details open>
        <summary>Đường nối VĐV cũ → mới</summary>
        <svg className="v-draw-lines" viewBox="0 0 440 163" role="img" aria-label="Đường nối đồng đội cũ và mới theo ID">
          {from.map((pid, j) => {
            const k = to.indexOf(pid);
            const y = 15 + j * 18;
            const z = 15 + k * 18;
            const x = 153 + j * 13;
            const rawName = state.players[pid].name;
            const label = rawName.length > 21 ? `${rawName.slice(0, 20)}…` : rawName;
            return (
              <g key={pid} className={pickedPlayer === pid ? 'is-picked' : ''} data-pid={pid}>
                <title>
                  {rawName} · ID {pid}
                </title>
                <text x="2" y={y + 4}>
                  {label}
                </text>
                <path d={`M140 ${y} H${x} V${z} H275`} />
                <text x="283" y={z + 4}>
                  {label}
                </text>
              </g>
            );
          })}
        </svg>
      </details>
    </section>
  );
}

export function FullMatch({
  state,
  match,
  round,
  node,
  isViewer = false,
  viewMode = 'detail',
  pickedPlayer = null,
  onWin,
  onEdit,
}) {
  const relevant = pickedPlayer === null || match.teams.some((t) => team(state, t).players.includes(pickedPlayer));
  const hideActions = isViewer || viewMode === 'tv';

  return (
    <article className={`v-match ${relevant ? '' : 'v-fade'}`} data-match={match.id}>
      <header>
        <b>
          {matchGroup(state, match)} · Trận {match.id} · Sân {isViewer ? match.court : courtNumber(state, match)}
        </b>
        <small>
          {match.winner !== null ? 'Đã xác nhận' : match.live ? 'Đang đấu' : 'Chờ đấu'} · phút {match.start}–{match.end}
        </small>
      </header>

      {match.teams.map((tid, j) => {
        const t = team(state, tid);
        const done = match.winner !== null;
        const won = match.winner === j;
        const d = won ? node.winnerDestination : node.loserDestination;
        let destText = 'Chờ kết quả';
        if (done) {
          if (round.plan.kind === 'round-robin') destText = won ? '1 điểm' : '0 điểm';
          else if (round.X?.some((row) => row.id === tid)) destText = 'Bị loại';
          else if (round.needsRule) destText = 'Chờ BTC chốt lượt sau';
          else if (round.plan.kind === 'adaptive' && node.layerIndex < 3) destText = 'Tính thành tích hai trận đầu';
          else if (d === 'Q') destText = 'Khóa vé';
          else if (d === 'X') destText = 'Bị loại';
          else if (d?.startsWith('V')) {
            const target = round.nodes.find((x) => x.nodeId === d);
            destText = `Đến ${target ? nodeTitle(target, round.nodes) : d}`;
          } else destText = destLabel(d);
        }

        return (
          <div key={tid} className={`v-side ${done ? (won ? 'won' : 'lost') : ''}`}>
            <DisplayTeam state={state} teamId={tid} isViewer={isViewer} pickedPlayer={pickedPlayer} />
            {!isViewer && (
              <small>
                {['fixed', 'round-robin'].includes(state.c?.format) ? 'Cặp cố định' : `Cùng đội ${match.cycle[j] + Number(done)}/2`}
                {state.c?.format !== 'round-robin' && <> · Tổng trận {t.players.map((i) => match.totals[i] + Number(done)).join(' / ')}</>}
              </small>
            )}
            {done ? (
              <b>
                {won ? '✓ THẮNG' : '↘ THUA'} · {destText}
              </b>
            ) : (
              !hideActions &&
              onWin && (
                <button type="button" className="btn-primary btn-sm" onClick={() => onWin(match.id, j)}>
                  Chọn đội này thắng
                </button>
              )
            )}
          </div>
        );
      })}

      {match.score && <b>Tỷ số {match.score}</b>}
      {!hideActions && match.winner !== null && onEdit && (
        <div style={{ marginTop: 6 }}>
          <button type="button" className="btn-sm" onClick={() => onEdit(match.id)}>
            Sửa kết quả
          </button>
        </div>
      )}
    </article>
  );
}

export function PrintFixtures({ state }) {
  if (!state) return null;
  const names = (tid) => team(state, tid).players.map((i) => state.players[i].name).join(' + ');

  return (
    <section className="print-fixtures" style={{ marginTop: 20 }}>
      <h2>Lịch và kết quả đã xếp</h2>
      {state.rounds.map((r) => {
        const groups = r.nodes.filter((n) => n.matchIds.length);
        return (
          <section key={r.index}>
            <h3>
              Vòng {r.index} · {r.plan.n} đội
            </h3>
            {r.openingBranches &&
              [
                ['winners', 'Nhánh thắng'],
                ['losers', 'Nhánh thua'],
              ].map(([key, label]) => (
                <p key={key}>
                  <strong>{label}</strong> ·{' '}
                  {r.openingBranches[key].map((id) => `${padTeamId(id)} ${names(id)}`).join(' / ')}
                </p>
              ))}
            {groups.map((n) => (
              <div key={n.nodeId}>
                <h4>
                  Lượt {n.layerIndex} · {n.label}
                </h4>
                <ol>
                  {n.matchIds.map((mid) => {
                    const m = state.matches[mid - 1];
                    const res =
                      m.winner === null
                        ? ''
                        : ` · Thắng: ${names(m.teams[m.winner])}${m.score ? ` · ${m.score}` : ''}`;
                    return (
                      <li key={mid}>
                        Trận {mid} · Sân {courtNumber(state, m)} · {names(m.teams[0])} gặp {names(m.teams[1])}
                        {res}
                      </li>
                    );
                  })}
                </ol>
              </div>
            ))}
          </section>
        );
      })}
    </section>
  );
}
