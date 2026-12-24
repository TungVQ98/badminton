import { useEffect, useState } from 'react';
import { drawRevealEndsAt } from '../engine/tournamentEngine.js';

export function currentDrawRevealEnd(state) {
  const announcement = state?.drawAnnouncement;
  if (!announcement) return 0;
  const count = (state.draws ?? []).reduce((total, draw) =>
    total + (announcement.ids.includes(draw.drawId) ? draw.newIds.length : 0), 0);
  return count ? drawRevealEndsAt(announcement.at, count) : 0;
}

export function useDrawRevealPending(state) {
  const end = currentDrawRevealEnd(state);
  const [, refresh] = useState(0);

  useEffect(() => {
    const remaining = end - Date.now();
    if (remaining <= 0) return;
    const timer = setTimeout(() => refresh(value => value + 1), remaining + 10);
    return () => clearTimeout(timer);
  }, [end]);

  return Boolean(state?.rotationPending) || end > Date.now();
}
