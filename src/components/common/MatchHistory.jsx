import React from 'react';
import { courtNumber, matchGroup } from '../../utils/formatters.js';
import { TeamBadge } from './TeamBadge.jsx';

function HistoryScore({ match }) {
  if (!match.score) return '—';
  const sets = match.score.split(/[,;\n]+/).map(set => set.trim().match(/^(\d+)\s*[-–—:]\s*(\d+)$/));
  if (!sets.every(Boolean)) return match.score;
  return <div className="history-score">
    {sets.map(([, left, right], index) => <div key={index}>
      <span className={match.winner === 0 ? 'history-winning-score' : undefined}>{left}</span>
      <span aria-hidden="true">–</span>
      <span className={match.winner === 1 ? 'history-winning-score' : undefined}>{right}</span>
    </div>)}
  </div>;
}

export function MatchHistory({ state, onEdit, onViewCourts }) {
  const played = state.matches.filter(match => match.winner !== null)
    .sort((a, b) => (b.endedAt ?? 0) - (a.endedAt ?? 0) || b.id - a.id);

  return (
    <details className="panel-details">
      <summary>Lịch sử trận đấu ({played.length})</summary>
      {played.length ? <div className="round-standings">
        <table>
          <thead><tr><th>Trận</th><th>Sân</th><th>Đội 1</th><th className="history-score-heading">Tỷ số</th><th>Đội 2</th><th>Đội thắng</th>{onEdit && <th>Thao tác</th>}</tr></thead>
          <tbody>{played.map(match => <tr key={match.id}>
            <th scope="row">Trận {match.id}<br /><small>{matchGroup(state, match)}</small></th>
            <td>{match.playedCourt ?? courtNumber(state, match.court)}</td>
            <td className={match.winner === 0 ? 'history-winning-team' : undefined}><TeamBadge state={state} teamId={match.teams[0]} /></td>
            <td><HistoryScore match={match} /></td>
            <td className={match.winner === 1 ? 'history-winning-team' : undefined}><TeamBadge state={state} teamId={match.teams[1]} /></td>
            <td><TeamBadge state={state} teamId={match.teams[match.winner]} /></td>
            {onEdit && <td><button type="button" className="btn-sm" onClick={() => onEdit(match.id)}
              aria-label={`Sửa kết quả trận ${match.id}`}>Sửa kết quả</button></td>}
          </tr>)}</tbody>
        </table>
      </div> : <p>Chưa có trận nào đã lưu kết quả.</p>}
      {onViewCourts && <button type="button" className="btn-sm" onClick={onViewCourts}>Xem tất cả trận theo sân</button>}
    </details>
  );
}
