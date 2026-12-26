import { useCallback, useEffect, useRef, useState } from 'react';
import { EVENT_NAMES } from '../engine/constants.js';
import { fetchLiveViewerPayload } from '../services/liveSyncService.js';

export function useLiveViewer(enabled) {
  const [liveEvents, setLiveEvents] = useState({});
  const [drawReady, setDrawReady] = useState(null);
  const [liveEvent, setLiveEvent] = useState(null);
  const [overviewPlayer, setOverviewPlayer] = useState(null);
  const [statusText, setStatusText] = useState('● Trực tuyến · Đang tải…');
  const [nodeDetailModal, setNodeDetailModal] = useState(null);

  const etagRef = useRef('');
  const payloadRef = useRef('');
  const liveEventRef = useRef(liveEvent);
  liveEventRef.current = liveEvent;
  const overviewPlayerRef = useRef(overviewPlayer);
  overviewPlayerRef.current = overviewPlayer;

  useEffect(() => {
    if (!enabled) return;
    let active = true;
    let timerId;
    let polling = false;

    const poll = async () => {
      if (!active || polling) return;
      clearTimeout(timerId);
      polling = true;
      try {
        const res = await fetchLiveViewerPayload(etagRef.current);
        if (!active) return;
        let nextEvents = null;
        if (!res.notModified) {
          etagRef.current = res.etag;
          if (res.payload !== payloadRef.current) {
            const parsed = JSON.parse(res.payload);
            setDrawReady(parsed?.drawReady ?? null);
            payloadRef.current = res.payload;
            nextEvents = parsed?.events ?? (parsed ? { nam: parsed } : {});
            setLiveEvents(nextEvents);
            const currentEv = liveEventRef.current ?? Object.keys(EVENT_NAMES).find((id) => nextEvents[id]) ?? null;
            if (currentEv !== liveEventRef.current) setLiveEvent(currentEv);
            if (overviewPlayerRef.current !== null && !nextEvents[currentEv]?.players?.[overviewPlayerRef.current]) {
              setOverviewPlayer(null);
            }
          }
        }
        setStatusText((prev) => {
          const count = nextEvents ? Object.keys(nextEvents).length : payloadRef.current ? 1 : 0;
          return count ? '● Đang cập nhật trực tiếp' : '● Trực tuyến · Chờ ban tổ chức';
        });
      } catch {
        if (active) setStatusText('Mất kết nối · Đang thử kết nối lại');
      } finally {
        polling = false;
        if (active) timerId = setTimeout(poll, 800);
      }
    };

    void poll();
    const resume = () => { if (!document.hidden) void poll(); };
    window.addEventListener('focus', resume);
    window.addEventListener('online', resume);
    window.addEventListener('pageshow', resume);
    document.addEventListener('visibilitychange', resume);
    return () => {
      active = false;
      clearTimeout(timerId);
      window.removeEventListener('focus', resume);
      window.removeEventListener('online', resume);
      window.removeEventListener('pageshow', resume);
      document.removeEventListener('visibilitychange', resume);
    };
  }, [enabled]);

  const selectLiveEvent = useCallback((id) => {
    setLiveEvent(id);
    setOverviewPlayer(null);
    setNodeDetailModal(null);
  }, []);

  const currentEventKey = liveEvent ?? 'nam';
  const currentState = liveEvents[currentEventKey] ?? null;

  return {
    liveEvents,
    drawReady,
    liveEvent: currentEventKey,
    currentState,
    overviewPlayer,
    setOverviewPlayer,
    statusText,
    nodeDetailModal,
    setNodeDetailModal,
    selectLiveEvent,
  };
}
