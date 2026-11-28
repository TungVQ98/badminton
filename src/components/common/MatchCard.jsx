import React from 'react';
import { Check, Edit3, Play } from 'lucide-react';
import { power, team } from '../../engine/tournamentEngine.js';
import { courtNumber, matchGroup } from '../../utils/formatters.js';
import { TeamBadge } from './TeamBadge.jsx';

export function MatchCard({ state, match, isViewer = false, hideEdit = false, hideStatus = false, search = '', onStart, onWin, onEdit }) {
  const statusLabel = match.winner !== null ? 'Đã xác nhận' : match.live ? 'Đang đánh' : 'Chờ đánh';

  return (
    <article className="match-card">
      <div className="match-card-head">
        <strong>
          {matchGroup(state, match)} · Trận {match.id} · Sân {isViewer ? match.court : courtNumber(state, match.court)} · Phút {match.start}–{match.end}
        </strong>
        {!hideStatus && <small>{statusLabel}</small>}
      </div>

      {match.teams.map((tid, sideIndex) => {
        const t = team(state, tid);
        const isWin = match.winner === sideIndex;
        const isLost = match.winner !== null && match.winner !== sideIndex;

        return (
          <div key={tid} className={`match-side ${isWin ? 'win' : isLost ? 'lost' : ''}`}>
            <TeamBadge state={state} teamId={tid} search={search} />
            <small>
              Lực {power(state, t.players)} · {state.c?.format === 'fixed' ? 'Cặp cố định' : `${match.cycle[sideIndex]}/2 trước trận`} · Tổng trận trước:{' '}
              {t.players.map((i) => match.totals[i]).join(' / ')}
            </small>
            {match.winner === null ? (
              !isViewer && onWin && (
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

      {!isViewer && (
        <div className="btn-row" style={{ margin: '2px 0 0' }}>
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
