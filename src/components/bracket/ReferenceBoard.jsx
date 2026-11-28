import React, { useLayoutEffect, useRef } from 'react';
import { team, waitingRotations } from '../../engine/tournamentEngine.js';
import { groupLabel, rankLabel } from '../../utils/formatters.js';
import { drawReferenceLines } from '../../utils/svgConnectors.js';
import { DisplayTeam, referenceOutcome } from './BracketHelpers.jsx';

export function AdaptiveStage({ round, state, pickedPlayer = null, onOpenDetail }) {
  const { plan, nodes } = round;
  const count = plan.n - plan.next;
  const early = plan.next - count;
  const records = Object.values(round.records ?? {});
  const branchSize = Math.floor(plan.n / 2);
  const openingResults = (nodes[0]?.matchIds ?? []).map((id) => state?.matches?.[id - 1]).filter(Boolean);
  const branches =
    round.openingBranches ??
    (openingResults.length && openingResults.every((m) => m.winner !== null)
      ? {
          winners: openingResults.map((m) => m.teams[m.winner]),
          losers: openingResults.map((m) => m.teams[1 - m.winner]),
        }
      : null);

  const renderCard = (text, kind = 'keep', sub = '', node = null, key = text) => (
    <section key={key} className={`ref-card ref-${kind}`} data-detail={node ? `detail:${node.nodeId}` : undefined}>
      {node && onOpenDetail ? (
        <button type="button" className="ref-open" onClick={() => onOpenDetail(node.nodeId)}>
          <span className="ref-label">{text}</span>
        </button>
      ) : (
        <strong>{text}</strong>
      )}
      {sub && <small style={{ display: 'block' }}>{sub}</small>}
    </section>
  );

  const renderMembership = (ids, label, side) =>
    ids?.length ? (
      <details key={label} className="ref-card ref-keep">
        <summary>
          {label} · {ids.length} đội
        </summary>
        <ul style={{ textAlign: 'left', paddingLeft: 18 }}>
          {ids.map((id) => {
            const players = team(state, id).players;
            const isHit = pickedPlayer !== null && players.includes(pickedPlayer);
            return (
              <li key={id} className={isHit ? 'hit' : ''}>
                Đ{id} · {players.map((i) => state.players[i].name).join(' + ')}
              </li>
            );
          })}
        </ul>
        {onOpenDetail && (
          <button type="button" className="btn-sm" onClick={() => onOpenDetail(nodes[0].nodeId, side)}>
            Xem trận phân nhánh
          </button>
        )}
      </details>
    ) : (
      renderCard(label, 'keep', `${branchSize} đội`, null, label)
    );

  const groups = nodes.filter((n) => n.layerIndex === 3);
  const ruleText = round.needsRule ?? 'Chờ hoàn tất các trận đã xếp để xác định lượt kế tiếp.';

  return (
    <div className="ref-board adaptive-board">
      <div className="ref-row" style={{ '--row-width': '42%' }}>
        {renderCard(`Lượt 1 · ${branchSize} trận`, 'keep', plan.odd ? '1 đội nghỉ lượt đầu' : 'Tất cả đội ra sân', nodes[0], 'opening')}
      </div>
      <div className="adaptive-arrow" aria-hidden="true">
        ↓
      </div>
      <div className="ref-row" style={{ '--row-width': '76%' }}>
        {renderMembership(branches?.winners, 'Nhánh thắng', 0)}
        {renderMembership(branches?.losers, 'Nhánh thua', 1)}
      </div>

      {round.ruleReview || round.needsRule ? (
        <>
          {nodes[1]?.matchIds?.length > 0 && (
            <div className="ref-row" style={{ '--row-width': '76%' }}>
              {renderCard('Lượt 2', 'keep', `${nodes[1].matchIds.length} trận`, nodes[1], 'l2')}
            </div>
          )}
          <p role="status" className="callout callout-warn">
            {round.needsRule && <strong>NEEDS_RULE · </strong>}
            {ruleText}
            {round.resting ? ` · Đội nghỉ lượt 1: Đ${round.resting}` : ''}
            {round.X?.length ? ` · ${round.X.length} đội LL đã loại` : ''}
          </p>
        </>
      ) : (
        <>
          <div className="adaptive-arrow" aria-hidden="true">
            ↓
          </div>
          <div className="ref-row" style={{ '--row-width': '76%' }}>
            {renderCard(
              `Lượt 2 · ${branchSize} trận`,
              'keep',
              plan.odd ? 'Giữ cặp · có trận bù' : branchSize % 2 ? 'Giữ cặp · 1 trận chéo' : 'Giữ cặp · đấu trong nhánh',
              nodes[1],
              'l2'
            )}
            {plan.odd && renderCard('Trận bù', 'keep', 'Đủ hai trận cho mỗi đội trước khi xét vé', nodes[2], 'makeup')}
          </div>
          <div className="adaptive-arrow" aria-hidden="true">
            ↓
          </div>
          <div className="ref-row" style={{ '--row-width': '92%' }}>
            {['WW', 'WL', 'LW', 'LL'].map((rec) =>
              renderCard(rec, 'keep', records.length ? `${records.filter((x) => x === rec).length} đội` : 'Chờ kết quả', null, rec)
            )}
          </div>
          <div className="adaptive-arrow" aria-hidden="true">
            ↓
          </div>
          <div className="ref-row" style={{ '--row-width': '92%' }}>
            {renderCard(`${early} vé sớm`, 'in', 'Ưu tiên số trận thắng; bốc thăm nếu đồng hạng', null, 'early')}
            {renderCard(`${2 * count} đội tranh ${count} vé`, 'rotate', '', null, 'contend')}
          </div>
          <div className="adaptive-arrow" aria-hidden="true">
            ↓
          </div>
          {Array.from({ length: Math.ceil(groups.length / 4) }, (_, rowIdx) => (
            <div key={rowIdx} className="ref-row" style={{ '--row-width': '92%' }}>
              {groups.slice(4 * rowIdx, 4 * rowIdx + 4).map((n) =>
                renderCard(
                  n.label,
                  n.drawRequired ? 'rotate' : 'keep',
                  `${n.expectedTeamCount} đội · ${n.expectedTeamCount / 2} trận · ${n.drawRequired ? 'Đảo cặp' : 'Giữ cặp'}`,
                  n,
                  n.nodeId
                )
              )}
            </div>
          ))}
          <div className="adaptive-arrow" aria-hidden="true">
            ↓
          </div>
          <div className="ref-row" style={{ '--row-width': '76%' }}>
            {renderCard(`${plan.next} đội đi tiếp`, 'in', round.done ? 'Đã chốt đủ vé' : 'Chờ chốt vé', null, 'q')}
            {renderCard(`${count} đội bị loại`, 'out', '', null, 'x')}
          </div>
        </>
      )}
    </div>
  );
}

function SingleReferenceBoard({ round, state, isViewer, pickedPlayer, all, onOpenDetail }) {
  const boardRef = useRef(null);
  const svgRef = useRef(null);

  useLayoutEffect(() => {
    const draw = () => drawReferenceLines(boardRef.current, svgRef.current, round);
    draw();
    const ro = new ResizeObserver(draw);
    if (boardRef.current) ro.observe(boardRef.current);
    return () => ro.disconnect();
  }, [round, state, pickedPlayer]);

  const medal = round.plan.kind === 'medal';
  const eight = round.plan.n === 8;
  const layers = [...new Set(round.nodes.map((n) => n.layerIndex))];
  const waitingIds = new Set(waitingRotations(state).map((q) => q.nodeId));

  const renderRoster = (ids) => {
    if (!ids.length) return null;
    const visibleIds = pickedPlayer === null ? ids : ids.filter((id) => team(state, id).players.includes(pickedPlayer));
    return (
      <div className="ref-roster">
        {visibleIds.length ? (
          visibleIds.map((id) => <DisplayTeam key={id} state={state} teamId={id} isViewer={isViewer} pickedPlayer={pickedPlayer} />)
        ) : (
          <small>Không có VĐV đã chọn</small>
        )}
      </div>
    );
  };

  const nodeWidths = medal ? [0, 46, 76] : eight ? [0, 42, 76, 46, 46] : [0, 42, 91, 100, 76, 51, 42];
  const outWidths = medal ? [0, 76, 76] : eight ? [0, 0, 76, 46, 62] : [0, 0, 0, 100, 76, 51, 70];

  return (
    <div ref={boardRef} className="ref-board" data-ref-round={round.index}>
      <svg ref={svgRef} className={all ? 'overview-wire' : ''} id={all ? undefined : 'v-wire'} aria-hidden="true" />
      {layers.map((layer) => {
        const nodes = round.nodes.filter((n) => n.layerIndex === layer);
        return (
          <React.Fragment key={layer}>
            <div className="ref-row" style={{ '--row-width': `${nodeWidths[layer] ?? 100}%` }}>
              {nodes.map((n) => {
                const ids = n.teamIds?.length ? n.teamIds : n.incoming ?? [];
                const nodeMatches = (n.matchIds ?? []).map((id) => state?.matches?.[id - 1]).filter(Boolean);
                const liveMatches = nodeMatches.filter((m) => m.live && m.winner === null);
                const isLive = liveMatches.length > 0;
                const isEmpty = ids.length === 0;
                const name = n.label.replace(/^[A-Z] · /, '');
                const headings = medal
                  ? layer === 1
                    ? ['BÁN KẾT – 4 ĐỘI', 'Bốc thăm lần cuối · 2 trận']
                    : [name, 'GIỮ CẶP · 1 trận']
                  : eight
                    ? layer === 1
                      ? ['LƯỢT 1 – 8 ĐỘI', 'Bốc thăm · 4 trận']
                      : layer === 2
                        ? [`4 đội ${n.branchIndex === 1 ? 'thắng' : 'thua'}`, 'L2 – Giữ cặp']
                        : layer === 3
                          ? ['WL + LW · 4 đội', 'ĐẢO NGƯỜI', round.plan.kind === 'short' ? 'Lượt 3 · Chốt 2 vé' : 'Lượt 3 · Trận 1 của cặp mới']
                          : ['4 đội tranh 2 vé', 'GIỮ CẶP', 'Lượt 4 · Trận 2 của cặp mới']
                    : layer === 1
                      ? ['LƯỢT 1 – 16 ĐỘI', 'Bốc thăm · 8 trận']
                      : layer === 2
                        ? [`8 đội ${n.branchIndex === 1 ? 'thắng' : 'thua'}`, 'L2 – Giữ cặp']
                        : layer === 3
                          ? [name, '4 đội – Đảo', 'Lượt 3']
                          : [`${name} – 4 đội`, n.drawRequired ? 'ĐẢO NGƯỜI' : 'GIỮ CẶP', `Lượt ${layer}`];

                const cardStateClass = isLive
                  ? 'ref-live'
                  : isEmpty
                    ? 'ref-pending'
                    : n.drawRequired && layer > 1
                      ? 'ref-rotate'
                      : 'ref-keep';

                const teamNames = (tid) =>
                  team(state, tid)
                    .players.map((pid) => state.players[pid]?.name)
                    .join(', ');

                return (
                  <section
                    key={n.nodeId}
                    className={`ref-card ${cardStateClass}`}
                    data-ref={n.nodeId}
                    data-node={n.nodeId}
                    data-detail={`detail:${n.nodeId}`}
                  >
                    <button type="button" className="ref-open" aria-haspopup="dialog" onClick={() => onOpenDetail?.(n.nodeId)}>
                      {headings.map((label, i) => (
                        <span key={i} style={{ display: 'block' }} className={`ref-label ref-label-${i}`}>
                          {i === 0 ? `${groupLabel(round.nodes, n)} · ${label}` : label}
                        </span>
                      ))}
                    </button>
                    {isLive && (
                      <div className="ref-live-matches">
                        {liveMatches.map((m) => (
                          <div key={m.id} className="ref-live-match">
                            <span className="ref-live-badge">
                              ● ĐANG DIỄN RA · Sân {m.court}
                            </span>
                            <div>
                              <strong>Team 1:</strong> {teamNames(m.teams[0])}
                            </div>
                            <div>
                              <strong>Team 2:</strong> {teamNames(m.teams[1])}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                    {renderRoster(ids)}
                    {waitingIds.has(n.nodeId) ? (
                      <small>Chờ quay đảo cặp · Các đội cũ</small>
                    ) : isEmpty ? (
                      <small>{layer === 1 && round.awaitingDraw ? 'Chờ bốc thăm' : 'Chưa có kết quả nhánh nguồn'}</small>
                    ) : null}
                  </section>
                );
              })}
            </div>

            {(medal || layer >= (eight ? 2 : 3)) && (
              <div className="ref-row" style={{ '--row-width': `${outWidths[layer] ?? 100}%` }}>
                {nodes.flatMap((n) =>
                  [n.winnerDestination, n.loserDestination].map((dest, j) => {
                    const rank = rankLabel(dest);
                    const terminal = dest === 'Q' || dest === 'X' || rank;
                    const { teams: outIds } = referenceOutcome(state, n, j);
                    const label =
                      rank ??
                      (medal
                        ? j
                          ? '2 đội thua'
                          : '2 đội thắng'
                        : dest === 'Q'
                          ? layer === 6
                            ? '2 đội vào'
                            : '2 VÀO'
                          : dest === 'X'
                            ? layer === 6
                              ? '2 đội loại'
                              : '2 LOẠI'
                            : j
                              ? '2 THUA'
                              : '2 THẮNG');

                    return (
                      <section
                        key={`${n.nodeId}-${j}`}
                        className={`ref-card ref-result ${
                          outIds.length === 0 ? 'ref-pending' : dest === 'Q' || rank ? 'ref-in' : dest === 'X' ? 'ref-out' : ''
                        }`}
                        data-ref={`${n.nodeId}-${j}`}
                        data-parent={n.nodeId}
                        data-detail={`detail:${n.nodeId}:${j}`}
                        data-dest={terminal ? undefined : dest}
                      >
                        <button type="button" className="ref-open" aria-haspopup="dialog" onClick={() => onOpenDetail?.(n.nodeId, j)}>
                          <span className="ref-label">
                            {groupLabel(round.nodes, n)} · {label}
                          </span>
                        </button>
                        {renderRoster(outIds)}
                      </section>
                    );
                  })
                )}
              </div>
            )}
          </React.Fragment>
        );
      })}
      {!all && (
        <div className="ref-legend">
          <span>🟨 Đang diễn ra</span>
          <span>⬜ Chưa có nhánh</span>
          <span>🟪 Đảo người</span>
          <span>🟦 Giữ cặp</span>
          <span>🟩 Đi tiếp</span>
          <span>🟥 Bị loại</span>
        </div>
      )}
    </div>
  );
}

export function ReferenceTree({ round, state, isViewer = false, pickedPlayer = null, all = false, onOpenDetail }) {
  if (round.plan.kind === 'adaptive') {
    return <AdaptiveStage round={round} state={state} pickedPlayer={pickedPlayer} onOpenDetail={onOpenDetail} />;
  }
  if (round.plan.kind === 'double-triangle') {
    return (
      <div className="parallel-pools">
        {[1, 2].map((pool) => (
          <section key={pool}>
            <h4 style={{ textAlign: 'center' }}>Cụm {pool} · 16 đội · 8 vé đi tiếp</h4>
            <SingleReferenceBoard
              round={{ ...round, plan: { ...round.plan, kind: 'triangle', n: 16 }, nodes: round.nodes.filter((n) => n.pool === pool) }}
              state={state}
              isViewer={isViewer}
              pickedPlayer={pickedPlayer}
              all
              onOpenDetail={onOpenDetail}
            />
          </section>
        ))}
      </div>
    );
  }
  return <SingleReferenceBoard round={round} state={state} isViewer={isViewer} pickedPlayer={pickedPlayer} all={all} onOpenDetail={onOpenDetail} />;
}
