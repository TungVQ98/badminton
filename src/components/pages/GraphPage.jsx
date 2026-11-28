import React, { useRef } from 'react';
import { Maximize2, Moon, Printer, RotateCcw, Sun, ZoomIn, ZoomOut } from 'lucide-react';
import { team, waitingRotations } from '../../engine/tournamentEngine.js';
import { nodeTitle } from '../../utils/formatters.js';
import { DisplayTeam, PrintFixtures, usesReferenceTree } from '../bracket/BracketHelpers.jsx';
import { LayerTree } from '../bracket/LayerTree.jsx';
import { ReferenceTree } from '../bracket/ReferenceBoard.jsx';
import { Podium } from '../common/Podium.jsx';

export function GraphPage({
  state,
  viewRound,
  viewMode,
  pickedPlayer,
  collapsed,
  zoom,
  theme,
  onSelectRound,
  onSelectViewMode,
  onSelectPlayer,
  onZoomChange,
  onToggleTheme,
  onToggleFold,
  onUndo,
  onGoOverview,
  onOpenDetail,
  onOpenLottery,
  onWin,
  onEdit,
  onResolveRule,
  onOpenRotate,
}) {
  const vpRef = useRef(null);
  const treeRef = useRef(null);
  const dragRef = useRef(null);

  if (!state) return null;

  const r = state.rounds.find((q) => q.index === viewRound) ?? state.rounds[0];
  const held = state.rounds.find((q) => q.needsRule);
  const rotations = waitingRotations(state);
  const person = pickedPlayer !== null ? state.players[pickedPlayer] : null;
  const isRef = usesReferenceTree(r);

  const fitWidth = (fitAll = false) => {
    const vp = vpRef.current;
    const root = treeRef.current;
    if (!vp || !root) return;
    const rawW = root.scrollWidth / zoom;
    const rawH = root.scrollHeight / zoom;
    const nextZoom = Math.min(1, (vp.clientWidth - 8) / (rawW || 1), fitAll ? (vp.clientHeight - 8) / (rawH || 1) : 1);
    onZoomChange(Math.max(0.25, nextZoom));
  };

  const toggleFullscreen = async () => {
    const main = document.querySelector('main');
    if (document.fullscreenElement) await document.exitFullscreen();
    else await main?.requestFullscreen?.();
  };

  return (
    <section id="v11">
      {held && (
        <div role="status" className="callout callout-warn" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
          <span>
            <strong>NEEDS_RULE</strong> · Vòng {held.index} · {held.needsRule}
          </span>
          {onResolveRule && (
            <button type="button" className="btn-primary btn-sm" onClick={() => onResolveRule(held.index)}>
              {held.nodes[1]?.nodeStatus === 'PENDING'
                ? 'Tự động ghép 1 trận chéo nhánh & tiếp tục'
                : 'Tự động chia nhóm & mở lượt tiếp theo'}
            </button>
          )}
        </div>
      )}

      {rotations.length > 0 && onOpenRotate && (
        <div role="status" className="callout callout-info" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
          <span>
            <strong>Chờ BTC quay đảo cặp</strong> ({rotations.length} nhóm sẵn sàng)
          </span>
          <div className="btn-row" style={{ margin: 0 }}>
            {rotations.map((n) => (
              <button key={n.nodeId} type="button" className="btn-primary btn-sm" onClick={() => onOpenRotate(n.nodeId)}>
                <RotateCcw size={14} /> Quay đảo cặp · V{n.roundId} {nodeTitle(n, state.rounds[n.roundId - 1].nodes)}
              </button>
            ))}
          </div>
        </div>
      )}

      <h2>
        Cây thi đấu · Vòng {r.index}
        {r.plan.kind === 'medal' ? ' · Tranh giải' : r.plan.kind === 'knockout-final' ? ' · Chung kết' : ''}
      </h2>

      <div className="v-tools">
        <div className="v-tools-group" role="group" aria-label="Chế độ xem">
          {[
            ['overview', 'Tổng quan'],
            ['detail', 'Chi tiết'],
            ['player', 'Hành trình VĐV'],
            ['tv', 'Trình chiếu TV'],
          ].map(([m, label]) => (
            <button
              key={m}
              type="button"
              className={`btn-sm ${viewMode === m ? 'selected' : ''}`}
              onClick={() => {
                onSelectViewMode(m);
                if (m === 'tv' && !document.fullscreenElement) {
                  document.querySelector('main')?.requestFullscreen?.().catch(() => {});
                }
              }}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="v-tools-group" role="group" aria-label="Thu phóng và hiển thị">
          <button type="button" className="btn-sm" aria-label="Thu nhỏ" onClick={() => onZoomChange(Math.max(0.25, zoom - 0.15))}>
            <ZoomOut size={14} />
          </button>
          <button type="button" className="btn-sm" aria-label="Phóng to" onClick={() => onZoomChange(Math.min(2, zoom + 0.15))}>
            <ZoomIn size={14} />
          </button>
          <button type="button" className="btn-sm" onClick={() => fitWidth(false)}>
            Vừa ngang
          </button>
          <button type="button" className="btn-sm" onClick={() => fitWidth(true)}>
            Vừa toàn cây
          </button>
          <button
            type="button"
            className="btn-sm"
            onClick={() => {
              onZoomChange(1);
              vpRef.current?.scrollTo(0, 0);
            }}
          >
            Đặt lại
          </button>
          <button type="button" className="btn-sm" onClick={toggleFullscreen}>
            <Maximize2 size={14} /> Toàn màn hình
          </button>
          <button type="button" className="btn-sm" onClick={onToggleTheme}>
            {theme === 'light' ? <Moon size={14} /> : <Sun size={14} />} {theme === 'light' ? 'Nền tối' : 'Nền sáng'}
          </button>
          <button type="button" className="btn-sm" onClick={() => window.print()}>
            <Printer size={14} /> In
          </button>
        </div>

        <div className="v-tools-group">
          <button type="button" className="btn-sm" onClick={onGoOverview}>
            Sơ đồ toàn giải
          </button>
          <button type="button" className="btn-sm" onClick={onUndo}>
            <RotateCcw size={14} /> Hoàn tác
          </button>
          <select
            id="v-player"
            aria-label="Tìm VĐV"
            value={pickedPlayer ?? ''}
            onChange={(e) => onSelectPlayer(e.target.value === '' ? null : Number(e.target.value))}
          >
            <option value="">Tìm VĐV…</option>
            {state.players.map((pl) => (
              <option key={pl.playerId} value={pl.playerId}>
                {pl.name} · #{pl.playerId + 1}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="v-tools">
        {state.rounds.map((q) => (
          <button
            key={q.index}
            type="button"
            className={q.index === r.index ? 'selected' : ''}
            onClick={() => onSelectRound(q.index)}
          >
            Vòng {q.index}
            {q.plan.kind === 'medal' ? ' · Tranh giải' : ''}
          </button>
        ))}
      </div>

      {viewMode === 'player' && person && (
        <section className="v-trace" style={{ marginBottom: 12 }}>
          <b>
            {person.name} · {person.skillLevel ? `${person.skillLevel} · ` : ''}
            {person.totalMatches} trận
          </b>
          <p>
            Đồng đội: {[...new Set(person.partnerHistory)].map((i) => state.players[i].name).join(', ') || 'Chưa có'}
          </p>
          <p>
            Nhánh đã qua:{' '}
            {person.matchHistory
              .map((i) => {
                const m = state.matches[i - 1];
                const n = state.rounds[m.roundId - 1].nodes.find((q) => q.nodeId === m.nodeId);
                return `V${m.roundId}/L${m.layer} ${nodeTitle(n, state.rounds[m.roundId - 1].nodes)}`;
              })
              .join(' → ') || 'Chưa có trận'}
          </p>
          {state.rounds.flatMap((rnd) =>
            ['Q', 'X'].flatMap((k) =>
              rnd[k]
                .filter((t) => team(state, t.id).players.includes(pickedPlayer))
                .map((t) => (
                  <div key={`${rnd.index}-${k}-${t.id}`}>
                    Vòng {rnd.index}, lượt {t.layer} · {k === 'Q' ? 'Đã khóa vé' : 'Đã bị loại'}
                  </div>
                ))
            )
          )}
        </section>
      )}

      <div
        ref={vpRef}
        id="viewport"
        className={`${viewMode === 'tv' ? 'tv' : ''} ${theme === 'dark' ? 'is-dark' : ''}`}
        onPointerDown={(e) => {
          if (e.target.closest('button,summary,input,select,article,.v-draw,[data-detail]')) return;
          const vp = vpRef.current;
          dragRef.current = { x: e.clientX, y: e.clientY, left: vp.scrollLeft, top: vp.scrollTop };
          vp.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (!dragRef.current || !vpRef.current) return;
          vpRef.current.scrollTo(dragRef.current.left + dragRef.current.x - e.clientX, dragRef.current.top + dragRef.current.y - e.clientY);
        }}
        onPointerUp={() => {
          dragRef.current = null;
        }}
        onPointerCancel={() => {
          dragRef.current = null;
        }}
      >
        <div ref={treeRef} id="v-tree" className={isRef ? 'ref-tree' : ''} style={{ zoom }}>
          {isRef ? (
            <ReferenceTree round={r} state={state} pickedPlayer={pickedPlayer} onOpenDetail={onOpenDetail} />
          ) : (
            <LayerTree
              state={state}
              round={r}
              viewMode={viewMode}
              pickedPlayer={pickedPlayer}
              collapsed={collapsed}
              onToggleFold={onToggleFold}
              onOpenLottery={onOpenLottery}
              onWin={onWin}
              onEdit={onEdit}
            />
          )}

          {r.done && r.Q.length > 0 && (
            <section className="v-transition" style={{ marginTop: 14 }}>
              <h3>
                {r.plan.kind === 'knockout'
                  ? `GIỮ CẶP VÀO VÒNG ${r.index + 1}`
                  : state.plan.rounds[r.index]?.kind === 'medal'
                    ? 'BỐC THĂM TRANH GIẢI'
                    : `BỐC THĂM VÒNG ${r.index + 1}`}{' '}
                · {r.Q.length} đội, {r.Q.length * 2} VĐV
              </h3>
              <div className="v-tiles">
                {r.Q.map((t) => (
                  <DisplayTeam key={t.id} state={state} teamId={t.id} pickedPlayer={pickedPlayer} />
                ))}
              </div>
              <div style={{ marginTop: 10 }}>
                <button type="button" className="btn-primary" onClick={() => onSelectRound(r.index + 1)}>
                  Mở sơ đồ vòng kế tiếp
                </button>
              </div>
            </section>
          )}

          {!r.plan.next && state.phase === 'DONE' && (
            <div style={{ marginTop: 14 }}>
              <Podium state={state} />
            </div>
          )}
        </div>
      </div>

      <PrintFixtures state={state} />
    </section>
  );
}
