import React, { useEffect, useState } from 'react';
import { Clock } from 'lucide-react';

export function formatElapsedSeconds(totalSeconds) {
  const sec = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(sec / 60);
  const rem = sec % 60;
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export function LiveTimer({ startedAt }) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!startedAt) return;
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [startedAt]);

  if (!startedAt) return null;
  const elapsed = Math.max(0, Math.floor((now - startedAt) / 1000));

  return (
    <span className="live-timer-pill" title="Thời gian trận đấu đang diễn ra">
      <Clock size={12} /> {formatElapsedSeconds(elapsed)}
    </span>
  );
}
