import { useCallback, useEffect, useRef, useState } from 'react';
import { DEFAULT_CONFIG, EVENT_NAMES } from '../engine/constants.js';
import {
  TournamentGraph,
  cp,
  create,
  drawRound as engineDrawRound,
  ok,
  pairingKey,
  parse,
  pending,
  prepareResult,
  recoverRotations,
  resolveAdaptiveRule,
  rotate,
  sample,
  sim,
  start,
  stats,
  team,
  validateScore,
  verify,
} from '../engine/tournamentEngine.js';
import {
  clearTournamentState,
  loadInitialEventData,
  loadSetupForEvent,
  persistCourtSettings,
  persistDraft,
  persistEventId,
  persistPage,
  persistTournamentState,
  readPersistedState,
  restoreSavedPage,
} from '../services/storageService.js';
import {
  buildEventsSnapshot,
  fetchPublisherStatus,
  pushLiveJob,
  readPendingOutbox,
  readStoredLiveKey,
  savePendingOutbox,
  saveStoredLiveKey,
} from '../services/liveSyncService.js';
import { buildMatchesCsv, downloadTextFile, parseCourtIds } from '../utils/formatters.js';
import { deleteBtcTournamentRemote, getAccessToken, saveBtcTournamentRemote } from '../services/authService.js';

export function useTournamentStore({ localPublisher, qaLocal }) {
  const initialRef = useRef(null);
  if (!initialRef.current) {
    const loaded = loadInitialEventData(false);
    const setup = loadSetupForEvent(loaded.initialEventId, loaded.eventData[loaded.initialEventId]);
    const initialLiveKey = readStoredLiveKey(localPublisher);
    const initialOutbox = readPendingOutbox();
    initialRef.current = {
      ...loaded,
      ...setup,
      initialLiveKey,
      initialOutbox,
      initialPage: restoreSavedPage(),
    };
  }
  const init = initialRef.current;

  const [eventData, setEventData] = useState(init.eventData);
  const [eventId, setEventId] = useState(init.initialEventId);
  const [mode, setMode] = useState('real');
  const [page, setPageState] = useState(init.initialPage);
  const [cfg, setCfg] = useState(init.cfg);
  const [roster, setRoster] = useState(init.roster);
  const [approved, setApproved] = useState(init.approved);
  const [courtInput, setCourtInput] = useState(init.courtInput);
  const [courtStatus, setCourtStatus] = useState('');
  const [notice, setNotice] = useState(init.loadNotice);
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
  const [rotationDraft, setRotationDraft] = useState(null);
  const [resultModal, setResultModal] = useState(null); // { matchId, selectedWinner }
  const [nodeDetailModal, setNodeDetailModal] = useState(null); // { nodeId, branch }
  const [lotteryDraws, setLotteryDraws] = useState(null); // array of draws
  const [roundRosterIndex, setRoundRosterIndex] = useState(null);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);

  // Live sync refs & state
  const liveKeyRef = useRef(init.initialLiveKey);
  const pendingLiveRef = useRef(init.initialOutbox);
  const liveBusyRef = useRef(false);
  const liveRetryRef = useRef(0);
  const [liveMessage, setLiveMessage] = useState(
    init.initialOutbox
      ? init.initialLiveKey
        ? 'Đang chờ đồng bộ…'
        : 'Có dữ liệu chờ gửi. Chọn lại tệp mã đồng bộ.'
      : ''
  );

  // Refs for latest state in async callbacks
  const eventDataRef = useRef(eventData);
  eventDataRef.current = eventData;
  const eventIdRef = useRef(eventId);
  eventIdRef.current = eventId;
  const modeRef = useRef(mode);
  modeRef.current = mode;

  const currentBucket = eventData[eventId] ?? { real: null, test: null };
  const currentState = currentBucket[mode]?.state ?? null;

  const setPage = useCallback((nextPage) => {
    setPageState(nextPage);
    if (nextPage !== 'demo-setup') {
      persistPage(nextPage);
    }
  }, []);

  const sendLive = useCallback(async () => {
    const key = liveKeyRef.current;
    const job = pendingLiveRef.current;
    if (liveBusyRef.current || !key || !job) return;
    if (job.mode === 'test' && !qaLocal) {
      pendingLiveRef.current = null;
      savePendingOutbox(null);
      return;
    }
    clearTimeout(liveRetryRef.current);
    liveBusyRef.current = true;
    try {
      await pushLiveJob({ job, liveKey: key, localPublisher });
      if (pendingLiveRef.current === job) {
        pendingLiveRef.current = null;
        const saved = readPendingOutbox();
        if (saved?.revision === job.revision) savePendingOutbox(null);
        setLiveMessage(localPublisher ? 'Đã lưu vào hàng đợi trên máy.' : `Đã đồng bộ lúc ${new Date().toLocaleTimeString('vi-VN')}`);
      }
    } catch (error) {
      if (error.code === 403) liveKeyRef.current = '';
      setLiveMessage(liveKeyRef.current ? 'Chưa đồng bộ được · Dữ liệu đang chờ gửi lại.' : error.message);
    } finally {
      liveBusyRef.current = false;
      if (pendingLiveRef.current && liveKeyRef.current) {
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
      const job = {
        mode: targetMode,
        revision: crypto.randomUUID(),
        snapshot: JSON.stringify(payload),
      };
      pendingLiveRef.current = job;
      savePendingOutbox(job);
      setLiveMessage('Đang chờ đồng bộ…');
      void sendLive();
    },
    [qaLocal, sendLive]
  );

  // Sync polling for localPublisher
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
        setLiveMessage('Chưa kết nối được với main.py.');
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
    (next, undo = null, targetMode = modeRef.current, targetEventId = eventIdRef.current) => {
      next.manualRotation = true;
      next.manualRoundDraw = true;
      next.manualMedalDraw = true;
      ok(next.c.mode === targetEventId, 'Tệp dữ liệu thuộc nội dung thi đấu khác.');
      verify(next);
      const record = { state: next, undo };
      persistTournamentState(targetMode, targetEventId, record);
      const updated = {
        ...eventDataRef.current,
        [targetEventId]: {
          ...eventDataRef.current[targetEventId],
          [targetMode]: record,
        },
      };
      eventDataRef.current = updated;
      setEventData(updated);
      if (targetMode === 'real' && getAccessToken()) {
        void saveBtcTournamentRemote(updated).catch(() => {});
      }
      if (localPublisher || liveKeyRef.current || pendingLiveRef.current || getAccessToken()) {
        try {
          queueLive(updated, targetMode);
        } catch {
          setLiveMessage('Kết quả đã lưu trên máy · Chưa tạo được bản đồng bộ.');
        }
      }
    },
    [localPublisher, queueLive]
  );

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

  const updateSetupDraft = useCallback(
    (nextCfg, nextRoster, nextApproved, nextCourtInput) => {
      persistDraft(eventIdRef.current, {
        cfg: nextCfg,
        roster: nextRoster,
        approved: nextApproved,
        courtInput: nextCourtInput,
      });
    },
    []
  );

  const selectEvent = useCallback(
    (id) => {
      if (!Object.hasOwn(EVENT_NAMES, id)) return;
      setEventId(id);
      eventIdRef.current = id;
      persistEventId(id);
      const setup = loadSetupForEvent(id, eventDataRef.current[id]);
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
        updateSetupDraft(next, roster, approved, courtInput);
        return next;
      });
    },
    [approved, courtInput, roster, updateSetupDraft]
  );

  const updateCourtsSettings = useCallback(
    (nextCourts, nextCourtInput) => {
      const parsedIds = parseCourtIds(nextCourtInput);
      const nextCfg = { ...cfg, courts: nextCourts, courtIds: parsedIds };
      setCfg(nextCfg);
      setCourtInput(nextCourtInput);
      updateSetupDraft(nextCfg, roster, approved, nextCourtInput);
      try {
        persistCourtSettings(eventIdRef.current, nextCourts, nextCourtInput);
        TournamentGraph.plan({ ...DEFAULT_CONFIG, courts: nextCourts, courtIds: parsedIds });
        const active = currentState;
        if (active?.c.courts === nextCourts && JSON.stringify(active.c.courtIds) !== JSON.stringify(parsedIds)) {
          const withIds = (st) => ({ ...st, c: { ...st.c, courtIds: parsedIds } });
          const undo = currentBucket[mode]?.undo;
          saveState(withIds(active), undo?.c.courts === nextCourts ? withIds(undo) : undo);
        }
        setCourtStatus(
          active && active.c.courts !== nextCourts
            ? `Đã lưu cho giải mới. Muốn đổi số hiệu sân của giải này, giữ nguyên ${active.c.courts} sân.`
            : 'Đã lưu số hiệu sân.'
        );
      } catch (error) {
        setCourtStatus(error.message);
      }
    },
    [approved, cfg, currentBucket, currentState, mode, roster, saveState, updateSetupDraft]
  );

  const updateRosterCell = useCallback(
    (index, col, value) => {
      setRoster((prev) => {
        const next = [...prev];
        const row = [...(next[index] ?? ['', cfg.mode === 'mixed' ? '' : cfg.mode, ''])];
        row[col] = value;
        next[index] = row;
        updateSetupDraft(cfg, next, approved, courtInput);
        return next;
      });
    },
    [approved, cfg, courtInput, updateSetupDraft]
  );

  const fillSampleRoster = useCallback(() => {
    try {
      TournamentGraph.plan(cfg);
      const lines = sample(cfg, dis)
        .split('\n')
        .map((line) => line.split('|').map((v) => v.trim()));
      setRoster(lines);
      updateSetupDraft(cfg, lines, approved, courtInput);
      setNotice('Đã điền danh sách VĐV mẫu theo cấu hình.');
    } catch (error) {
      setNotice(error.message);
    }
  }, [approved, cfg, courtInput, dis, updateSetupDraft]);

  const toggleApproved = useCallback(
    (checked) => {
      setApproved(checked);
      updateSetupDraft(cfg, roster, checked, courtInput);
    },
    [cfg, courtInput, roster, updateSetupDraft]
  );

  const computePlanPreview = useCallback(() => {
    try {
      const q = TournamentGraph.plan(cfg);
      const simState = create(cfg, sample(cfg), true);
      while (sim(simState));
      const mins = stats(simState).minutes;
      setPlanPreview({ plan: q, sampleMinutes: mins, error: null });
    } catch (error) {
      setPlanPreview({ plan: null, sampleMinutes: 0, error: error.message });
    }
  }, [cfg]);

  const createRealTournament = useCallback(() => {
    try {
      setNotice('');
      const q = TournamentGraph.plan(cfg);
      const entries = roster.slice(0, 2 * cfg.n);
      parse(entries, cfg);
      const simState = create(cfg, sample(cfg), true);
      while (sim(simState));
      const sampleMins = stats(simState).minutes;
      const warnings = q.lower > cfg.budget || sampleMins > cfg.budget;

      const realBucket = eventDataRef.current[eventId]?.real;
      const msg =
        (warnings ? 'Lịch có cảnh báo thời gian. ' : '') +
        (realBucket
          ? `Tạo giải thật mới ${cfg.n} đội sẽ thay thế danh sách, lịch, kết quả và lịch sử của giải ${realBucket.state.c.n} đội (${stats(realBucket.state).matches} trận đã ghi) ở nội dung này. Tiếp tục?`
          : cfg.format === 'fixed' && cfg.pairing === 'registered'
            ? 'Xác nhận xếp nhánh giải thật?'
            : 'Xác nhận bốc thăm giải thật?');

      if (!window.confirm(msg)) return;
      const next = create(cfg, entries, approved, false, true);
      const previousMode = modeRef.current;
      modeRef.current = 'real';
      setMode('real');
      try {
        saveState(next, realBucket?.state ?? null, 'real', eventId);
      } catch (err) {
        modeRef.current = previousMode;
        setMode(previousMode);
        throw err;
      }
      setViewRound(1);
      setCollapsed(new Set());
      setPickedPlayer(null);
      setViewMode('detail');
      setPage('run');
      setLotteryDraws(next.draws.filter((d) => d.roundId === 1 && d.kind !== 'ROTATE'));
    } catch (error) {
      setNotice(error.message);
    }
  }, [approved, cfg, eventId, roster, saveState, setPage]);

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
          setNotice('Đã tạo giải TEST theo cấu hình. Bạn có thể bấm Chạy Trận / Chạy Toàn giải.');
        }
      } catch (error) {
        setNotice(error.message);
      }
    },
    [cfg, demoDraft, dis, eventId, saveState, setPage]
  );

  const startMatch = useCallback(
    (matchId) => {
      try {
        setNotice('');
        modifyState((x) => start(x, matchId));
      } catch (error) {
        setNotice(error.message);
      }
    },
    [modifyState]
  );

  const submitResult = useCallback(
    (matchId, winner, rawScore, openedState) => {
      const current = eventDataRef.current[eventIdRef.current]?.[modeRef.current]?.state;
      const matchObj = current?.matches[matchId - 1];
      ok(matchObj && openedState === current, 'Giải đã thay đổi. Hãy mở lại trận để ghi kết quả.');
      const score = validateScore(rawScore.trim(), winner);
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
      setNodeDetailModal(null);
    },
    [saveState]
  );

  const undoLast = useCallback(() => {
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
  }, [currentBucket, mode, saveState]);

  const deleteRealTournament = useCallback(
    async (password) => {
      const targetEventId = eventIdRef.current;
      await deleteBtcTournamentRemote(targetEventId, password);
      clearTournamentState('real', targetEventId);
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
      setNotice(`Đã xoá toàn bộ giải thật ${EVENT_NAMES[targetEventId]}.`);
    },
    []
  );

  const confirmRoundDraw = useCallback(
    (roundIndex) => {
      try {
        setNotice('');
        const next = modifyState((x) => engineDrawRound(x, roundIndex));
        setRoundRosterIndex(null);
        setLotteryDraws(next.draws.filter((d) => d.nodeId === `V${roundIndex}-L1-N1`));
      } catch (error) {
        setNotice(error.message);
      }
    },
    [modifyState]
  );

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

  const previewRotation = useCallback(
    (nodeId) => {
      try {
        setNotice('');
        const source = currentState;
        const prior = rotationDraft?.source === source && rotationDraft.nodeId === nodeId ? rotationDraft : null;
        const attempt = (prior?.attempt ?? -1) + 1;
        const avoid = prior ? pairingKey(prior.teams) : undefined;
        const copy = cp(source);
        rotate(copy, nodeId, attempt, avoid);
        const teams = copy.draws.at(-1).newIds.map((id) => team(copy, id).players);
        setRotationDraft({ source, nodeId, attempt, avoid, teams });
      } catch (error) {
        setNotice(error.message);
      }
    },
    [currentState, rotationDraft]
  );

  const confirmRotation = useCallback(
    (nodeId) => {
      try {
        setNotice('');
        ok(rotationDraft?.source === currentState && rotationDraft.nodeId === nodeId, 'Bản bốc thăm đã hết hiệu lực. Vui lòng bốc thăm lại.');
        const persisted = readPersistedState(mode, eventId);
        ok(JSON.stringify(persisted?.state) === JSON.stringify(currentState), 'Giải đã thay đổi trong tab khác. Tải lại để tiếp tục.');
        modifyState((x) => rotate(x, nodeId, rotationDraft.attempt, rotationDraft.avoid));
        setRotationDraft(null);
      } catch (error) {
        setNotice(error.message);
      }
    },
    [currentState, eventId, mode, modifyState, rotationDraft]
  );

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
          setNotice('Đã khôi phục dữ liệu JSON.');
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
    // State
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
    rotationDraft,
    resultModal,
    nodeDetailModal,
    lotteryDraws,
    roundRosterIndex,
    deleteModalOpen,
    // Setters & Actions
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
    setRotationDraft,
    selectEvent,
    updateConfigField,
    updateCourtsSettings,
    updateRosterCell,
    fillSampleRoster,
    toggleApproved,
    computePlanPreview,
    createRealTournament,
    startDemoSetup,
    updateDemoRosterCell,
    createTestTournament,
    startMatch,
    submitResult,
    undoLast,
    deleteRealTournament,
    confirmRoundDraw,
    resolveRule,
    previewRotation,
    confirmRotation,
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
