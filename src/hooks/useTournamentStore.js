import { useCallback, useEffect, useRef, useState } from 'react';
import { DEFAULT_CONFIG, EVENT_NAMES } from '../engine/constants.js';
import {
  TournamentGraph,
  adjustMatchLiveScore,
  configuredResult,
  confirmMatchSet,
  confirmLeagueRanking,
  cp,
  create,
  drawRound as engineDrawRound,
  finishRotationDraw,
  ok,
  pending,
  prepareResult,
  recoverRotations,
  resolveAdaptiveRule,
  resolveScoreAndWinner,
  sample,
  setRoundScoring,
  sim,
  start,
  startRotationDraw,
  stats,
  validateScore,
  verify,
} from '../engine/tournamentEngine.js';
import {
  computeSetupForEvent,
  createEmptyRemoteState,
  normalizeRemoteState,
} from '../services/storageService.js';
import {
  buildEventsSnapshot,
  fetchPublisherStatus,
  pushLiveJob,
  readStoredLiveKey,
  saveStoredLiveKey,
} from '../services/liveSyncService.js';
import { buildMatchesCsv, downloadTextFile, parseCourtIds } from '../utils/formatters.js';
import {
  deleteBtcTournamentRemote,
  loadBtcTournamentRemote,
  saveBtcTournamentRemote,
} from '../services/authService.js';

const freshDrawSeed = () => crypto.getRandomValues(new Uint32Array(1))[0];

export function useTournamentStore({ localPublisher, qaLocal }) {
  const initialEmpty = useRef(createEmptyRemoteState()).current;
  const initialSetup = useRef(computeSetupForEvent('nam', initialEmpty.events, initialEmpty.drafts, initialEmpty.courtSettings)).current;

  const [eventData, setEventData] = useState(initialEmpty.events);
  const [drafts, setDrafts] = useState(initialEmpty.drafts);
  const [courtSettings, setCourtSettings] = useState(initialEmpty.courtSettings);
  const [eventId, setEventId] = useState('nam');
  const [mode, setMode] = useState('real');
  const [page, setPageState] = useState('run');
  const [cfg, setCfg] = useState(initialSetup.cfg);
  const [roster, setRoster] = useState(initialSetup.roster);
  const [approved, setApproved] = useState(initialSetup.approved);
  const [courtInput, setCourtInput] = useState(initialSetup.courtInput);
  const [courtStatus, setCourtStatus] = useState('');
  const [notice, setNotice] = useState('Đang tải dữ liệu từ D1…');
  const [d1Ready, setD1Ready] = useState(false);
  const [planPreview, setPlanPreview] = useState(null);

  // View & UI states
  const [overviewPlayer, setOverviewPlayer] = useState(null);
  const [viewRound, setViewRound] = useState(null);
  const [viewMode, setViewMode] = useState('detail');
  const [pickedPlayer, setPickedPlayer] = useState(null);
  const [collapsed, setCollapsed] = useState(() => new Set());
  const [zoom, setZoom] = useState(1);
  const [theme, setTheme] = useState('light');

  // Lab & Demo states
  const [dis, setDis] = useState('even');
  const [policy, setPolicy] = useState('random');
  const [report, setReport] = useState('');
  const [demoDraft, setDemoDraft] = useState(null);
  const batchJobRef = useRef(0);

  // Modals
  const [resultModal, setResultModal] = useState(null);
  const [nodeDetailModal, setNodeDetailModal] = useState(null);
  const [lotteryDraws, setLotteryDraws] = useState(null);
  const [roundRosterIndex, setRoundRosterIndex] = useState(null);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);

  // Live sync refs & state (in-memory only, no localStorage)
  const liveKeyRef = useRef(readStoredLiveKey(localPublisher));
  const pendingLiveRef = useRef(null);
  const liveBusyRef = useRef(false);
  const liveRetryRef = useRef(0);
  const [liveMessage, setLiveMessage] = useState('');

  // D1 Sync refs
  const eventDataRef = useRef(eventData);
  eventDataRef.current = eventData;
  const draftsRef = useRef(drafts);
  draftsRef.current = drafts;
  const courtSettingsRef = useRef(courtSettings);
  courtSettingsRef.current = courtSettings;
  const eventIdRef = useRef(eventId);
  eventIdRef.current = eventId;
  const modeRef = useRef(mode);
  modeRef.current = mode;

  const lastSyncedAtRef = useRef(0);
  const isSavingD1Ref = useRef(false);
  const lastDraftEditAtRef = useRef(0);
  const draftSaveTimerRef = useRef(0);
  const liveScoreDirtyRef = useRef(false);
  const liveScoreTimerRef = useRef(0);
  const d1WriteQueueRef = useRef(Promise.resolve());

  const currentBucket = eventData[eventId] ?? { real: null, test: null };
  const currentState = currentBucket[mode]?.state ?? null;

  const setPage = useCallback((nextPage) => {
    setPageState(nextPage);
  }, []);

  const pushD1Document = useCallback((nextEvents, nextDrafts, nextCourtSettings) => {
    isSavingD1Ref.current = true;
    const write = d1WriteQueueRef.current.then(async () => {
      try {
        const res = await saveBtcTournamentRemote({
          events: nextEvents,
          drafts: nextDrafts,
          courtSettings: nextCourtSettings,
        });
        if (res?.updatedAt) {
          lastSyncedAtRef.current = Math.max(lastSyncedAtRef.current, res.updatedAt);
        }
        return true;
      } catch (err) {
        setNotice(`Lỗi đồng bộ D1: ${err.message}`);
        return false;
      }
    }).finally(() => {
      if (d1WriteQueueRef.current === write) isSavingD1Ref.current = false;
    });
    d1WriteQueueRef.current = write;
    return write;
  }, []);

  const applyRemoteSnapshot = useCallback((remote) => {
    if (!remote) return;
    const { state: norm, loadNotice } = normalizeRemoteState(remote.data);
    eventDataRef.current = norm.events;
    draftsRef.current = norm.drafts;
    courtSettingsRef.current = norm.courtSettings;
    setEventData(norm.events);
    setDrafts(norm.drafts);
    setCourtSettings(norm.courtSettings);

    const setup = computeSetupForEvent(eventIdRef.current, norm.events, norm.drafts, norm.courtSettings);
    setCfg(setup.cfg);
    setRoster(setup.roster);
    setApproved(setup.approved);
    setCourtInput(setup.courtInput);

    if (remote.updatedAt) {
      lastSyncedAtRef.current = remote.updatedAt;
    }
    if (loadNotice) setNotice(loadNotice);
  }, []);

  // Initial D1 load + 3s two-way sync polling
  useEffect(() => {
    let active = true;

    const pullFromD1 = async (isInitial = false) => {
      if (isSavingD1Ref.current) return;
      try {
        const remote = await loadBtcTournamentRemote();
        if (!active) return;
        if (isInitial) {
          if (remote?.data) applyRemoteSnapshot(remote);
          setD1Ready(true);
          setNotice((prev) => (prev === 'Đang tải dữ liệu từ D1…' ? '' : prev));
          return;
        }
        if (
          remote?.updatedAt &&
          remote.updatedAt > lastSyncedAtRef.current &&
          !liveScoreDirtyRef.current &&
          Date.now() - lastDraftEditAtRef.current > 1500
        ) {
          applyRemoteSnapshot(remote);
        }
      } catch {
        if (isInitial && active) {
          setD1Ready(true);
          setNotice('Không thể tải dữ liệu từ D1.');
        }
      }
    };

    void pullFromD1(true);
    const intervalId = setInterval(() => void pullFromD1(false), 3000);
    const onFocus = () => void pullFromD1(false);
    const onVisibility = () => {
      if (!document.hidden) void pullFromD1(false);
    };
    window.addEventListener('focus', onFocus);
    window.addEventListener('online', onVisibility);
    window.addEventListener('pageshow', onVisibility);
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      active = false;
      clearInterval(intervalId);
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('online', onVisibility);
      window.removeEventListener('pageshow', onVisibility);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [applyRemoteSnapshot]);

  const sendLive = useCallback(async () => {
    const key = liveKeyRef.current;
    const job = pendingLiveRef.current;
    if (liveBusyRef.current || !job) return;
    if (!key && !localPublisher) {
      // On Cloudflare, authFetch uses JWT cookie / accessToken automatically
    }
    if (job.mode === 'test' && !qaLocal) {
      pendingLiveRef.current = null;
      return;
    }
    clearTimeout(liveRetryRef.current);
    liveBusyRef.current = true;
    try {
      await pushLiveJob({ job, liveKey: key, localPublisher });
      if (pendingLiveRef.current === job) {
        pendingLiveRef.current = null;
        setLiveMessage(localPublisher ? 'Đã lưu vào hàng đợi trên máy.' : `Đã đồng bộ lúc ${new Date().toLocaleTimeString('vi-VN')}`);
      }
    } catch (error) {
      if (error.code === 403) liveKeyRef.current = '';
      setLiveMessage('Chưa đồng bộ được · Dữ liệu đang chờ gửi lại.');
    } finally {
      liveBusyRef.current = false;
      if (pendingLiveRef.current) {
        if (pendingLiveRef.current === job) {
          liveRetryRef.current = setTimeout(() => void sendLive(), 3000);
        } else {
          void sendLive();
        }
      }
    }
  }, [localPublisher, qaLocal]);

  const queueLive = useCallback(
    (nextEventData, targetMode = modeRef.current) => {
      if (targetMode !== 'real' && !qaLocal) return;
      const payload = buildEventsSnapshot(nextEventData, targetMode);
      if (!payload) return;
      pendingLiveRef.current = {
        mode: targetMode,
        revision: crypto.randomUUID(),
        snapshot: JSON.stringify(payload),
      };
      setLiveMessage('Đang đồng bộ trực tiếp…');
      void sendLive();
    },
    [qaLocal, sendLive]
  );

  useEffect(() => {
    const checkStatus = async () => {
      try {
        const status = await fetchPublisherStatus();
        if (qaLocal && !pendingLiveRef.current) {
          setLiveMessage('QA cục bộ · Bản xem tại /viewer');
          return;
        }
        if (!pendingLiveRef.current) {
          setLiveMessage(
            status.state === 'sent'
              ? 'Đã đồng bộ lên trang xem.'
              : status.state === 'pending'
                ? status.error || 'Đang gửi lên trang xem…'
                : 'Đang chờ dữ liệu giải.'
          );
        }
      } catch {
        setLiveMessage('Chưa kết nối được với máy chủ.');
      }
    };

    let intervalId;
    if (localPublisher) {
      void checkStatus();
      intervalId = setInterval(checkStatus, 3000);
    }
    const onOnline = () => void sendLive();
    const onVisibility = () => {
      if (!document.hidden) void sendLive();
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('pageshow', onOnline);
    document.addEventListener('visibilitychange', onVisibility);
    void sendLive();

    return () => {
      if (intervalId) clearInterval(intervalId);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('pageshow', onOnline);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [localPublisher, qaLocal, sendLive]);

  const saveState = useCallback(
    (next, undo = null, targetMode = modeRef.current, targetEventId = eventIdRef.current, waitForCommit = false) => {
      next.manualRotation = true;
      next.manualRoundDraw = true;
      next.manualMedalDraw = true;
      ok(next.c.mode === targetEventId, 'Tệp dữ liệu thuộc nội dung thi đấu khác.');
      if (!waitForCommit && undo && next.draws.length > undo.draws.length) {
        const draws = next.draws.slice(undo.draws.length);
        next.drawAnnouncement = { at: Date.now(), ids: draws.map(draw => draw.drawId) };
        if (targetEventId === eventIdRef.current) setLotteryDraws(draws);
      }
      verify(next);
      const record = { state: next, undo };
      const updatedEvents = {
        ...eventDataRef.current,
        [targetEventId]: {
          ...eventDataRef.current[targetEventId],
          [targetMode]: record,
        },
      };
      const showSavedState = () => {
        eventDataRef.current = updatedEvents;
        setEventData(updatedEvents);
      };
      if (!waitForCommit) showSavedState();

      // Persist 100% to D1 SQL immediately
      return pushD1Document(updatedEvents, draftsRef.current, courtSettingsRef.current).then(saved => {
        if (saved && waitForCommit) showSavedState();
        if (saved) queueLive(updatedEvents, targetMode);
        return saved;
      });
    },
    [pushD1Document, queueLive]
  );

  const prepareCourtChange = useCallback(async () => {
    await d1WriteQueueRef.current;
    if (!liveScoreDirtyRef.current) return;
    clearTimeout(liveScoreTimerRef.current);
    liveScoreTimerRef.current = 0;
    liveScoreDirtyRef.current = false;
    if (!await pushD1Document(eventDataRef.current, draftsRef.current, courtSettingsRef.current)) {
      liveScoreDirtyRef.current = true;
      throw new Error('Chưa lưu được điểm trực tiếp. Hãy thử lưu phân bổ sân lại.');
    }
  }, [pushD1Document]);

  const applyCourtChange = useCallback(remote => {
    if (!remote) return;
    applyRemoteSnapshot(remote);
    queueLive(eventDataRef.current, 'real');
  }, [applyRemoteSnapshot, queueLive]);

  const modifyState = useCallback(
    (mutator) => {
      const old = eventDataRef.current[eventIdRef.current]?.[modeRef.current]?.state;
      ok(old, 'Không có dữ liệu giải hiện tại.');
      const next = cp(old);
      next.manualRotation = true;
      next.manualRoundDraw = true;
      next.manualMedalDraw = true;
      mutator(next);
      saveState(next, old);
      return next;
    },
    [saveState]
  );

  const scheduleDraftSyncToD1 = useCallback(
    (nextCfg, nextRoster, nextApproved, nextCourtInput, nextCourtSettings = courtSettingsRef.current) => {
      lastDraftEditAtRef.current = Date.now();
      const targetEv = eventIdRef.current;
      const nextDrafts = {
        ...draftsRef.current,
        [targetEv]: {
          cfg: nextCfg,
          roster: nextRoster,
          approved: nextApproved,
          courtInput: nextCourtInput,
        },
      };
      draftsRef.current = nextDrafts;
      setDrafts(nextDrafts);

      clearTimeout(draftSaveTimerRef.current);
      draftSaveTimerRef.current = setTimeout(() => {
        void pushD1Document(eventDataRef.current, draftsRef.current, nextCourtSettings);
      }, 400);
    },
    [pushD1Document]
  );

  const selectEvent = useCallback(
    (id) => {
      if (!Object.hasOwn(EVENT_NAMES, id)) return;
      setEventId(id);
      eventIdRef.current = id;
      const setup = computeSetupForEvent(id, eventDataRef.current, draftsRef.current, courtSettingsRef.current);
      setCfg(setup.cfg);
      setRoster(setup.roster);
      setApproved(setup.approved);
      setCourtInput(setup.courtInput);
      setCourtStatus('');
      setPlanPreview(null);
      batchJobRef.current++;
      setReport('');
      setOverviewPlayer(null);
      setPickedPlayer(null);
      setViewRound(null);
      setViewMode('detail');
      setCollapsed(new Set());
      setNotice('');
      if (modeRef.current === 'test' && !eventDataRef.current[id]?.test) {
        setMode('real');
        modeRef.current = 'real';
      }
      if (page === 'demo-setup') {
        setPage('lab');
      }
    },
    [page, setPage]
  );

  const updateConfigField = useCallback(
    (field, value) => {
      setCfg((prev) => {
        const next = { ...prev, [field]: value };
        scheduleDraftSyncToD1(next, roster, approved, courtInput);
        return next;
      });
    },
    [approved, courtInput, roster, scheduleDraftSyncToD1]
  );

  const updateCourtsSettings = useCallback(
    (nextCourts, nextCourtInput) => {
      const parsedIds = parseCourtIds(nextCourtInput);
      const nextCfg = { ...cfg, courts: nextCourts, courtIds: parsedIds };
      setCfg(nextCfg);
      setCourtInput(nextCourtInput);

      const nextCourtSettings = {
        ...courtSettingsRef.current,
        [eventIdRef.current]: { courts: nextCourts, input: nextCourtInput },
      };
      courtSettingsRef.current = nextCourtSettings;
      setCourtSettings(nextCourtSettings);

      scheduleDraftSyncToD1(nextCfg, roster, approved, nextCourtInput, nextCourtSettings);
      try {
        TournamentGraph.plan({ ...DEFAULT_CONFIG, courts: nextCourts, courtIds: parsedIds });
        const active = currentState;
        if (!active?.courtAllocationLocked && active?.c.courts === nextCourts && JSON.stringify(active.c.courtIds) !== JSON.stringify(parsedIds)) {
          const withIds = (st) => ({ ...st, c: { ...st.c, courtIds: parsedIds } });
          const undo = currentBucket[mode]?.undo;
          saveState(withIds(active), undo?.c.courts === nextCourts ? withIds(undo) : undo);
        }
        setCourtStatus(
          active && active.c.courts !== nextCourts
            ? `Đã lưu cho giải mới. Muốn đổi số hiệu sân của giải này, giữ nguyên ${active.c.courts} sân.`
            : 'Đã lưu số hiệu sân lên D1.'
        );
      } catch (error) {
        setCourtStatus(error.message);
      }
    },
    [approved, cfg, currentBucket, currentState, mode, roster, saveState, scheduleDraftSyncToD1]
  );

  const updateRosterCell = useCallback(
    (index, col, value) => {
      setRoster((prev) => {
        const next = [...prev];
        const row = [...(next[index] ?? ['', cfg.mode === 'mixed' ? '' : cfg.mode, ''])];
        row[col] = value;
        next[index] = row;
        scheduleDraftSyncToD1(cfg, next, approved, courtInput);
        return next;
      });
    },
    [approved, cfg, courtInput, scheduleDraftSyncToD1]
  );

  const fillSampleRoster = useCallback(() => {
    try {
      TournamentGraph.plan(cfg);
      const lines = sample(cfg, dis)
        .split('\n')
        .map((line) => line.split('|').map((v) => v.trim()));
      setRoster(lines);
      scheduleDraftSyncToD1(cfg, lines, approved, courtInput);
      setNotice('Đã điền danh sách VĐV mẫu và lưu lên D1.');
    } catch (error) {
      setNotice(error.message);
    }
  }, [approved, cfg, courtInput, dis, scheduleDraftSyncToD1]);

  const toggleApproved = useCallback(
    (checked) => {
      setApproved(checked);
      scheduleDraftSyncToD1(cfg, roster, checked, courtInput);
    },
    [cfg, courtInput, roster, scheduleDraftSyncToD1]
  );

  const computePlanPreview = useCallback((config = cfg) => {
    try {
      const q = TournamentGraph.plan(config);
      const simState = create(config, sample(config), true);
      while (sim(simState));
      const mins = stats(simState).minutes;
      setPlanPreview({ plan: q, sampleMinutes: mins, error: null });
    } catch (error) {
      setPlanPreview({ plan: null, sampleMinutes: 0, error: error.message });
    }
  }, [cfg]);

  const acceptOfficialDraw = useCallback((record) => {
    const next = record.state;
    const id = next.c.mode;
    const events = { ...eventDataRef.current, [id]: { ...eventDataRef.current[id], real: record } };
    eventDataRef.current = events;
    setEventData(events);
    modeRef.current = 'real';
    setMode('real');
    if (eventIdRef.current === id) {
      setViewRound(1);
      setCollapsed(new Set());
      setViewMode('detail');
      setPage('run');
      setLotteryDraws(next.draws.filter(draw => draw.roundId === 1 && draw.kind !== 'ROTATE'));
    }
    queueLive(events, 'real');
  }, [queueLive, setPage]);

  const startDemoSetup = useCallback(() => {
    try {
      if (!cfg.n) {
        setPage('setup');
        setNotice('Nhập số VĐV để chạy giả lập.');
        return;
      }
      const config = { ...cfg };
      TournamentGraph.plan(config);
      const players = sample(config)
        .split('\n')
        .map((line) => line.split('|').map((v) => v.trim()));
      setDemoDraft({ config, players });
      setPage('demo-setup');
    } catch (error) {
      setNotice(error.message);
    }
  }, [cfg, setPage]);

  const updateDemoRosterCell = useCallback((index, col, value) => {
    setDemoDraft((prev) => {
      if (!prev) return prev;
      const players = [...prev.players];
      const row = [...(players[index] ?? ['', prev.config.mode === 'mixed' ? '' : prev.config.mode, ''])];
      row[col] = value;
      players[index] = row;
      return { ...prev, players };
    });
  }, []);

  const createTestTournament = useCallback(
    (fromDemo = false) => {
      try {
        setNotice('');
        if (!fromDemo) TournamentGraph.plan(cfg);
        const next = fromDemo ? create(demoDraft.config, demoDraft.players, true) : create(cfg, sample(cfg, dis), true);
        modeRef.current = 'test';
        setMode('test');
        saveState(next, null, 'test', eventId);
        setViewRound(1);
        setViewMode('detail');
        setPickedPlayer(null);
        setCollapsed(new Set());
        setPage(fromDemo ? 'graph' : 'lab');
        if (fromDemo) {
          setLotteryDraws(next.draws.filter((d) => d.roundId === 1 && d.kind !== 'ROTATE'));
        } else {
          setNotice('Đã tạo giải TEST theo cấu hình và lưu lên D1.');
        }
      } catch (error) {
        setNotice(error.message);
      }
    },
    [cfg, demoDraft, dis, eventId, saveState, setPage]
  );

  const startMatch = useCallback(
    (matchId, roundScoring) => {
      setNotice('');
      modifyState((x) => {
        if (roundScoring) setRoundScoring(x, x.matches[matchId - 1].roundId, roundScoring);
        start(x, matchId);
      });
    },
    [modifyState]
  );

  const adjustLiveScore = useCallback(
    (matchId, sideIndex, delta) => {
      try {
        const targetEv = eventIdRef.current;
        const targetMode = modeRef.current;
        const bucket = eventDataRef.current[targetEv]?.[targetMode];
        if (!bucket?.state) return;

        const nextState = cp(bucket.state);
        adjustMatchLiveScore(nextState, matchId, sideIndex, delta);
        const updatedEvents = {
          ...eventDataRef.current,
          [targetEv]: {
            ...eventDataRef.current[targetEv],
            [targetMode]: { ...bucket, state: nextState },
          },
        };
        eventDataRef.current = updatedEvents;
        setEventData(updatedEvents);

        liveScoreDirtyRef.current = true;
        if (!liveScoreTimerRef.current) {
          liveScoreTimerRef.current = setTimeout(() => {
            liveScoreTimerRef.current = 0;
            if (!liveScoreDirtyRef.current) return;
            liveScoreDirtyRef.current = false;
            void pushD1Document(eventDataRef.current, draftsRef.current, courtSettingsRef.current).then(saved => {
              if (saved) queueLive(eventDataRef.current, targetMode);
            });
          }, 200);
        }
      } catch (error) {
        setNotice(error.message);
      }
    },
    [pushD1Document, queueLive]
  );

  const submitResult = useCallback(
    (matchId, selectedWinner, rawScore, openedState, { keepNodeModal = false } = {}) => {
      const current = eventDataRef.current[eventIdRef.current]?.[modeRef.current]?.state;
      const matchObj = current?.matches[matchId - 1];
      ok(matchObj && (openedState ? openedState === current : true), 'Giải đã thay đổi. Hãy mở lại trận để ghi kết quả.');
      ok(matchObj.winner !== null || matchObj.live || !current.rounds[matchObj.roundId - 1].scoring,
        'Hãy bắt đầu trận để áp dụng luật điểm của vòng.');
      if (matchObj.scoring && matchObj.winner === null) {
        const next = cp(current);
        const winner = confirmMatchSet(next, matchId, rawScore, selectedWinner);
        verify(next);
        saveState(next, current);
        setNotice(winner === null ? `Đã lưu séc. Tiếp tục séc ${next.matches[matchId - 1].setScores.length + 1}.`
          : `Đã lưu kết quả trận ${matchId}.`);
        setResultModal(null);
        if (winner !== null && !keepNodeModal) setNodeDetailModal(null);
        return;
      }
      const { winner, score } = matchObj.scoring ? configuredResult(matchObj, rawScore) : resolveScoreAndWinner(rawScore, selectedWinner);
      if (winner === matchObj.winner && score === (matchObj.score ?? '')) {
        setResultModal(null);
        return;
      }
      const isNew = matchObj.winner === null;
      const undo = eventDataRef.current[eventIdRef.current]?.[modeRef.current]?.undo;
      const change = prepareResult(current, matchObj.id, winner, score, modeRef.current === 'test', undo);
      if (!isNew && winner !== matchObj.winner) {
        const impacts = [
          change.removed ? `${change.removed} kết quả không còn khớp cặp đấu và sẽ được gỡ.` : '',
          change.liveRemoved ? `${change.liveRemoved} trận đang đánh sẽ cần xác nhận lại.` : '',
        ].filter(Boolean);
        if (!window.confirm([`Đổi đội thắng của trận ${matchObj.id}?`, ...impacts].join('\n'))) return;
      }
      saveState(change.next, current);
      setNotice((isNew ? 'Đã lưu kết quả trận ' : 'Đã sửa kết quả trận ') + matchObj.id + (change.removed ? ` · ${change.removed} kết quả cần nhập lại` : ''));
      setResultModal(null);
      if (!keepNodeModal) setNodeDetailModal(null);
    },
    [saveState]
  );

  const undoLast = useCallback(() => {
    if (currentState?.rotationPending) {
      setNotice('Hãy chốt lượt đảo đồng đội trước khi hoàn tác.');
      return;
    }
    const undo = currentBucket[mode]?.undo;
    if (!undo) return;
    if (!window.confirm('Quay lại trước thao tác cuối? Các nhánh và trận phát sinh từ thao tác đó sẽ được hoàn tác cùng kết quả.')) return;
    try {
      const restored = cp(undo);
      recoverRotations(restored);
      saveState(restored);
      setNotice('Đã hoàn tác thao tác cuối.');
    } catch (error) {
      setNotice(error.message);
    }
  }, [currentBucket, currentState, mode, saveState]);

  const deleteRealTournament = useCallback(async (password) => {
    const targetEventId = eventIdRef.current;
    const res = await deleteBtcTournamentRemote(targetEventId, password);
    if (res?.deletedAt) {
      lastSyncedAtRef.current = Math.max(lastSyncedAtRef.current, res.deletedAt);
    }
    const updated = {
      ...eventDataRef.current,
      [targetEventId]: {
        ...eventDataRef.current[targetEventId],
        real: null,
      },
    };
    eventDataRef.current = updated;
    setEventData(updated);
    setViewRound(null);
    setPickedPlayer(null);
    setOverviewPlayer(null);
    setCollapsed(new Set());
    setNotice(res?.archiveId
      ? `Đã lưu trữ và xoá giải ${EVENT_NAMES[targetEventId]}. Mã lưu trữ ${res.archiveId}.`
      : `Giải ${EVENT_NAMES[targetEventId]} đã trống.`);
  }, []);

  const confirmRoundDraw = useCallback(
    (roundIndex, bestOf = null) => {
      try {
        setNotice('');
        modifyState((x) => engineDrawRound(x, roundIndex, bestOf, modeRef.current === 'real' ? freshDrawSeed() : undefined));
        setRoundRosterIndex(null);
      } catch (error) {
        setNotice(error.message);
      }
    },
    [modifyState]
  );

  const saveRoundScoring = useCallback((roundId, scoring) => {
    modifyState((x) => setRoundScoring(x, roundId, scoring));
    setNotice(`Đã lưu luật thi đấu vòng ${roundId}.`);
  }, [modifyState]);

  const saveLeagueRanking = useCallback((choices) => {
    try {
      modifyState(state => confirmLeagueRanking(state, choices));
      setNotice('Đã chốt hạng trao giải Đôi nữ.');
    } catch (error) {
      setNotice(error.message);
    }
  }, [modifyState]);

  const resolveRule = useCallback(
    (roundIndex) => {
      try {
        setNotice('');
        modifyState((x) => resolveAdaptiveRule(x, roundIndex));
        setNotice(`Đã tự động ghép cặp & mở lượt tiếp theo cho Vòng ${roundIndex}.`);
      } catch (error) {
        setNotice(error.message);
      }
    },
    [modifyState]
  );

  const confirmRotation = useCallback(
    async (nodeId) => {
      try {
        setNotice('');
        const remote = await loadBtcTournamentRemote();
        const remoteEvents = remote?.data?.events ?? remote?.data ?? {};
        const remoteState = remoteEvents?.[eventId]?.[mode]?.state;
        if (remoteState) {
          ok(JSON.stringify(remoteState) === JSON.stringify(currentState), 'Giải đã thay đổi ở máy khác. Đang tải lại dữ liệu mới nhất.');
        }
        const next = cp(currentState);
        startRotationDraw(next, nodeId, Date.now(), mode === 'real' ? freshDrawSeed() : undefined);
        ok(await saveState(next, null, mode, eventId, true), 'Chưa lưu được lượt quay. Hãy thử lại.');
        setLotteryDraws(null);
        setNodeDetailModal(null);
      } catch (error) {
        setNotice(error.message);
      }
    },
    [currentState, eventId, mode, saveState]
  );

  const finishRotation = useCallback(async drawId => {
    const next = cp(eventDataRef.current[eventIdRef.current]?.[modeRef.current]?.state);
    finishRotationDraw(next, drawId);
    ok(await saveState(next, null, modeRef.current, eventIdRef.current, true), 'Chưa lưu được xác nhận. Hãy thử lại.');
    setLotteryDraws(null);
    setNotice('Đã chốt kết quả đảo đồng đội.');
  }, [saveState]);

  const runSimStep = useCallback(
    (stepKind) => {
      try {
        setNotice('');
        ok(mode === 'test' && currentState, 'Tạo TEST trước');
        const next = modifyState((x) => {
          const first = pending(x)[0];
          if (!first) return;
          if (stepKind === 0 || stepKind === 4) {
            do {
              sim(x, policy);
            } while (stepKind === 4 && pending(x).length);
            return;
          }
          while (true) {
            const m = pending(x).find((item) =>
              stepKind === 1 ? item.nodeId === first.nodeId : stepKind === 2 ? item.layer === first.layer && item.roundId === first.roundId : item.roundId === first.roundId
            );
            if (!m) break;
            sim(x, policy, m.id);
          }
        });
        if (next.phase === 'DONE') setPage('run');
      } catch (error) {
        setNotice(error.message);
      }
    },
    [currentState, mode, modifyState, policy, setPage]
  );

  const runBatch = useCallback(
    async (cnt) => {
      try {
        TournamentGraph.plan(cfg);
      } catch (error) {
        setNotice(error.message);
        return;
      }
      const token = ++batchJobRef.current;
      let done = 0;
      let blocked = 0;
      let failed = 0;
      let max = 0;
      let minutes = 0;
      for (let i = 0; i < cnt && token === batchJobRef.current; i++) {
        try {
          const c = { ...cfg, seed: (cfg.seed + i) >>> 0 };
          const x = create(c, sample(c, dis), true);
          while (sim(x, policy));
          verify(x);
          const r = stats(x);
          done++;
          max = Math.max(max, r.max);
          minutes += r.minutes;
        } catch (err) {
          if (err.message.startsWith('BLOCKED')) blocked++;
          else failed++;
        }
        if (i % 10 === 0 || i + 1 === cnt) {
          setReport(
            `Đã chạy ${i + 1}/${cnt} · Hoàn thành ${done} · BLOCKED ${blocked} · Lỗi ${failed} · Max ${max} trận/VĐV · TB ${(minutes / (done || 1)).toFixed(1)} phút`
          );
          await new Promise((r) => setTimeout(r, 0));
        }
      }
    },
    [cfg, dis, policy]
  );

  const stopBatch = useCallback(() => {
    batchJobRef.current++;
  }, []);

  const exportJson = useCallback(() => {
    if (currentState) downloadTextFile('giai-v10.json', JSON.stringify(currentState, null, 2));
  }, [currentState]);

  const exportCsv = useCallback(() => {
    if (currentState) downloadTextFile('tran-v10.csv', buildMatchesCsv(currentState));
  }, [currentState]);

  const importJsonFile = useCallback(
    async (file) => {
      try {
        const x = JSON.parse(await file.text());
        verify(x);
        if (window.confirm('Khôi phục JSON vào chế độ hiện tại?')) {
          recoverRotations(x);
          saveState(x);
          setPage('run');
          setNotice('Đã khôi phục dữ liệu JSON lên D1.');
        }
      } catch (error) {
        setNotice(error.message);
      }
    },
    [saveState, setPage]
  );

  const connectLiveKeyFile = useCallback(
    async (file) => {
      const k = (await file.text()).trim();
      if (!/^[a-f0-9]{64}$/.test(k)) {
        setLiveMessage('Tệp mã đồng bộ không hợp lệ.');
        return;
      }
      liveKeyRef.current = k;
      saveStoredLiveKey(k);
      if (pendingLiveRef.current) void sendLive();
      else if (Object.values(eventDataRef.current).some((states) => states[modeRef.current])) {
        queueLive(eventDataRef.current, modeRef.current);
      } else {
        setLiveMessage('Sẽ đồng bộ khi bạn lưu giải thật.');
      }
    },
    [queueLive, sendLive]
  );

  const switchToReal = useCallback(() => {
    setMode('real');
    modeRef.current = 'real';
    setPage('run');
    batchJobRef.current++;
  }, [setPage]);

  const resumeTest = useCallback(() => {
    if (!currentBucket.test) return;
    setMode('test');
    modeRef.current = 'test';
    setPage('run');
    if (qaLocal) queueLive(eventDataRef.current, 'test');
  }, [currentBucket.test, qaLocal, queueLive, setPage]);

  const toggleFold = useCallback((roundIndex, layerIndex) => {
    const k = `${roundIndex}:${layerIndex}`;
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(k)) next.delete(k);
      else next.add(k);
      return next;
    });
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  }, []);

  return {
    d1Ready,
    eventData,
    eventId,
    mode,
    page,
    cfg,
    roster,
    approved,
    courtInput,
    courtStatus,
    notice,
    planPreview,
    currentBucket,
    currentState,
    overviewPlayer,
    viewRound,
    viewMode,
    pickedPlayer,
    collapsed,
    zoom,
    theme,
    dis,
    policy,
    report,
    demoDraft,
    liveMessage,
    resultModal,
    nodeDetailModal,
    lotteryDraws,
    roundRosterIndex,
    deleteModalOpen,
    setPage,
    setNotice,
    setOverviewPlayer,
    setViewRound,
    setViewMode,
    setPickedPlayer,
    setZoom,
    setDis,
    setPolicy,
    setResultModal,
    setNodeDetailModal,
    setLotteryDraws,
    setRoundRosterIndex,
    setDeleteModalOpen,
    selectEvent,
    updateConfigField,
    updateCourtsSettings,
    prepareCourtChange,
    applyCourtChange,
    updateRosterCell,
    fillSampleRoster,
    toggleApproved,
    computePlanPreview,
    acceptOfficialDraw,
    startDemoSetup,
    updateDemoRosterCell,
    createTestTournament,
    startMatch,
    adjustLiveScore,
    submitResult,
    undoLast,
    deleteRealTournament,
    confirmRoundDraw,
    saveRoundScoring,
    saveLeagueRanking,
    resolveRule,
    confirmRotation,
    finishRotation,
    runSimStep,
    runBatch,
    stopBatch,
    exportJson,
    exportCsv,
    importJsonFile,
    connectLiveKeyFile,
    switchToReal,
    resumeTest,
    toggleFold,
    toggleTheme,
  };
}
