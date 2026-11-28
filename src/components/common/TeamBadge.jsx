import React from 'react';
import { team } from '../../engine/tournamentEngine.js';
import { padTeamId } from '../../utils/formatters.js';

export function TeamBadge({ state, teamId, showPlayers = true, search = '', pickedPlayer = null }) {
  const t = team(state, teamId);
  if (!t) return null;

  return (
    <span>
      <span className="team-label">{padTeamId(teamId)}</span>{' '}
      {showPlayers &&
        t.players.map((pid, idx) => {
          const player = state.players[pid];
          const isHit =
            (search && player.name.toLocaleLowerCase().includes(search)) ||
            (pickedPlayer !== null && pickedPlayer === pid);
          return (
            <React.Fragment key={pid}>
              {idx > 0 && ' + '}
              <span className={isHit ? 'hit' : ''}>
                {player.name} {player.skillLevel && <small>{player.skillLevel}</small>}
              </span>
            </React.Fragment>
          );
        })}
    </span>
  );
}
