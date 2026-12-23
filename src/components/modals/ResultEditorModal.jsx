import React, { useState } from 'react';
import { resolveScoreAndWinner, team } from '../../engine/tournamentEngine.js';
import { matchGroup } from '../../utils/formatters.js';
import { TeamBadge } from '../common/TeamBadge.jsx';

export function ResultEditorModal({ state, modal, onClose, onSubmit }) {
  const match = modal ? state?.matches?.[modal.matchId - 1] : null;
  if (!match) return null;
  return <ResultEditor key={match.id} state={state} modal={modal} match={match} onClose={onClose} onSubmit={onSubmit} />;
}

function ResultEditor({ state, modal, match, onClose, onSubmit }) {
  const isNew = match.winner === null;
  const selectedWinner = isNew ? modal.selectedWinner : undefined;
  const winnerLocked = selectedWinner === 0 || selectedWinner === 1;
  const scoreRequired = state.rounds[match.roundId - 1]?.plan.kind === 'round-robin';
  const [winner, setWinner] = useState(isNew ? (modal.selectedWinner ?? 0) : match.winner);
  const [score, setScore] = useState(match.score ?? '');
  const [error, setError] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    setError('');
    try {
      if (winnerLocked && !match.scoring && resolveScoreAndWinner(score, selectedWinner).winner !== selectedWinner) {
        throw new Error('Tỷ số chưa khớp với đội thắng đã chọn. Nhập tỷ số theo thứ tự hai đội ở trên.');
      }
      onSubmit(match.id, winnerLocked ? selectedWinner : winner, score, modal.openedState);
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="modal-backdrop" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal-card" role="dialog" aria-modal="true" aria-labelledby="result-editor-title">
        <div className="modal-head">
          <h2 id="result-editor-title">
            {isNew ? 'Ghi' : 'Sửa'} kết quả trận {match.id} · {matchGroup(state, match)}
          </h2>
          <button type="button" className="btn-sm" onClick={onClose}>
            Đóng
          </button>
        </div>

        <form onSubmit={handleSubmit} className="result-form">
          <ol style={{ paddingLeft: 20, margin: '8px 0 14px' }}>
            {match.teams.map((tid) => (
              <li key={tid} style={{ marginBottom: 4 }}>
                <TeamBadge state={state} teamId={tid} />
              </li>
            ))}
          </ol>

          <div className="fields" style={{ gridTemplateColumns: '1fr' }}>
            {winnerLocked && <div>
              <strong>Đội thắng đã chọn</strong>
              <div><TeamBadge state={state} teamId={match.teams[selectedWinner]} /></div>
            </div>}
            {!match.scoring && !winnerLocked && <label>
              Đội thắng
              <select id="result-winner" value={winner} onChange={(e) => setWinner(Number(e.target.value))}>
                {match.teams.map((tid, j) => (
                  <option key={tid} value={j}>
                    {team(state, tid)
                      .players.map((i) => state.players[i].name)
                      .join(' + ')}
                  </option>
                ))}
              </select>
            </label>}

            <label>
              {match.scoring ? isNew ? 'Tỷ số séc đang đánh' : 'Tỷ số tất cả các séc'
                : scoreRequired ? 'Tỷ số theo thứ tự hai đội' : 'Tỷ số theo thứ tự hai đội (tùy chọn)'}
              <input
                id="result-score"
                autoFocus
                required={scoreRequired && (!match.scoring || !isNew)}
                value={score}
                onChange={(e) => {
                  const val = e.target.value;
                  setScore(val);
                  try {
                    if (!winnerLocked && val.trim()) {
                      const resolved = resolveScoreAndWinner(val, winner);
                      setWinner(resolved.winner);
                    }
                  } catch {}
                }}
                placeholder={match.scoring && isNew ? match.liveScores?.join('-') : '21-9 hoặc 9-21'}
                autoComplete="off"
              />
              <small>{match.scoring
                ? isNew ? 'Để trống để xác nhận điểm trực tiếp.' : 'Nhập các séc theo thứ tự, cách nhau bằng dấu phẩy.'
                : scoreRequired ? 'Nhập tỷ số để tính hiệu số điểm cầu. Cách nhau bằng dấu phẩy nếu có nhiều séc.'
                  : winnerLocked ? 'Có thể để trống tỷ số để lưu đội thắng đã chọn.'
                    : 'Có thể để trống nếu chỉ chọn đội thắng. Khi nhập tỷ số, hệ thống xác định đội thắng.'}</small>
            </label>
          </div>

          {error && (
            <p className="callout callout-danger" role="alert">
              {error}
            </p>
          )}

          <div className="btn-row" style={{ justifyContent: 'flex-end' }}>
            <button type="button" onClick={onClose}>
              Hủy
            </button>
            <button type="submit" className="btn-primary">
              {isNew && match.scoring ? (match.scoring.sets === 1 ? 'Lưu kết quả' : 'Lưu tỷ số séc') : 'Lưu kết quả'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
