import React from 'react';

export function RoundRosterModal({ state, roundIndex, onClose, onConfirmDraw }) {
  const round = roundIndex && state ? state.rounds[roundIndex - 1] : null;
  const isMedal = round?.plan?.kind === 'medal';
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

        <ol className="lottery-teams">
          {round.entry.map((pid, idx) => (
            <li key={pid}>
              <strong>{idx + 1}</strong>
              <span>{state.players[pid].name}</span>
            </li>
          ))}
        </ol>

        <div className="btn-row" style={{ justifyContent: 'flex-end' }}>
          <button type="button" className="btn-primary" onClick={() => onConfirmDraw(roundIndex)}>
            Bắt đầu bốc thăm
          </button>
        </div>
      </div>
    </div>
  );
}
