import React from 'react';
import { courtNumber } from '../../utils/formatters.js';
import { MatchCard } from '../common/MatchCard.jsx';
import { SummaryBar } from './OperationsPage.jsx';

export function CourtsPage({ state, onGoSetup, onStart, onWin, onEdit }) {
  if (!state) {
    return (
      <section>
        <h2>Lịch sân</h2>
        <p>Chưa có giải đang chạy.</p>
        <button type="button" className="btn-primary" onClick={onGoSetup}>
          Thiết lập và nhập VĐV
        </button>
      </section>
    );
  }

  return (
    <section>
      <h2>Trận đã xếp sân</h2>
      <SummaryBar state={state} />
      {Array.from({ length: state.c.courts }, (_, j) => {
        const list = state.matches.filter((m) => m.court === j + 1).sort((a, b) => a.start - b.start);
        return (
          <details key={j} open className="panel-details">
            <summary>
              Sân {courtNumber(state, j + 1)} · {list.length} trận
            </summary>
            <div className="court-grid" style={{ marginTop: 10 }}>
              {list.map((m) => (
                <MatchCard key={m.id} state={state} match={m} onStart={onStart} onWin={onWin} onEdit={onEdit} />
              ))}
            </div>
          </details>
        );
      })}
    </section>
  );
}
