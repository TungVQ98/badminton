import React, { useEffect, useState } from 'react';
import { resolveScoreAndWinner, team } from '../../engine/tournamentEngine.js';
import { matchGroup } from '../../utils/formatters.js';
import { TeamBadge } from '../common/TeamBadge.jsx';

export function ResultEditorModal({ state, modal, onClose, onSubmit }) {
  const match = modal ? state?.matches?.[modal.matchId - 1] : null;
  const isNew = match?.winner === null;
  const [winner, setWinner] = useState(0);
  const [score, setScore] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!modal || !match) return;
    setWinner(isNew ? (modal.selectedWinner ?? 0) : match.winner);
    setScore(match.score ?? '');
    setError('');
  }, [modal, match, isNew]);

  if (!modal || !match) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    setError('');
    try {
      onSubmit(match.id, Number(winner), score, modal.openedState);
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
            {!match.scoring && <label>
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
              {match.scoring ? isNew ? 'Tỷ số séc đang đánh' : 'Tỷ số tất cả các séc' : 'Tỷ số theo thứ tự hai đội (tùy chọn)'}
              <input
                id="result-score"
                value={score}
                onChange={(e) => {
                  const val = e.target.value;
                  setScore(val);
                  try {
                    if (val.trim()) {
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
              {isNew && match.scoring ? 'Xác nhận séc' : 'Lưu kết quả'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
