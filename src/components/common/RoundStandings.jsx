import React from 'react';
import { leagueStandings, roundLedger } from '../../engine/tournamentEngine.js';
import { TeamBadge } from './TeamBadge.jsx';

export function LeagueStandings({ state, onConfirmRanking }) {
  const groups = leagueStandings(state);
  const pending = state.rounds[0].needsLeagueRanking;
  const tiedPrizes = groups.filter(group => group.rank <= 4 && group.rows.length > 1);
  const finalRanks = Object.values(state.podium);
  const confirmedRank = id => finalRanks.includes(id) ? finalRanks.indexOf(id) + 1 : Infinity;
  const displayedRank = (id, first, last) => {
    if (Number.isFinite(confirmedRank(id))) return confirmedRank(id);
    const remaining = Math.max(first, finalRanks.length + 1);
    return remaining < last ? `${remaining}–${last}` : last;
  };
  return <section className="round-standings">
    <h3>Bảng xếp hạng vòng tròn</h3>
    <table>
      <thead><tr><th>Hạng</th><th>Đội</th><th>Đã đấu</th><th>Điểm</th><th>Hiệu số đối đầu</th><th>Hiệu số toàn vòng</th></tr></thead>
      <tbody>{groups.flatMap(({ rank, rows }) => [...rows]
        .sort((a, b) => confirmedRank(a.id) - confirmedRank(b.id))
        .map(row => <tr key={row.id}>
          <td>{displayedRank(row.id, rank, rank + rows.length - 1)}</td>
          <td><TeamBadge state={state} teamId={row.id} /></td>
          <td>{row.played}</td><td>{row.points}</td><td>{row.mutual ?? '—'}</td><td>{row.difference}</td>
        </tr>))}</tbody>
    </table>
    {pending && <p role="status">Các đội vẫn bằng nhau ở vị trí có giải. Chờ BTC chốt hạng.</p>}
    {pending && onConfirmRanking && <form key={JSON.stringify(tiedPrizes)} onSubmit={event => {
      event.preventDefault();
      onConfirmRanking(Object.fromEntries(new FormData(event.currentTarget)));
    }}>
      <div className="workflow-tools">
        {tiedPrizes.flatMap(({ rank, rows }) => rows.slice(0, 5 - rank).map((_, offset) => {
          const position = rank + offset;
          return <label key={position}>Hạng {position}
            <select required name={String(position)} defaultValue="">
              <option value="" disabled>Chọn đội</option>
              {rows.map(({ id }) => <option key={id} value={id}>
                {state.teams[id - 1].players.map(index => state.players[index].name).join(' / ')}
              </option>)}
            </select>
          </label>;
        }))}
        <button type="submit" className="btn-primary">Chốt hạng trao giải</button>
      </div>
    </form>}
  </section>;
}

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
