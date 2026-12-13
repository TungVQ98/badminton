import React from 'react';
import { Check, Edit3, Minus, Play, Plus } from 'lucide-react';
import { power, team } from '../../engine/tournamentEngine.js';
import { courtNumber, matchGroup } from '../../utils/formatters.js';
import { LiveTimer, formatElapsedSeconds } from './LiveTimer.jsx';
import { TeamBadge } from './TeamBadge.jsx';
import { MatchScoringSummary } from './MatchScoringSummary.jsx';

export function MatchCard({ state, match, isViewer = false, hideEdit = false, hideStatus = false, search = '', onStart, onWin, onEdit, onSetBestOf, onAdjustScore }) {
  const isLive = !!match.live && match.winner === null;
  const statusLabel = match.winner !== null ? 'Đã xác nhận' : isLive ? '● Đang đánh' : 'Chờ đánh';
  const isMedalFirstGame = state?.rounds?.[match.roundId - 1]?.plan?.kind === 'medal' && match.winner === null && !match.live && (!match.seriesGame || match.seriesGame === 1);
  const liveScores = Array.isArray(match.liveScores) ? match.liveScores : [0, 0];

  return (
    <article className={`match-card ${isLive ? 'match-card-live' : ''}`}>
      <div className="match-card-head">
        <strong>
          {matchGroup(state, match)} · Trận {match.id}
          {match.bestOf > 1 ? ` (Lượt ${match.seriesGame}/${match.bestOf})` : ''} · Sân{' '}
          {isViewer ? match.court : courtNumber(state, match.court)} · Phút {match.start}–{match.end}
        </strong>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          {isLive && match.startedAt && <LiveTimer startedAt={match.startedAt} />}
          {match.winner !== null && match.durationSec !== undefined && (
            <small>⏱ {formatElapsedSeconds(match.durationSec)}</small>
          )}
          {!hideStatus && <small className={isLive ? 'match-live-pill' : ''}>{statusLabel}</small>}
        </div>
      </div>
      <MatchScoringSummary match={match} />

      {match.teams.map((tid, sideIndex) => {
        const t = team(state, tid);
        const isWin = match.winner === sideIndex;
        const isLost = match.winner !== null && match.winner !== sideIndex;

        return (
          <div key={tid} className={`match-side ${isWin ? 'win' : isLost ? 'lost' : ''}`}>
            <div className="match-side-top">
              <TeamBadge state={state} teamId={tid} search={search} />
              {isLive && (
                <div className="live-stepper" aria-label={`Điểm trực tiếp Team ${sideIndex + 1}`}>
                  {!isViewer && onAdjustScore && (
                    <button type="button" className="btn-step" aria-label="Trừ 1 điểm" onClick={() => onAdjustScore(match.id, sideIndex, -1)}>
                      <Minus size={13} />
                    </button>
                  )}
                  <span className="live-score-num">{liveScores[sideIndex] ?? 0}</span>
                  {!isViewer && onAdjustScore && (
                    <button type="button" className="btn-step is-plus" aria-label="Cộng 1 điểm" onClick={() => onAdjustScore(match.id, sideIndex, 1)}>
                      <Plus size={13} />
                    </button>
                  )}
                </div>
              )}
            </div>
            <small>
              Lực {power(state, t.players)} · {state.c?.format === 'fixed' ? 'Cặp cố định' : `${match.cycle[sideIndex]}/2 trước trận`} · Tổng trận trước:{' '}
              {t.players.map((i) => match.totals[i]).join(' / ')}
            </small>
            {match.winner === null ? (
              !isViewer && !match.scoring && onWin && (
                <div>
                  <button type="button" className="btn-primary btn-sm" onClick={() => onWin(match.id, sideIndex)}>
                    Chọn đội này thắng
                  </button>
                </div>
              )
            ) : isWin ? (
              <strong>
                <Check size={14} style={{ verticalAlign: 'text-bottom' }} /> Thắng
              </strong>
            ) : (
              <small>Thua</small>
            )}
          </div>
        );
      })}

      {match.score && <div><strong>Tỷ số:</strong> {match.score}</div>}

      {!isViewer && isMedalFirstGame && onSetBestOf && (
        <div className="quick-score-row" style={{ marginTop: 4 }}>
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

      {!isViewer && (
        <div className="btn-row" style={{ margin: '2px 0 0' }}>
          {isLive && match.scoring && onWin && (
            <button type="button" className="btn-primary btn-sm" onClick={() => onWin(match.id)}>Xác nhận séc</button>
          )}
          {match.winner === null && !match.live && onStart && (
            <button type="button" className="btn-sm" onClick={() => onStart(match.id)}>
              <Play size={13} /> Đánh dấu bắt đầu
            </button>
          )}
          {match.winner !== null && !hideEdit && onEdit && (
            <button type="button" className="btn-sm" onClick={() => onEdit(match.id)}>
              <Edit3 size={13} /> Sửa kết quả
            </button>
          )}
        </div>
      )}
    </article>
  );
}
