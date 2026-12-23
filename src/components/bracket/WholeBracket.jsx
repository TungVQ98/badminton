import React, { useLayoutEffect, useMemo, useRef } from 'react';
import { TournamentGraph, team } from '../../engine/tournamentEngine.js';
import { nodeTitle, roundName } from '../../utils/formatters.js';
import { drawAllTreeLines, drawPlayinLinks } from '../../utils/svgConnectors.js';
import { usesReferenceTree } from './BracketHelpers.jsx';
import { AdaptiveStage, ReferenceTree } from './ReferenceBoard.jsx';

function PlayinStage({ round, state, onOpenDetail }) {
  const { plan, index, nodes } = round;
  const node = nodes[0];
  const matches = node.matchIds.map((id) => state?.matches?.[id - 1]).filter(Boolean);
  const pendingText = matches.length
    ? `Đã xác nhận ${matches.filter((m) => m.winner !== null).length}/${plan.matches} trận`
    : 'Chờ bốc thăm và xếp sân';

  return (
    <section className="full-stage playin-stage">
      <h3>
        Vòng {index} · Sơ loại · {plan.n} đội
      </h3>
      <div className="ref-board" data-ref-round={index}>
        <svg className="overview-wire" aria-hidden="true" />
        <div className="ref-row" style={{ '--row-width': '42%' }}>
          <section
            className={`ref-card ref-keep ${onOpenDetail ? 'is-clickable' : ''}`}
            data-ref={node.nodeId}
            data-detail={`detail:${node.nodeId}`}
            onClick={onOpenDetail ? () => onOpenDetail(node.nodeId) : undefined}
          >
            <button
              className="ref-open"
              type="button"
              aria-haspopup="dialog"
              onClick={(e) => {
                e.stopPropagation();
                onOpenDetail?.(node.nodeId);
              }}
            >
              <span className="ref-label">
                Bảng A · Lượt 1 – {plan.n} đội
              </span>
              <span className="ref-label ref-label-1" style={{ display: 'block' }}>
                Bốc thăm · {plan.matches} trận
              </span>
              <small>{pendingText}</small>
            </button>
          </section>
        </div>
        <div className="ref-row" style={{ '--row-width': '76%' }}>
          <section
            className={`ref-card ref-result ref-in ${onOpenDetail ? 'is-clickable' : ''}`}
            data-ref={`${node.nodeId}-0`}
            data-detail={`detail:${node.nodeId}:0`}
            onClick={onOpenDetail ? () => onOpenDetail(node.nodeId, 0) : undefined}
          >
            <button
              className="ref-open"
              type="button"
              aria-haspopup="dialog"
              onClick={(e) => {
                e.stopPropagation();
                onOpenDetail?.(node.nodeId, 0);
              }}
            >
              <span className="ref-label">{plan.matches} đội thắng · Đi tiếp</span>
              <small style={{ display: 'block' }}>
                {matches.filter((m) => m.winner !== null).length}/{plan.matches} đội đã xác định
              </small>
            </button>
          </section>
          <section
            className={`ref-card ref-result ref-out ${onOpenDetail ? 'is-clickable' : ''}`}
            data-ref={`${node.nodeId}-1`}
            data-detail={`detail:${node.nodeId}:1`}
            onClick={onOpenDetail ? () => onOpenDetail(node.nodeId, 1) : undefined}
          >
            <button
              className="ref-open"
              type="button"
              aria-haspopup="dialog"
              onClick={(e) => {
                e.stopPropagation();
                onOpenDetail?.(node.nodeId, 1);
              }}
            >
              <span className="ref-label">{plan.matches} đội thua · Bị loại</span>
              <small style={{ display: 'block' }}>
                {round.X?.length ?? 0}/{plan.matches} đội đã xác định
              </small>
            </button>
          </section>
        </div>
        {plan.automatic > 0 && <small>{plan.automatic} đội miễn đấu đi tiếp</small>}
      </div>
      <div className="playin-link">
        <svg aria-hidden="true" style={{ height: 28, width: '100%', display: 'block' }}>
          <path fill="none" stroke="#249b55" strokeWidth="2" />
        </svg>
        <span>
          {plan.next} đội vào Vòng {index + 1}
        </span>
      </div>
    </section>
  );
}

function AllTournamentTree({ rounds, state, player, onOpenDetail }) {
  const treeRef = useRef(null);
  const terminalNames = {
    Q: 'Suất đi tiếp',
    X: 'Bị loại',
    CHAMPION: 'Giải nhất',
    RUNNER_UP: 'Giải nhì',
    THIRD_PLACE: 'Giải ba',
    FOURTH_PLACE: 'Hạng tư',
  };

  const { stagesData, edges } = useMemo(() => {
    const computedEdges = [];
    const contains = (id) => player !== null && state && team(state, id).players.includes(player);
    const list = rounds.map((plan, i) => {
      const index = i + 1;
      const round = state?.rounds?.[i];
      const nodes = round?.nodes ?? TournamentGraph.nodes(plan, index);
      const end = (id) => `V${index}-${id}`;
      for (const n of nodes) {
        for (const [kind, dest] of [
          ['win', n.winnerDestination],
          ['loss', n.loserDestination],
        ]) {
          if (!dest) continue;
          const matches = (n.matchIds ?? []).map((id) => state?.matches?.[id - 1]).filter(Boolean);
          const picked = matches.some((m) => m.winner !== null && contains(m.teams[kind === 'win' ? m.winner : 1 - m.winner]));
          computedEdges.push([n.nodeId, terminalNames[dest] ? end(dest) : dest, kind, picked]);
        }
      }
      if (plan.next && i + 1 < rounds.length) {
        computedEdges.push([end('Q'), `V${index + 1}-L1-N1`, 'advance', round?.Q?.some((t) => contains(t.id)) ?? false]);
      }
      if (plan.automatic) {
        computedEdges.push([end('BYE'), end('Q'), 'advance', round?.byes?.some(contains) ?? false]);
      }
      const layers = [...new Set(nodes.map((n) => n.layerIndex))];
      const terminals = plan.next ? ['Q', 'X'] : plan.kind === 'knockout-final' ? ['CHAMPION', 'RUNNER_UP'] : ['CHAMPION', 'RUNNER_UP', 'THIRD_PLACE', 'FOURTH_PLACE'];
      return { plan, index, round, nodes, layers, terminals, end };
    });
    return { stagesData: list, edges: computedEdges };
  }, [rounds, state, player]);

  useLayoutEffect(() => {
    const draw = () => drawAllTreeLines(treeRef.current, edges);
    draw();
    const ro = new ResizeObserver(draw);
    if (treeRef.current) ro.observe(treeRef.current);
    return () => ro.disconnect();
  }, [edges]);

  const contains = (id) => player !== null && state && team(state, id).players.includes(player);

  return (
    <>
      <div className="all-tree-legend">
        <span>Nhánh thắng</span>
        <span>Nhánh thua</span>
        <span>Đi tiếp / miễn đấu</span>
      </div>
      <div className="all-tree-scroll" tabIndex={0} aria-label="Sơ đồ nhánh toàn giải, cuộn ngang nếu cần">
        <div ref={treeRef} className="all-tree">
          <svg aria-hidden="true" />
          {stagesData.map(({ plan, index, round, nodes, layers, terminals, end }) => (
            <section key={index} className="all-tree-stage">
              <h3>
                {roundName(plan, index)} <small>{plan.n} đội</small>
              </h3>
              {layers.map((layer) => (
                <div key={layer} className="all-tree-row">
                  {nodes
                    .filter((n) => n.layerIndex === layer)
                    .map((n) => {
                      const matches = (n.matchIds ?? []).map((id) => state?.matches?.[id - 1]).filter(Boolean);
                      const pendingCount = matches.filter((m) => m.winner === null).length;
                      const isLive = matches.some((m) => m.live && m.winner === null);
                      const isDone = matches.length > 0 && pendingCount === 0;
                      const isLocked = matches.length === 0 && !(n.teamIds?.length || n.incoming?.length);
                      const stateCls = isLive
                        ? 'all-tree-live'
                        : pendingCount > 0
                          ? 'all-tree-action'
                          : isDone
                            ? 'all-tree-done'
                            : isLocked
                              ? 'all-tree-locked'
                              : '';
                      return (
                        <button
                          key={n.nodeId}
                          type="button"
                          disabled={isLocked}
                          className={`all-tree-card ${isLocked ? '' : 'all-tree-btn'} ${stateCls} ${n.teamIds?.some(contains) ? 'all-tree-picked' : ''}`}
                          data-tree-node={n.nodeId}
                          onClick={() => !isLocked && onOpenDetail?.(n.nodeId)}
                        >
                          <strong>{nodeTitle(n, nodes)}</strong>
                          <small>
                            {n.actualTeamCount || n.expectedTeamCount} đội · {plan.kind === 'round-robin' ? plan.matches : n.expectedTeamCount / 2} trận · Lượt {layer}
                          </small>
                          {pendingCount > 0 && (
                            <span className="action-pointer is-blue" style={{ marginTop: 4 }}>
                              👇 Bấm · {pendingCount} trận chờ
                            </span>
                          )}
                          {isDone && (
                            <span className="ref-action-pill is-done" style={{ marginTop: 4 }}>
                              ✓ Đã xong
                            </span>
                          )}
                          {isLocked && (
                            <span className="ref-locked-hint" style={{ marginTop: 2 }}>
                              🔒 Chưa mở
                            </span>
                          )}
                        </button>
                      );
                    })}
                  {layer === 1 && plan.automatic > 0 && (
                    <div
                      className={`all-tree-card all-tree-bye ${round?.byes?.some(contains) ? 'all-tree-picked' : ''}`}
                      data-tree-node={end('BYE')}
                    >
                      <strong>Miễn đấu</strong>
                      <small>{plan.automatic} đội</small>
                    </div>
                  )}
                </div>
              ))}
              <div className={`all-tree-row all-tree-end ${plan.next ? 'all-tree-exits' : ''}`}>
                {terminals.map((id) => {
                  const picked =
                    id === 'Q' || id === 'X'
                      ? round?.[id]?.some((t) => contains(t.id))
                      : state?.podium?.[id] && contains(state.podium[id]);
                  return (
                    <div
                      key={id}
                      className={`all-tree-card ${id === 'X' ? 'all-tree-out' : 'all-tree-in'} ${picked ? 'all-tree-picked' : ''}`}
                      data-tree-node={end(id)}
                    >
                      <strong>{terminalNames[id]}</strong>
                      <small>{id === 'Q' ? plan.next : id === 'X' ? plan.n - plan.next : 1} đội</small>
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      </div>
    </>
  );
}

export function WholeBracket({ rounds, state, player, isViewer = false, onOpenDetail, onOpenRoundDraw, onResolveRule }) {
  const hostRef = useRef(null);

  const stages = useMemo(
    () => rounds.map((plan, i) => state?.rounds?.[i] ?? { index: i + 1, plan, nodes: TournamentGraph.nodes(plan, i + 1) }),
    [rounds, state]
  );

  const firstStandard = stages.findIndex(usesReferenceTree);
  const useAllRef = firstStandard >= 0 && stages.slice(firstStandard).every(usesReferenceTree);

  useLayoutEffect(() => {
    const draw = () => drawPlayinLinks(hostRef.current);
    draw();
    const ro = new ResizeObserver(draw);
    if (hostRef.current) ro.observe(hostRef.current);
    return () => ro.disconnect();
  }, [stages]);

  if (!useAllRef) {
    return <AllTournamentTree rounds={rounds} state={state} player={player} onOpenDetail={onOpenDetail} />;
  }

  return (
    <div ref={hostRef}>
      <div className="ref-legend">
        <span>🟨 Đang diễn ra</span>
        <span>⬜ Chưa có nhánh</span>
        <span>🟪 Đảo người</span>
        <span>🟦 Giữ cặp</span>
        <span>🟩 Đi tiếp</span>
        <span>🟥 Bị loại</span>
      </div>
      <div className="full-bracket" tabIndex={0} aria-label="Sơ đồ toàn giải từ trên xuống">
        {stages.slice(0, firstStandard).map((round) =>
          round.plan.kind === 'adaptive' ? (
            <AdaptiveStage key={round.index} round={round} state={state} isViewer={isViewer} pickedPlayer={player} onOpenDetail={onOpenDetail} onResolveRule={onResolveRule} />
          ) : (
            <PlayinStage key={round.index} round={round} state={state} onOpenDetail={onOpenDetail} />
          )
        )}
        {stages.slice(firstStandard).map((r) => (
          <section key={r.index} className="full-stage">
            <h3>
              Vòng {r.index} · {r.plan.n} đội{r.plan.kind === 'medal' ? ' · Tranh giải' : ''}
            </h3>
            <ReferenceTree round={r} state={state} isViewer={isViewer} pickedPlayer={player} all onOpenDetail={onOpenDetail} onOpenRoundDraw={onOpenRoundDraw} />
            {r.plan.next > 0 && (
              <div className="full-link">
                {r.plan.next} đội vào Vòng {r.index + 1}
              </div>
            )}
          </section>
        ))}
      </div>
    </div>
  );
}
