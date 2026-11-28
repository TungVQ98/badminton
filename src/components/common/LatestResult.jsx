import React from 'react';
import { matchGroup } from '../../utils/formatters.js';
import { MatchCard } from './MatchCard.jsx';

export function LatestResult({ state, onEdit, onViewCourts }) {
  const lastLog = [...(state.resultLog ?? [])].reverse().find((e) => e.id);
  const last =
    (lastLog ? state.matches[lastLog.id - 1] : null) ??
    [...state.matches].reverse().find((m) => m.winner !== null);

  if (!last) return null;

  return (
    <details className="panel-details">
      <summary>
        Kết quả gần nhất · {matchGroup(state, last)} · Trận {last.id}
      </summary>
      <div style={{ marginTop: 10 }}>
        <MatchCard state={state} match={last} onEdit={onEdit} />
        <div className="btn-row">
          <button type="button" className="btn-sm" onClick={onViewCourts}>
            Xem tất cả trận theo sân
          </button>
        </div>
      </div>
    </details>
  );
}
