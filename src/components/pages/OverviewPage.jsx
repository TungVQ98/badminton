import React, { useEffect, useRef, useState } from 'react';
import { Maximize2, Minimize2, ZoomIn, ZoomOut } from 'lucide-react';
import { TournamentGraph, team, waitingRotations } from '../../engine/tournamentEngine.js';
import { courtNumber, nodeTitle, roundName } from '../../utils/formatters.js';
import { PrintFixtures } from '../bracket/BracketHelpers.jsx';
import { WholeBracket } from '../bracket/WholeBracket.jsx';
import { Podium } from '../common/Podium.jsx';
import { LeagueStandings } from '../common/RoundStandings.jsx';

export function OverviewPage({
  state,
  cfg,
  isViewer = false,
  overviewPlayer,
  onChangePlayer,
  onGoSetup,
  onOpenRound,
  onOpenDetail,
  onResolveRule,
  onRoundRoster,
}) {
  const [fullDiagram, setFullDiagram] = useState(false);
  const [diagramView, setDiagramView] = useState({ x: 12, y: 12, scale: 1 });
  const canvasRef = useRef(null);
  const contentRef = useRef(null);
  const dragRef = useRef(null);

  let rounds;
  let planError = null;
  try {
    rounds = state?.plan?.rounds ?? TournamentGraph.plan(cfg).rounds;
  } catch (err) {
    planError = err.message;
  }

  const fitDiagram = () => {
    const canvas = canvasRef.current;
    const content = contentRef.current;
    if (!canvas || !content) return;
    const scale = Math.min(1, (canvas.clientWidth - 24) / (content.scrollWidth || 1));
    const x = (canvas.clientWidth - content.scrollWidth * scale) / 2;
    setDiagramView({ x, y: 12, scale });
  };

  useEffect(() => {
    if (fullDiagram) {
      const id = requestAnimationFrame(fitDiagram);
      return () => cancelAnimationFrame(id);
    }
  }, [fullDiagram]);

  useEffect(() => {
    if (!fullDiagram) return;
    const onKey = (e) => {
      if (e.key === 'Escape') setFullDiagram(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [fullDiagram]);

  if (planError) {
    return (
      <section>
        <h2>Sơ đồ toàn giải</h2>
        <p>{planError}</p>
        {!isViewer && onGoSetup && (
          <button type="button" className="btn-primary" onClick={onGoSetup}>
            Về Thiết lập
          </button>
        )}
      </section>
    );
  }

  if (rounds[0]?.kind === 'round-robin') {
    return <section>
      <h2>Đôi nữ · Vòng tròn một lượt</h2>
      <p>6 đội · 5 trận mỗi đội · 15 trận. Trao giải cho 4 đội đầu bảng.</p>
      {state && <>
        <LeagueStandings state={state} />
        <Podium state={state} />
        <PrintFixtures state={state} />
      </>}
    </section>;
  }

  const selection = state?.players?.[overviewPlayer];
  const held = state?.rounds?.find((r) => r.needsRule);
  const waitingRotationIds = new Set(waitingRotations(state).map((n) => n.nodeId));
  const waitingDrawRound = !isViewer && state ? state.rounds.find((r) => r.awaitingDraw) : null;
  const actionableNodes = !isViewer && state
    ? [
        ...(held
          ? [
              {
                nodeId: `resolve-rule-${held.index}`,
                roundIndex: held.index,
                label:
                  held.nodes[1]?.nodeStatus === 'PENDING'
                    ? `Vòng ${held.index} · Xếp Lượt 2${held.resting ? ` & Trận bù Đ${held.resting}` : ''}`
                    : `Vòng ${held.index} · Chốt vé sớm & chia nhóm tranh vé`,
                isRuleResolve: true,
              },
            ]
          : []),
        ...(waitingDrawRound
          ? [
              {
                nodeId: `round-draw-${waitingDrawRound.index}`,
                roundIndex: waitingDrawRound.index,
                label: `Vòng ${waitingDrawRound.index} · Bốc thăm đầu vòng (${waitingDrawRound.entry.length} VĐV)`,
                isRoundDraw: true,
              },
            ]
          : []),
        ...state.rounds.flatMap((r) =>
          r.nodes
            .map((n) => {
              const matches = (n.matchIds ?? []).map((id) => state.matches[id - 1]).filter(Boolean);
              const pendingCount = matches.filter((m) => m.winner === null).length;
              const isLive = matches.some((m) => m.live && m.winner === null);
              const isRotate = waitingRotationIds.has(n.nodeId);
              if (!isRotate && pendingCount === 0) return null;
              return {
                nodeId: n.nodeId,
                label: `Vòng ${r.index} · ${nodeTitle(n, r.nodes)}`,
                pendingCount,
                isLive,
                isRotate,
              };
            })
            .filter(Boolean)
        ),
      ]
    : [];
  const labels = {
    Q: 'Đi tiếp',
    X: 'Bị loại',
    CHAMPION: 'Giải nhất',
    RUNNER_UP: 'Giải nhì',
    THIRD_PLACE: 'Giải ba',
    FOURTH_PLACE: 'Hạng tư',
  };

  const zoomAt = (factor, cx, cy) => {
    setDiagramView((prev) => {
      const nextScale = Math.min(4, Math.max(0.08, prev.scale * factor));
      return {
        scale: nextScale,
        x: cx - ((cx - prev.x) * nextScale) / prev.scale,
        y: cy - ((cy - prev.y) * nextScale) / prev.scale,
      };
    });
  };

  const bracketElement = (
    <WholeBracket
      rounds={rounds}
      state={state}
      player={selection?.playerId ?? null}
      isViewer={isViewer}
      onOpenDetail={onOpenDetail}
      onOpenRoundDraw={onRoundRoster}
      onResolveRule={onResolveRule}
    />
  );

  return (
    <section>
      {held && (
        <div role="status" className="callout callout-warn" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
          <span>
            <strong>NEEDS_RULE</strong> · Vòng {held.index} · {held.needsRule}
          </span>
          {!isViewer && onResolveRule && (
            <button type="button" className="btn-primary btn-sm" onClick={() => onResolveRule(held.index)}>
              {held.nodes[1]?.nodeStatus === 'PENDING'
                ? 'Tự động ghép 1 trận chéo nhánh & tiếp tục'
                : 'Tự động chia nhóm & mở lượt tiếp theo'}
            </button>
          )}
        </div>
      )}

      <h2>Sơ đồ toàn giải</h2>
      <p>
        {rounds[0].n} đội xuất phát · {rounds.length} vòng · {rounds.reduce((n, r) => n + r.matches, 0)} trận dự kiến
        {!isViewer && ' · Bấm vào bất kỳ bảng nào để xem trận và chọn đội thắng ngay.'}
      </p>

      <div className="overview-bar">
        {state ? (
          <label className="overview-select" style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontWeight: 600 }}>
            Hành trình VĐV
            <select
              id="overview-player"
              value={overviewPlayer ?? ''}
              onChange={(e) => onChangePlayer(e.target.value === '' ? null : Number(e.target.value))}
            >
              <option value="">Chọn VĐV</option>
              {state.players.map((pl) => (
                <option key={pl.playerId} value={pl.playerId}>
                  {pl.name} · #{pl.playerId + 1}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <p style={{ margin: 0 }}>Sơ đồ dự kiến theo cấu hình hiện tại.</p>
        )}

        <button type="button" onClick={() => setFullDiagram(true)}>
          <Maximize2 size={14} /> Toàn màn hình
        </button>
      </div>

      {!isViewer && state && (
        <div className="overview-action-bar">
          <div className="overview-action-head">
            <strong>Thao tác nhanh trên sơ đồ:</strong>
            <span className="ref-action-pill is-blue">⚡ Viền xanh: Bấm chọn đội thắng</span>
            <span className="ref-action-pill is-amber">● Vàng: Đang đấu</span>
            <span className="ref-action-pill is-purple">⟳ Tím: Chờ đảo cặp</span>
            <span className="ref-action-pill is-locked">🔒 Xám nét đứt: Chưa mở</span>
          </div>
          {actionableNodes.length > 0 && (
            <div className="btn-row" style={{ margin: '8px 0 0' }}>
              <span className="action-arrow-inline" aria-hidden="true">👉</span>
              <small style={{ fontWeight: 700 }}>Cần xử lý ngay:</small>
              {actionableNodes.map((item) => (
                <button
                  key={item.nodeId}
                  type="button"
                  className={`btn-sm ${item.isRotate || item.isRoundDraw || item.isRuleResolve ? 'btn-mint' : 'btn-primary'}`}
                  onClick={() =>
                    item.isRuleResolve
                      ? onResolveRule?.(item.roundIndex)
                      : item.isRoundDraw
                        ? onRoundRoster?.(item.roundIndex)
                        : onOpenDetail?.(item.nodeId)
                  }
                >
                  {item.isRuleResolve
                    ? `👉 ${item.label}`
                    : item.isRoundDraw
                      ? `🎲 ${item.label}`
                    : item.isRotate
                      ? `⟳ ${item.label} (Đảo cặp)`
                      : item.isLive
                        ? `● ${item.label} (${item.pendingCount} trận)`
                        : `⚡ ${item.label} (${item.pendingCount} trận)`}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      <div id="diagram-host">

        {!fullDiagram ? (
          bracketElement
        ) : (
          <section className="diagram-full">
            <header>
              <strong>Sơ đồ toàn giải</strong>
              <div className="btn-row" style={{ margin: 0 }}>
                <button
                  type="button"
                  className="btn-toolbar btn-sm"
                  aria-label="Thu nhỏ"
                  onClick={() => {
                    const c = canvasRef.current;
                    zoomAt(0.8, (c?.clientWidth ?? 600) / 2, (c?.clientHeight ?? 400) / 2);
                  }}
                >
                  <ZoomOut size={14} />
                </button>
                <button type="button" className="btn-toolbar btn-sm" onClick={fitDiagram}>
                  Vừa chiều ngang
                </button>
                <button
                  type="button"
                  className="btn-toolbar btn-sm"
                  aria-label="Phóng to"
                  onClick={() => {
                    const c = canvasRef.current;
                    zoomAt(1.25, (c?.clientWidth ?? 600) / 2, (c?.clientHeight ?? 400) / 2);
                  }}
                >
                  <ZoomIn size={14} />
                </button>
                <button type="button" className="btn-mint btn-sm" onClick={() => setFullDiagram(false)}>
                  <Minimize2 size={14} /> Đóng
                </button>
              </div>
            </header>
            <div
              ref={canvasRef}
              className="diagram-canvas"
              tabIndex={0}
              aria-label="Cuộn để zoom, giữ kéo để di chuyển"
              onWheel={(e) => {
                if (!e.deltaY) return;
                e.preventDefault();
                const rect = canvasRef.current.getBoundingClientRect();
                zoomAt(e.deltaY < 0 ? 1.12 : 1 / 1.12, e.clientX - rect.left, e.clientY - rect.top);
              }}
              onPointerDown={(e) => {
                if (e.button !== 0 || !e.isPrimary) return;
                if (e.target.closest('button,summary,[data-detail]')) return;
                dragRef.current = { id: e.pointerId, x: e.clientX, y: e.clientY, left: diagramView.x, top: diagramView.y };
                canvasRef.current.setPointerCapture(e.pointerId);
              }}
              onPointerMove={(e) => {
                if (dragRef.current?.id !== e.pointerId) return;
                const dx = e.clientX - dragRef.current.x;
                const dy = e.clientY - dragRef.current.y;
                setDiagramView((prev) => ({ ...prev, x: dragRef.current.left + dx, y: dragRef.current.top + dy }));
              }}
              onPointerUp={(e) => {
                if (dragRef.current?.id === e.pointerId) dragRef.current = null;
              }}
              onPointerCancel={() => {
                dragRef.current = null;
              }}
            >
              <div
                ref={contentRef}
                className="diagram-content"
                style={{ transform: `translate(${diagramView.x}px,${diagramView.y}px) scale(${diagramView.scale})` }}
              >
                {bracketElement}
              </div>
            </div>
          </section>
        )}
      </div>

      <details className="panel-details" style={{ marginTop: 22 }}>
        <summary>Chi tiết theo vòng ({rounds.length} vòng)</summary>
        <ol className="overview-flow" style={{ marginTop: 12 }}>
        {rounds.map((plan, i) => {
          const index = i + 1;
          const round = state?.rounds?.[i];
          const nodes = round?.nodes ?? TournamentGraph.nodes(plan, index);
          const matches = round ? nodes.flatMap((n) => n.matchIds.map((id) => state.matches[id - 1])) : [];
          const completed = matches.filter((m) => m.winner !== null).length;
          const route = (id) => labels[id] ?? nodeTitle(nodes.find((n) => n.nodeId === id), nodes);
          const hasPlayer = (tid) => selection && team(state, tid).players.includes(selection.playerId);
          const playerMatches = selection ? matches.filter((m) => m.teams.some(hasPlayer)) : [];

          let playerStatus = '';
          if (selection && round?.entry.includes(selection.playerId)) {
            playerStatus = round.byes.some(hasPlayer)
              ? 'Được miễn đấu · Đi tiếp'
              : round.Q.some((t) => hasPlayer(t.id))
                ? 'Đã giành vé đi tiếp'
                : round.X.some((t) => hasPlayer(t.id))
                  ? 'Dừng tại vòng này'
                  : '';
          }

          return (
            <li key={index} className="overview-stage">
              <div className="overview-stage-head">
                <div>
                  <h3>{roundName(plan, index)}</h3>
                  <p>
                    {plan.n} đội · {completed}/{plan.matches} trận
                    {plan.automatic ? ` · ${plan.automatic} đội miễn đấu` : ''}
                  </p>
                </div>
                <span className="overview-state" data-state={round?.done ? 'done' : round ? 'active' : 'planned'}>
                  {round?.done ? 'Hoàn tất' : round ? 'Đang diễn ra' : 'Dự kiến'}
                </span>
              </div>

              {selection && round?.entry.includes(selection.playerId) && (
                <div className="callout callout-info">
                  <strong>{selection.name}</strong>
                  {playerStatus && <p>{playerStatus}</p>}
                  {playerMatches.length > 0
                    ? playerMatches.map((m) => {
                        const j = m.teams.findIndex(hasPlayer);
                        const n = nodes.find((node) => node.nodeId === m.nodeId);
                        const partnerId = team(state, m.teams[j]).players.find((pid) => pid !== selection.playerId);
                        return (
                          <div key={m.id} style={{ marginTop: 6 }}>
                            <b>
                              Trận {m.id} · Sân {isViewer ? m.court : courtNumber(state, m)}
                            </b>{' '}
                            · phút {m.start}–{m.end} · {nodeTitle(n, nodes)}
                            <br />
                            <small>
                              Đồng đội {state.players[partnerId]?.name} ·{' '}
                              {m.winner === null
                                ? m.live
                                  ? 'Đang đấu'
                                  : 'Chờ đấu'
                                : m.winner === j
                                  ? `Thắng · ${route(n.winnerDestination)}`
                                  : `Thua · ${route(n.loserDestination)}`}
                            </small>
                          </div>
                        );
                      })
                    : !playerStatus && <p>Chờ xếp trận.</p>}
                </div>
              )}

              <details style={{ marginTop: 8 }}>
                <summary>Luồng thắng và thua trong vòng</summary>
                <div className="overview-branches">
                  {nodes.map((n) => (
                    <article key={n.nodeId}>
                      <strong>
                        Lượt {n.layerIndex} · {nodeTitle(n, nodes)}
                      </strong>
                      <small>Thắng → {route(n.winnerDestination)}</small>
                      <small>Thua → {route(n.loserDestination)}</small>
                    </article>
                  ))}
                </div>
              </details>

              {round && !isViewer && onOpenRound && (
                <div style={{ marginTop: 8 }}>
                  <button type="button" className="btn-sm" onClick={() => onOpenRound(index)}>
                    Mở sơ đồ vòng
                  </button>
                </div>
              )}

              <div style={{ marginTop: 8, fontWeight: 600, color: '#2b597d' }}>
                {plan.next
                  ? `↓ ${plan.next} đội vào ${rounds[i + 1]?.kind === 'medal' ? 'vòng tranh giải' : `vòng ${index + 1}`}`
                  : plan.kind === 'knockout-final'
                    ? '↓ Chung kết → Xếp hạng chung cuộc'
                    : '↓ Chung kết và tranh hạng ba → Xếp hạng chung cuộc'}
              </div>
            </li>
          );
        })}
      </ol>
      </details>

      <h3>Xếp hạng chung cuộc</h3>
      {state && Object.keys(state.podium).length > 0 ? (
        <Podium state={state} />
      ) : rounds.at(-1).kind === 'knockout-final' ? (
        <p>Giải nhất và giải nhì sẽ hiện sau trận chung kết.</p>
      ) : (
        <p>Giải nhất, giải nhì, giải ba và hạng tư sẽ hiện sau các trận tranh giải.</p>
      )}

      {state && <PrintFixtures state={state} />}
    </section>
  );
}
