import React, { useEffect, useState } from 'react';

export function RoundRosterModal({ state, roundIndex, onClose, onConfirmDraw }) {
  const round = roundIndex && state ? state.rounds[roundIndex - 1] : null;
  const isMedal = round?.plan?.kind === 'medal';
  const [bestOf, setBestOf] = useState(state?.c?.medalBestOf ?? 1);

  useEffect(() => {
    if (roundIndex && state) {
      setBestOf(state.c?.medalBestOf ?? 1);
    }
  }, [roundIndex, state]);

  if (!round?.awaitingDraw) return null;

  return (
    <div className="modal-backdrop" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal-card" role="dialog" aria-modal="true" aria-labelledby="round-draw-title">
        <div className="modal-head">
          <div>
            <h2 id="round-draw-title">
              Vòng {roundIndex} · {round.entry.length} VĐV{isMedal ? ' · Tranh giải' : ''}
            </h2>
            <p>Bốc thăm lại để ghép {round.plan.n} đội mới.</p>
          </div>
          <button type="button" className="btn-sm" onClick={onClose}>
            Đóng
          </button>
        </div>

        {isMedal && (
          <div className="callout callout-info" style={{ marginBottom: 14 }}>
            <label style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10, fontWeight: 700 }}>
              <span>Chọn thể thức số trận (Bán kết / Chung kết / Hạng 3):</span>
              <select value={bestOf} onChange={(e) => setBestOf(Number(e.target.value))}>
                <option value={1}>1 trận (Thắng 1)</option>
                <option value={3}>3 trận (Thắng 2/3 · Đánh 1, 2, 3)</option>
                <option value={5}>5 trận (Thắng 3/5 · Đánh 1..5)</option>
              </select>
            </label>
          </div>
        )}

        <ol className="lottery-teams">
          {round.entry.map((pid, idx) => (
            <li key={pid}>
              <strong>{idx + 1}</strong>
              <span>{state.players[pid].name}</span>
            </li>
          ))}
        </ol>

        <div className="btn-row" style={{ justifyContent: 'flex-end' }}>
          <button type="button" className="btn-primary" onClick={() => onConfirmDraw(roundIndex, isMedal ? bestOf : null)}>
            Bắt đầu bốc thăm
          </button>
        </div>
      </div>
    </div>
  );
}
