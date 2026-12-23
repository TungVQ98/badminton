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

    const poll = async () => {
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
        if (active) timerId = setTimeout(poll, 800);
      }
    };

    void poll();
    return () => {
      active = false;
      clearTimeout(timerId);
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
