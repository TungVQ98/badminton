import React from 'react';

export function MatchScoringSummary({ match }) {
  if (!match.scoring || match.winner !== null) return null;
  const { target, cap } = match.scoring;
  const scores = match.setScores ?? [];
  return <small>Séc {scores.length + 1} · Thắng {target}, chạm {cap}
    {scores.length > 0 && ` · Đã đấu ${scores.map(pair => pair.join('-')).join(', ')}`}</small>;
}
