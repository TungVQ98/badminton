import React from 'react';
import { PODIUM_RANKS } from '../../engine/constants.js';
import { TeamBadge } from './TeamBadge.jsx';

export function Podium({ state }) {
  return (
    <div className="podium">
      {PODIUM_RANKS.map(([key, label]) =>
        state.podium?.[key] ? (
          <article key={key} className="podium-card">
            <h3>{label}</h3>
            <TeamBadge state={state} teamId={state.podium[key]} />
          </article>
        ) : null
      )}
    </div>
  );
}
