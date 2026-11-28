import React from 'react';
import { roundLedger } from '../../engine/tournamentEngine.js';

export function RoundStandings({ state, round }) {
  if (!round) return null;
  const rows = roundLedger(state, round.index).filter((row) => round.entry.includes(row.playerId));
  rows.sort((a, b) => b.points - a.points || a.lossStreak - b.lossStreak || a.playerId - b.playerId);

  return (
    <details className="panel-details">
      <summary>Bảng điểm Vòng {round.index}</summary>
      <div className="round-standings">
        <table>
          <thead>
            <tr>
              <th>VĐV</th>
              <th>Điểm vòng</th>
              <th>Thắng toàn giải</th>
              <th>Thua liên tiếp trong vòng</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.playerId}>
                <td>{state.players[row.playerId].name}</td>
                <td>{row.points}</td>
                <td>{state.players[row.playerId].totalWins}</td>
                <td>{row.lossStreak}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}
