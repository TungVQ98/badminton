import React from 'react';
import { TournamentGraph, roundLedger, team, waitingRotations } from '../../engine/tournamentEngine.js';
import { nodeTitle, rankLabel } from '../../utils/formatters.js';
import { DisplayTeam, DrawBlock, FullMatch, referenceOutcome } from '../bracket/BracketHelpers.jsx';

export function NodeDetailModal({
  state,
  cfg,
  modal,
  isViewer = false,
  rotationDraft,
  onClose,
  onPreviewRotate,
  onConfirmRotate,
  onOpenLottery,
  onWin,
  onEdit,
}) {
  if (!modal) return null;
  const { nodeId, branch } = modal;
  const index = Number(/^V(\d+)-/.exec(nodeId)?.[1]);
  const plan = (state?.plan?.rounds ?? TournamentGraph.plan(cfg).rounds)[index - 1];
  const round = state?.rounds?.[index - 1] ?? (plan ? { index, plan, nodes: TournamentGraph.nodes(plan, index), Q: [], X: [] } : null);
  const node = round?.nodes?.find((n) => n.nodeId === nodeId);
  if (!node) return null;

  const output = branch === undefined ? null : referenceOutcome(state, node, branch);
  const matches = output?.matches ?? node.matchIds.map((id) => state?.matches?.[id - 1]).filter(Boolean);
  const ids = output?.teams ?? (node.teamIds?.length ? node.teamIds : node.incoming ?? []);
  const draw = state?.draws?.find((d) => d.nodeId === nodeId);
  const waiting = !isViewer && !output && waitingRotations(state).some((n) => n.nodeId === nodeId);
  const target = output && round.nodes.find((n) => n.nodeId === output.dest);
  const outcomeLabel = rankLabel(output?.dest) ?? (output?.dest === 'Q' ? 'Đi tiếp' : output?.dest === 'X' ? 'Bị loại' : branch === 0 ? 'Nhánh thắng' : 'Nhánh thua');
  const draft = waiting && rotationDraft?.source === state && rotationDraft.nodeId === nodeId ? rotationDraft : null;
  const points = waiting ? roundLedger(state, round.index) : [];

  const incomplete =
    state &&
    node.inputSources
      .flatMap((source) => round.nodes.find((n) => n.nodeId === source.nodeId)?.matchIds ?? [])
      .filter((id) => state.matches[id - 1]?.winner === null);

  const statusText = output
    ? `${ids.length}/${node.expectedTeamCount / 2} đội đã xác định${target ? ` · Đến ${nodeTitle(target, round.nodes)}` : ''}`
    : `${matches.filter((m) => m.winner !== null).length}/${node.expectedTeamCount / 2} trận đã xác nhận · ${
        node.drawRequired ? (node.layerIndex === 1 ? 'Bốc thăm' : 'Đảo người') : 'Giữ cặp'
      }`;

  return (
    <div className="modal-backdrop" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal-card" role="dialog" aria-modal="true" aria-labelledby="reference-detail-title">
        <div className="modal-head">
          <div>
            <small>
              Vòng {round.index} · Lượt {node.layerIndex}
            </small>
            <h2 id="reference-detail-title">
              {nodeTitle(node, round.nodes)}
              {output ? ` · ${outcomeLabel}` : ''}
            </h2>
            <p>{statusText}</p>
          </div>
          <button type="button" className="btn-sm" onClick={onClose}>
            Đóng
          </button>
        </div>

        <section>
          <h3>{branch === undefined ? 'Đội trong nhóm' : outcomeLabel}</h3>
          {ids.length > 0 ? (
            <div className="ref-dialog-teams">
              {ids.map((id) => (
                <DisplayTeam key={id} state={state} teamId={id} isViewer={isViewer} />
              ))}
            </div>
          ) : round.plan.kind === 'playin' && !output ? (
            <p>Chờ bốc thăm và xếp sân.</p>
          ) : (
            <p>Chờ kết quả nhánh nguồn.</p>
          )}
        </section>

        {waiting && (
          <section style={{ marginTop: 14 }}>
            <h3>VĐV trước khi đảo</h3>
            <ul>
              {ids
                .flatMap((id) => team(state, id).players)
                .map((pid) => {
                  const player = state.players[pid];
                  return (
                    <li key={pid}>
                      {player.name} · {player.skillLevel} · {points[pid]?.points ?? 0} điểm vòng
                    </li>
                  );
                })}
            </ul>
            <p>Đủ điều kiện đảo người. Chỉ tạo lịch khi BTC xác nhận.</p>
            {draft ? (
              <div className="callout callout-info">
                <h4 style={{ marginTop: 0 }}>Kết quả bốc thăm đề xuất</h4>
                <ol>
                  {draft.teams.map((players, idx) => (
                    <li key={idx}>
                      {players.map((pid) => `${state.players[pid].name} (${state.players[pid].skillLevel})`).join(' + ')}
                    </li>
                  ))}
                </ol>
                <div className="btn-row">
                  {draft.attempt < 128 && (
                    <button type="button" onClick={() => onPreviewRotate(nodeId)}>
                      Bốc thăm lại
                    </button>
                  )}
                  <button type="button" className="btn-primary" onClick={() => onConfirmRotate(nodeId)}>
                    Xác nhận bốc thăm
                  </button>
                </div>
              </div>
            ) : (
              <button type="button" className="btn-primary" onClick={() => onPreviewRotate(nodeId)}>
                Bốc thăm &amp; đảo người
              </button>
            )}
          </section>
        )}

        {!waiting && !isViewer && !output && node.nodeStatus === 'PENDING' && (
          <p role="status" className="callout callout-warn">
            {round.needsRule ??
              (incomplete?.length
                ? `Chưa xác nhận các trận: ${incomplete.map((id) => `#${id}`).join(', ')}`
                : `Chờ nhánh nguồn (${node.incoming?.length ?? 0}/${node.expectedTeamCount} đội).`)}
          </p>
        )}

        {!waiting && !output && draw && (
          <div style={{ marginTop: 12 }}>
            <DrawBlock state={state} draw={draw} isViewer={isViewer} onOpenLottery={onOpenLottery} />
          </div>
        )}

        {(!output || matches.length > 0) && (
          <section style={{ marginTop: 14 }}>
            <h3>{output ? 'Trận đã phân nhánh' : 'Các trận trong nhóm'}</h3>
            {matches.length > 0 ? (
              <div className="ref-dialog-matches">
                {matches.map((m) => (
                  <FullMatch key={m.id} state={state} match={m} round={round} node={node} isViewer={isViewer} onWin={onWin} onEdit={onEdit} />
                ))}
              </div>
            ) : (
              <p>Chưa có lịch đấu cho nhóm này.</p>
            )}
          </section>
        )}
      </div>
    </div>
  );
}
