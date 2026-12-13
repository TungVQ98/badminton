import React, { useState } from 'react';
import { Check, Edit3, Minus, Play, Plus } from 'lucide-react';
import { TournamentGraph, roundLedger, team, waitingRotations } from '../../engine/tournamentEngine.js';
import { courtNumber, destLabel, nodeTitle, rankLabel } from '../../utils/formatters.js';
import { DisplayTeam, DrawBlock, referenceOutcome } from '../bracket/BracketHelpers.jsx';
import { LiveTimer, formatElapsedSeconds } from '../common/LiveTimer.jsx';
import { MatchScoringSummary } from '../common/MatchScoringSummary.jsx';

function QuickMatchCard({ state, match, round, node, isViewer, onStart, onQuickSave, onEdit, onSetBestOf, onAdjustScore }) {
  const [scoreText, setScoreText] = useState(match.score ?? '');
  const [error, setError] = useState('');
  const isLive = !!match.live && match.winner === null;
  const liveScores = Array.isArray(match.liveScores) ? match.liveScores : [0, 0];

  const handlePickTeam = (sideIndex) => {
    setError('');
    try {
      onQuickSave(match.id, sideIndex, scoreText);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleSaveScoreOnly = (e) => {
    e.preventDefault();
    setError('');
    try {
      onQuickSave(match.id, match.winner ?? 0, scoreText);
      setScoreText('');
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <article className={`v-match ${match.live && match.winner === null ? 'v-match-live' : match.winner === null ? 'v-match-pending' : ''}`} data-match={match.id}>
      <header>
        <b>
          Trận {match.id}
          {match.bestOf > 1 ? ` (Lượt ${match.seriesGame}/${match.bestOf})` : ''} · Sân{' '}
          {isViewer ? match.court : courtNumber(state, match.court)}
        </b>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          {isLive && match.startedAt && <LiveTimer startedAt={match.startedAt} />}
          {match.winner !== null && match.durationSec !== undefined && (
            <small>⏱ {formatElapsedSeconds(match.durationSec)}</small>
          )}
          <small>
            {match.winner !== null ? 'Đã xác nhận' : isLive ? '● Đang đấu' : 'Chờ đấu'} · phút {match.start}–{match.end}
          </small>
        </div>
      </header>
      <MatchScoringSummary match={match} />

      {match.teams.map((tid, j) => {
        const done = match.winner !== null;
        const won = match.winner === j;
        const d = won ? node.winnerDestination : node.loserDestination;
        let destText = 'Chờ kết quả';
        if (done) {
          if (round.X?.some((row) => row.id === tid)) destText = 'Bị loại';
          else if (round.needsRule) destText = 'Chờ BTC chốt lượt sau';
          else if (round.plan.kind === 'adaptive' && node.layerIndex < 3) destText = 'Tính thành tích 2 trận đầu';
          else if (d === 'Q') destText = 'Khóa vé';
          else if (d === 'X') destText = 'Bị loại';
          else if (d.startsWith('V')) {
            const target = round.nodes.find((x) => x.nodeId === d);
            destText = `Đến ${target ? nodeTitle(target, round.nodes) : d}`;
          } else destText = destLabel(d);
        }

        return (
          <div key={tid} className={`v-side ${done ? (won ? 'won' : 'lost') : ''}`}>
            <div className="match-side-top">
              <DisplayTeam state={state} teamId={tid} isViewer={isViewer} />
              {isLive && (
                <div className="live-stepper" aria-label={`Điểm trực tiếp Team ${j + 1}`}>
                  {!isViewer && onAdjustScore && (
                    <button type="button" className="btn-step" aria-label="Trừ 1 điểm" onClick={() => onAdjustScore(match.id, j, -1)}>
                      <Minus size={13} />
                    </button>
                  )}
                  <span className="live-score-num">{liveScores[j] ?? 0}</span>
                  {!isViewer && onAdjustScore && (
                    <button type="button" className="btn-step is-plus" aria-label="Cộng 1 điểm" onClick={() => onAdjustScore(match.id, j, 1)}>
                      <Plus size={13} />
                    </button>
                  )}
                </div>
              )}
            </div>
            {done ? (
              <b>
                {won ? '✓ THẮNG' : '↘ THUA'} · {destText}
              </b>
            ) : (
              !isViewer && !match.scoring &&
              onQuickSave && (
                <button type="button" className="btn-primary btn-sm" style={{ marginTop: 6 }} onClick={() => handlePickTeam(j)}>
                  <Check size={13} /> Chọn Team {j + 1} thắng
                </button>
              )
            )}
          </div>
        );
      })}

      {match.winner === null && !match.live && !isViewer && round.plan.kind === 'medal' && (!match.seriesGame || match.seriesGame === 1) && onSetBestOf && (
        <div className="quick-score-row" style={{ marginTop: 6 }}>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12.5, fontWeight: 700 }}>
            <span>Số trận cặp này:</span>
            <select
              value={match.bestOf ?? 1}
              onChange={(e) => onSetBestOf(match.id, Number(e.target.value))}
              style={{ padding: '4px 8px', fontSize: 12.5 }}
            >
              <option value={1}>1 trận (Thắng 1)</option>
              <option value={3}>3 trận (Thắng 2/3)</option>
              <option value={5}>5 trận (Thắng 3/5)</option>
            </select>
          </label>
        </div>
      )}

      {match.winner === null && !isViewer && onQuickSave && (
        <form onSubmit={handleSaveScoreOnly} className="quick-score-row">
          <input
            type="text"
            value={scoreText}
            onChange={(e) => setScoreText(e.target.value)}
            placeholder={match.scoring ? match.liveScores?.join('-') : 'Tỷ số (tùy chọn): 21-9 hoặc 9-21'}
            aria-label={`Tỷ số trận ${match.id}`}
          />
          {(match.scoring || scoreText.trim()) && (
            <button type="submit" className="btn-primary btn-sm">
              {match.scoring ? 'Xác nhận séc' : 'Lưu tỷ số'}
            </button>
          )}
          {!match.live && onStart && (
            <button type="button" className="btn-sm" onClick={() => onStart(match.id)}>
              <Play size={13} /> Bắt đầu
            </button>
          )}
        </form>
      )}

      {error && (
        <p className="callout callout-danger" role="alert" style={{ margin: '6px 0 0', padding: '6px 8px', fontSize: 12.5 }}>
          {error}
        </p>
      )}

      {match.score && <div style={{ marginTop: 4 }}><strong>Tỷ số:</strong> {match.score}</div>}

      {!isViewer && match.winner !== null && onEdit && (
        <div style={{ marginTop: 6 }}>
          <button type="button" className="btn-sm" onClick={() => onEdit(match.id)}>
            <Edit3 size={13} /> Sửa kết quả
          </button>
        </div>
      )}
    </article>
  );
}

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
  onStart,
  onQuickSave,
  onEdit,
  onSetBestOf,
  onAdjustScore,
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

        {(!output || matches.length > 0) && (
          <section style={{ marginBottom: 16 }}>
            <h3>{output ? 'Trận đã phân nhánh' : 'Các trận trong bảng (chọn đội thắng trực tiếp)'}</h3>
            {matches.length > 0 ? (
              <div className="ref-dialog-matches">
                {matches.map((m) => (
                  <QuickMatchCard
                    key={m.id}
                    state={state}
                    match={m}
                    round={round}
                    node={node}
                    isViewer={isViewer}
                    onStart={onStart}
                    onQuickSave={onQuickSave}
                    onEdit={onEdit}
                    onSetBestOf={onSetBestOf}
                    onAdjustScore={onAdjustScore}
                  />
                ))}
              </div>
            ) : (
              <p>Chưa có lịch đấu cho nhóm này.</p>
            )}
          </section>
        )}

        {waiting && (
          <section style={{ marginBottom: 14 }}>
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
          <div style={{ marginBottom: 12 }}>
            <DrawBlock state={state} draw={draw} isViewer={isViewer} onOpenLottery={onOpenLottery} />
          </div>
        )}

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
      </div>
    </div>
  );
}
