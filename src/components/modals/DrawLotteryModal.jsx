import React, { useEffect, useRef, useState } from 'react';
import { DRAW_LEAD_MS, DRAW_TEAM_MS, DRAW_REVEAL_MS, team } from '../../engine/tournamentEngine.js';

export function DrawLotteryModal({ state, draws, eventName, announcedAt, onClose, onFinished, onConfirm }) {
  const [groupIdx, setGroupIdx] = useState(0);
  const [revealedCount, setRevealedCount] = useState(0);
  const [ballText, setBallText] = useState('–');
  const [leftText, setLeftText] = useState('Chờ quay');
  const [rightText, setRightText] = useState('Chờ quay');
  const [caption, setCaption] = useState('Chuẩn bị công bố');
  const [spinning, setSpinning] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [confirmError, setConfirmError] = useState('');

  const timerRef = useRef(0);
  const drumRef = useRef(null);
  const autoplayRef = useRef(true);

  const activeDraw = draws?.[groupIdx];
  const entries = activeDraw
    ? activeDraw.newIds.map((id) => [id, team(state, id).players.map((pid) => state.players[pid].name)])
    : [];
  const isFinished = !!draws?.length && groupIdx + 1 === draws.length && revealedCount === entries.length;

  useEffect(() => {
    if (isFinished) onFinished?.(true);
  }, [isFinished, onFinished]);

  const stopTimer = () => {
    clearTimeout(timerRef.current);
    clearInterval(drumRef.current);
    timerRef.current = 0;
  };

  useEffect(() => {
    if (!draws?.length) return;
    if (announcedAt) {
      const entries = draws.flatMap((draw, group) => draw.newIds.map((id, index) => ({
        id, group, index, names: team(state, id).players.map(pid => state.players[pid].name),
      })));
      if (!entries.length) return;
      const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const display = () => {
        const elapsed = Date.now() - announcedAt - DRAW_LEAD_MS;
        const position = Math.min(Math.floor(Math.max(0, elapsed) / DRAW_TEAM_MS), entries.length - 1);
        const { id, group, index, names } = entries[position];
        const phase = elapsed - position * DRAW_TEAM_MS;
        setGroupIdx(group);
        setRevealedCount(index + Number(phase >= DRAW_REVEAL_MS));
        setSpinning(phase >= 0 && phase < DRAW_REVEAL_MS);
        setBallText(phase < 0 ? '–' : phase < 1100
          ? (reduceMotion ? '–' : String(10 + Math.floor(phase / 90) * 13 % 90))
          : String(id).padStart(2, '0'));
        setLeftText(phase < 0 ? 'Chờ quay' : phase < 1100 ? 'Đang quay…' : names[0]);
        setRightText(phase < 1100 ? 'Chờ quay' : phase < DRAW_REVEAL_MS ? 'Đang quay…' : names[1]);
        setCaption(phase < 0 ? 'Chuẩn bị quay trực tiếp' : phase < DRAW_REVEAL_MS ? `Đang công bố đội ${id}` : `Đội ${id} · ${names.join(' + ')}`);
        return position === entries.length - 1 && phase >= DRAW_REVEAL_MS;
      };
      if (display()) return;
      const clock = setInterval(() => { if (display()) clearInterval(clock); }, 90);
      return () => clearInterval(clock);
    }
    autoplayRef.current = true;
    setGroupIdx(0);
    setRevealedCount(0);
    setBallText('–');
    setLeftText('Chờ quay');
    setRightText('Chờ quay');
    setCaption('Chuẩn bị công bố');
    setSpinning(false);

    const runStep = (gIdx, rCount) => {
      stopTimer();
      const d = draws[gIdx];
      if (!d) return;
      const list = d.newIds.map((id) => [id, team(state, id).players.map((pid) => state.players[pid].name)]);
      if (rCount >= list.length) {
        if (gIdx + 1 >= draws.length) return;
        gIdx++;
        rCount = 0;
        setGroupIdx(gIdx);
        setRevealedCount(0);
      }
      const nextList = draws[gIdx].newIds.map((id) => [id, team(state, id).players.map((pid) => state.players[pid].name)]);
      const [id, names] = nextList[rCount];
      setSpinning(true);
      setLeftText('Đang quay…');
      setRightText('Chờ quay');
      setCaption(`Chuẩn bị công bố đội ${id}`);
      setBallText('–');
      if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        drumRef.current = setInterval(() => setBallText(String(10 + Math.floor(Math.random() * 90))), 85);
      }

      timerRef.current = setTimeout(() => {
        clearInterval(drumRef.current);
        setBallText(String(id).padStart(2, '0'));
        setLeftText(names[0]);
        setRightText('Đang quay…');
        setCaption(`Đội ${id} · VĐV thứ nhất: ${names[0]}`);
        timerRef.current = setTimeout(() => {
          setRightText(names[1]);
          setRevealedCount(rCount + 1);
          setSpinning(false);
          setCaption(
            rCount + 1 === nextList.length && gIdx + 1 === draws.length
              ? `Đã công bố ${rCount + 1}/${nextList.length} đội`
              : `Đội ${id} · ${names.join(' + ')}`
          );
          if (autoplayRef.current && (rCount + 1 < nextList.length || gIdx + 1 < draws.length)) {
            timerRef.current = setTimeout(() => runStep(gIdx, rCount + 1), 1900);
          }
        }, 1700);
      }, 1100);
    };

    timerRef.current = setTimeout(() => runStep(0, 0), 450);
    return () => stopTimer();
  }, [announcedAt, draws, state]);

  if (!draws?.length || !activeDraw) return null;

  const title =
    activeDraw.kind === 'ROTATE'
      ? 'Quay số đảo cặp'
      : activeDraw.kind === 'FINAL'
        ? 'Bốc thăm vòng tranh giải'
        : activeDraw.kind === 'REGISTERED'
          ? 'Cặp đăng ký · Xếp nhánh'
          : `Bốc thăm ${entries.length} đội`;

  const revealedItems = [
    ...draws.slice(0, groupIdx).flatMap(draw => draw.newIds
      .map(id => [id, team(state, id).players.map(pid => state.players[pid].name)])),
    ...entries.slice(0, revealedCount),
  ].reverse();

  const handleNext = () => {
    autoplayRef.current = false;
    stopTimer();
    let g = groupIdx;
    let r = revealedCount;
    if (r >= entries.length) {
      if (g + 1 >= draws.length) return;
      g++;
      r = 0;
      setGroupIdx(g);
      setRevealedCount(0);
    }
    const list = draws[g].newIds.map((id) => [id, team(state, id).players.map((pid) => state.players[pid].name)]);
    const [id, names] = list[r];
    setBallText(String(id).padStart(2, '0'));
    setLeftText(names[0]);
    setRightText(names[1]);
    setRevealedCount(r + 1);
    setSpinning(false);
    setCaption(`Đội ${id} · ${names.join(' + ')}`);
  };

  const handleShowAll = () => {
    autoplayRef.current = false;
    stopTimer();
    const lastG = draws.length - 1;
    const lastList = draws[lastG].newIds.map((id) => [id, team(state, id).players.map((pid) => state.players[pid].name)]);
    const [id, names] = lastList[lastList.length - 1];
    setGroupIdx(lastG);
    setRevealedCount(lastList.length);
    setBallText(String(id).padStart(2, '0'));
    setLeftText(names[0]);
    setRightText(names[1]);
    setSpinning(false);
    setCaption(`Đã công bố ${lastList.length}/${lastList.length} đội`);
  };

  return (
    <div className={`modal-backdrop${announcedAt ? ' lottery-live-backdrop' : ''}`} onClick={(e) => e.target === e.currentTarget && onClose?.()}>
      <div className="modal-card" role="dialog" aria-modal="true" aria-labelledby="lottery-title">
        <div className="modal-head">
          <div>
            <small>
              Vòng {activeDraw.roundId}
              {draws.length > 1 ? ` · Lượt bốc ${groupIdx + 1}/${draws.length}` : ''}
            </small>
            <h2 id="lottery-title">{eventName ? `${eventName} · ${title}` : title}</h2>
          </div>
          {onClose && <button type="button" className="btn-sm" onClick={onClose}>
            Đóng
          </button>}
        </div>

        <div className="lottery-stage">
          <div className="lottery-ball" data-spinning={spinning} aria-hidden="true">
            {ballText}
          </div>
          <div className="lottery-pair">
            <div>
              <small>VĐV thứ nhất</small>
              <strong style={{ display: 'block', fontSize: 18 }}>{leftText}</strong>
            </div>
            <div>
              <small>VĐV thứ hai</small>
              <strong style={{ display: 'block', fontSize: 18 }}>{rightText}</strong>
            </div>
          </div>
          <p role="status" style={{ fontWeight: 600 }}>
            {caption}
          </p>
        </div>

        <ol className="lottery-teams">
          {revealedItems.map(([id, names]) => (
            <li key={id}>
              <strong>Đội {id}</strong>
              <span>{names.join(' + ')}</span>
            </li>
          ))}
        </ol>

        {onConfirm && <div className="btn-row">
          <button type="button" className="btn-primary" disabled={!isFinished || confirming} onClick={async () => {
            setConfirming(true);
            setConfirmError('');
            try {
              await onConfirm(activeDraw.drawId);
            } catch (error) {
              setConfirmError(error.message);
            } finally {
              setConfirming(false);
            }
          }}>Chốt kết quả</button>
          {confirmError && <p role="alert">{confirmError}</p>}
        </div>}

        {!announcedAt && <div className="btn-row" style={{ justifyContent: 'flex-end' }}>
          <button type="button" disabled={spinning || isFinished} onClick={handleNext}>
            {revealedCount === entries.length && groupIdx + 1 < draws.length ? 'Sang nhóm bốc tiếp theo' : 'Công bố cặp tiếp'}
          </button>
          <button type="button" className="btn-primary" onClick={handleShowAll}>
            Hiện toàn bộ
          </button>
        </div>}
      </div>
    </div>
  );
}
