import React, { useEffect, useRef, useState } from 'react';
import { Maximize2, Minimize2, Radio, Search, Trophy, Users } from 'lucide-react';
import { DEFAULT_CONFIG, EVENT_NAMES } from '../../engine/constants.js';
import { TournamentGraph, team } from '../../engine/tournamentEngine.js';
import { useLiveViewer } from '../../hooks/useLiveViewer.js';
import { currentDrawRevealEnd, useDrawRevealPending } from '../../hooks/useDrawRevealPending.js';
import { matchGroup, padTeamId, roundName } from '../../utils/formatters.js';
import { WholeBracket } from '../bracket/WholeBracket.jsx';
import { LiveTimer } from '../common/LiveTimer.jsx';
import { MatchScoringSummary } from '../common/MatchScoringSummary.jsx';
import { Podium } from '../common/Podium.jsx';
import { LeagueStandings } from '../common/RoundStandings.jsx';
import { Header } from '../layout/Header.jsx';
import { StatusBanner } from '../layout/StatusBanner.jsx';
import { NodeDetailModal } from '../modals/NodeDetailModal.jsx';
import { DrawLotteryModal } from '../modals/DrawLotteryModal.jsx';

export function LiveViewer() {
  const viewer = useLiveViewer(true);
  const [fullBracket, setFullBracket] = useState(false);
  const [lottery, setLottery] = useState(null);
  const [liveLottery, setLiveLottery] = useState(null);
  const [liveLotteryOpen, setLiveLotteryOpen] = useState(false);
  const [liveLotteryFinished, setLiveLotteryFinished] = useState(false);
  const [dismissedReadyId, setDismissedReadyId] = useState(null);
  const seenAnnouncements = useRef(new Set());
  const drawReady = viewer.drawReady;
  const showDrawReady = drawReady && drawReady.id !== dismissedReadyId;

  useEffect(() => {
    if (!drawReady?.id) return;
    setLottery(null);
    setLiveLotteryOpen(false);
    setFullBracket(false);
    viewer.setNodeDetailModal(null);
  }, [drawReady?.id, viewer.setNodeDetailModal]);

  const drawRevealPending = useDrawRevealPending(viewer.currentState);
  const state = drawRevealPending ? null : viewer.currentState;
  useEffect(() => {
    if (drawReady || lottery || liveLotteryOpen) return;
    const recent = Object.entries(viewer.liveEvents)
      .filter(([, event]) => event.drawAnnouncement &&
        (event.rotationPending || Date.now() - event.drawAnnouncement.at <= 120_000 || currentDrawRevealEnd(event) > Date.now()))
      .sort(([, a], [, b]) => a.drawAnnouncement.at - b.drawAnnouncement.at);
    for (const [eventId, event] of recent) {
      const { at, ids } = event.drawAnnouncement;
      const key = `${eventId}:${at}:${ids.join(',')}`;
      if (seenAnnouncements.current.has(key)) continue;
      const draws = event.draws?.filter(draw => ids.includes(draw.drawId));
      if (!draws?.length) continue;
      seenAnnouncements.current.add(key);
      setLiveLottery({ key, state: event, draws, eventId, at });
      setLiveLotteryFinished(false);
      setLiveLotteryOpen(true);
      break;
    }
  }, [drawReady, lottery, liveLotteryOpen, viewer.liveEvents]);
  const liveMatches = state ? state.matches.filter((m) => m.live && m.winner === null) : [];
  const waitingMatches = state ? state.matches.filter((m) => !m.live && m.winner === null && !m.awaitingRotation)
    .sort((a, b) => a.start - b.start || a.court - b.court || a.id - b.id) : [];
  const nextMatchByCourt = new Map();
  for (const match of waitingMatches) {
    if (!nextMatchByCourt.has(match.court)) nextMatchByCourt.set(match.court, match.id);
  }
  const doneMatches = state ? state.matches.filter((m) => m.winner !== null) : [];
  const announcedDraws = state?.draws?.filter(draw => draw.drawId !== state.rotationPending?.drawId) ?? [];
  const matchByCourt = new Map();
  for (const match of [...doneMatches].sort((a, b) => (a.endedAt ?? 0) - (b.endedAt ?? 0) || a.start - b.start || a.id - b.id)) {
    matchByCourt.set(match.court, match);
  }
  for (const match of liveMatches) matchByCourt.set(match.court, match);
  const courtMatches = [...matchByCourt.values()].sort((a, b) => a.court - b.court);

  const teamPlayersText = (tid) => {
    if (!state) return '';
    return team(state, tid)
      .players.map((pid) => state.players[pid]?.name)
      .join(', ');
  };

  const rounds = state?.plan?.rounds ?? [];
  const selection = state?.players?.[viewer.overviewPlayer] ?? null;

  return (
    <>
      <Header isViewer />
      <StatusBanner isViewer liveStatusText={viewer.statusText} />

      <main className="app-main viewer-main">
        <div id="main" className="workspace viewer-workspace">
          {/* Top Event Switcher & Summary */}
          <div className="viewer-topbar">
            <div className="viewer-events" role="group" aria-label="Nội dung thi đấu">
              {Object.entries(EVENT_NAMES).map(([id, name]) => {
                const evState = viewer.liveEvents[id];
                const evLiveCount = evState ? evState.matches.filter((m) => m.live && m.winner === null).length : 0;
                return (
                  <button
                    key={id}
                    type="button"
                    className={`viewer-event-btn ${id === viewer.liveEvent ? 'is-active' : ''}`}
                    aria-pressed={id === viewer.liveEvent}
                    onClick={() => { setLottery(null); viewer.selectLiveEvent(id); }}
                  >
                    <span>{name}</span>
                    {evLiveCount > 0 && <span className="viewer-live-count">{evLiveCount} đang đấu</span>}
                  </button>
                );
              })}
            </div>

            {state && (
              <div className="stats-strip" style={{ margin: 0 }}>
                <span className="stat-chip">
                  <Radio size={14} /> {liveMatches.length} đang diễn ra
                </span>
                <span className="stat-chip">
                  <Users size={14} /> {doneMatches.length}/{state.matches.length} trận đã xong
                </span>
              </div>
            )}
          </div>

          {drawReady && <div className="btn-row">
            <button type="button" className="btn-primary" onClick={() => {
              setLottery(null);
              setLiveLotteryOpen(false);
              setDismissedReadyId(null);
            }}>
              Xem bốc thăm trực tiếp · {EVENT_NAMES[drawReady.eventId]}
            </button>
          </div>}
          {liveLottery && !drawReady && <div className="btn-row">
            <button type="button" className="btn-primary" onClick={() => {
              setLottery(null);
              setLiveLotteryOpen(true);
            }}>
              {liveLotteryFinished ? 'Xem bảng quay số' : 'Xem bốc thăm trực tiếp'} · {EVENT_NAMES[liveLottery.eventId]}
            </button>
          </div>}

          {drawRevealPending ? (
            <div className="viewer-empty" role="status">
              <h2>Đang công bố bốc thăm · {EVENT_NAMES[viewer.liveEvent]}</h2>
              <p>Lịch thi đấu sẽ hiển thị khi lượt bốc thăm hoàn tất.</p>
            </div>
          ) : !state ? (
            <div className="viewer-empty">
              <h2>Đang chờ ban tổ chức</h2>
              <p>Chưa có lịch thi đấu và kết quả được công bố cho nội dung {EVENT_NAMES[viewer.liveEvent]}.</p>
            </div>
          ) : (
            <>
              {!!announcedDraws.length && <details className="panel-details">
                <summary>Lịch sử bốc thăm ({announcedDraws.length})</summary>
                <div className="btn-row">
                  {announcedDraws.map(draw => <button key={draw.drawId} type="button"
                    onClick={() => setLottery({ state, draws: [draw], eventId: viewer.liveEvent })}>
                    Xem lại {draw.kind === 'ROTATE' ? 'đảo cặp' : 'bốc thăm'} {draw.drawId} · Vòng {draw.roundId}
                  </button>)}
                </div>
              </details>}
              {/* Live Matches Hero Section */}
              <section className="viewer-section" aria-labelledby="viewer-live-heading">
                <div className="viewer-section-head">
                  <h2 id="viewer-live-heading">
                    <Radio size={20} style={{ color: '#d97706', verticalAlign: 'text-bottom' }} /> Theo dõi các sân
                  </h2>
                  {waitingMatches.length > 0 && (
                    <small>{waitingMatches.length} trận tiếp theo đang chờ lên sân</small>
                  )}
                </div>

                {courtMatches.length > 0 ? (
                  <div className="viewer-live-grid">
                    {courtMatches.map((m) => {
                      const done = m.winner !== null;
                      const sets = (m.score ?? '').split(/[,;\n]+/).map(set => set.trim().match(/^(\d+)\s*[-–—:]\s*(\d+)$/));
                      const hasSetScores = sets.every(Boolean);
                      return <article key={m.court} className={`viewer-live-card${done ? ' viewer-finished-card' : ''}`}>
                        <header className="viewer-live-card-head">
                          <span className="viewer-live-pill">
                            {done ? 'ĐÃ KẾT THÚC' : <><span className="pulse-dot" /> ĐANG DIỄN RA</>}
                          </span>
                          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                            {!done && m.startedAt && <LiveTimer startedAt={m.startedAt} />}
                            <span className="viewer-court-pill">Sân {m.court}</span>
                          </div>
                        </header>
                        <div className="viewer-live-meta">
                          <strong>Trận {m.id}</strong>
                          {m.bestOf > 1 ? ` (Lượt ${m.seriesGame}/${m.bestOf})` : ''} · {matchGroup(state, m)} · Phút {m.start}–{m.end}
                        </div>
                        <MatchScoringSummary match={m} />
                        <div className="viewer-live-teams">
                          {m.teams.map((id, side) => {
                            const won = m.winner === side;
                            return <React.Fragment key={id}>
                              {side === 1 && !done && <div className="viewer-team-vs">VS</div>}
                              <div className={`viewer-team-row${done ? won ? ' viewer-team-won' : ' viewer-team-lost' : ''}`}>
                                <div>
                                  <span className="viewer-team-tag">{done ? won ? 'Thắng' : 'Thua' : `Đội ${side + 1}`}</span>
                                  <span className="viewer-team-names">{teamPlayersText(id)}</span>
                                </div>
                                <span className="live-score-num">{done
                                  ? (hasSetScores ? sets.map(set => set[side + 1]).join(' / ') : '—')
                                  : (m.liveScores?.[side] ?? 0)}</span>
                              </div>
                            </React.Fragment>;
                          })}
                          {done && m.score && !hasSetScores && <small>Tỷ số {m.score}</small>}
                        </div>
                      </article>;
                    })}
                  </div>
                ) : (
                  <div className="viewer-idle-box">
                    Hiện chưa có trận nào đang diễn ra trên sân.
                    {waitingMatches.length > 0 && ` Có ${waitingMatches.length} trận đang chờ bắt đầu.`}
                  </div>
                )}
              </section>

              {waitingMatches.length > 0 && <section className="viewer-section" aria-labelledby="viewer-next-heading">
                <h2 id="viewer-next-heading">Các cặp chuẩn bị thi đấu</h2>
                <div className="viewer-live-grid">
                  {waitingMatches.map(match => <article key={match.id} className="viewer-live-card viewer-upcoming-card">
                    <header className="viewer-live-card-head">
                      <strong>Trận {match.id}</strong>
                      <span className="viewer-court-pill">Sân {match.court}</span>
                    </header>
                    <p className="viewer-live-meta">
                      <span className="viewer-upcoming-pill">
                        {nextMatchByCourt.get(match.court) === match.id ? 'Tiếp theo ở sân' : 'Chờ đánh'}
                      </span>
                      {' · '}Phút {match.start}–{match.end}
                    </p>
                    <div className="viewer-live-teams">
                      {match.teams.map(id => <div key={id} className="viewer-team-names">
                        <strong>{padTeamId(id)}</strong> {teamPlayersText(id)}
                      </div>)}
                    </div>
                  </article>)}
                </div>
              </section>}

              {/* Bracket Section */}
              <section className="viewer-section" aria-labelledby="viewer-bracket-heading">
                <div className="viewer-section-head">
                  <div>
                    <h2 id="viewer-bracket-heading">Sơ đồ nhánh thi đấu</h2>
                    <p style={{ margin: 0 }}>
                      {rounds[0]?.n ?? 0} đội xuất phát · {rounds.length} vòng · Bấm vào từng nhánh để xem chi tiết
                    </p>
                  </div>

                  <div className="viewer-controls">
                    <label className="viewer-search-label">
                      <Search size={15} />
                      <select
                        id="overview-player"
                        aria-label="Tìm hành trình VĐV"
                        value={viewer.overviewPlayer ?? ''}
                        onChange={(e) => viewer.setOverviewPlayer(e.target.value === '' ? null : Number(e.target.value))}
                      >
                        <option value="">Tìm VĐV theo dõi…</option>
                        {state.players.map((pl) => (
                          <option key={pl.playerId} value={pl.playerId}>
                            {pl.name} · #{pl.playerId + 1}
                          </option>
                        ))}
                      </select>
                    </label>
                    <button type="button" onClick={() => setFullBracket((v) => !v)}>
                      {fullBracket ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
                      {fullBracket ? 'Thu gọn' : 'Toàn màn hình'}
                    </button>
                  </div>
                </div>

                {selection && (
                  <div className="callout callout-info" style={{ marginBottom: 12 }}>
                    Đang tô sáng hành trình của VĐV: <strong>{selection.name}</strong>
                  </div>
                )}

                <div className={fullBracket ? 'viewer-fullscreen-bracket' : ''}>
                  {fullBracket && (
                    <div className="viewer-fullscreen-bar">
                      <strong>Sơ đồ nhánh thi đấu · {EVENT_NAMES[viewer.liveEvent]}</strong>
                      <button type="button" className="btn-mint btn-sm" onClick={() => setFullBracket(false)}>
                        <Minimize2 size={14} /> Đóng toàn màn hình
                      </button>
                    </div>
                  )}
                  <WholeBracket
                    rounds={rounds}
                    state={state}
                    player={selection?.playerId ?? null}
                    isViewer
                    onOpenDetail={(nodeId, branch) => viewer.setNodeDetailModal({ nodeId, branch })}
                  />
                </div>
              </section>

              {rounds[0]?.kind === 'round-robin' && <LeagueStandings state={state} />}
              {/* Podium */}
              {Object.keys(state.podium || {}).length > 0 && (
                <section className="viewer-section" aria-labelledby="viewer-podium-heading">
                  <h2 id="viewer-podium-heading">
                    <Trophy size={20} style={{ color: '#d97706', verticalAlign: 'text-bottom' }} /> Xếp hạng chung cuộc
                  </h2>
                  <Podium state={state} />
                </section>
              )}

              {/* Upcoming & Recent Matches Compact Details */}
              <details className="panel-details">
                <summary>
                  Chi tiết theo vòng ({rounds.length} vòng)
                </summary>
                <div className="overview-flow" style={{ marginTop: 12 }}>
                  {rounds.map((plan, i) => {
                    const index = i + 1;
                    const round = state.rounds?.[i];
                    const nodes = round?.nodes ?? TournamentGraph.nodes(plan, index);
                    const matches = round ? nodes.flatMap((n) => n.matchIds.map((id) => state.matches[id - 1])) : [];
                    const completed = matches.filter((m) => m.winner !== null).length;
                    return (
                      <div key={index} className="overview-stage">
                        <div className="overview-stage-head">
                          <div>
                            <h3>{roundName(plan, index)}</h3>
                            <p>
                              {plan.n} đội · {completed}/{plan.matches} trận
                            </p>
                          </div>
                          <span className="overview-state" data-state={round?.done ? 'done' : round ? 'active' : 'planned'}>
                            {round?.done ? 'Hoàn tất' : round ? 'Đang diễn ra' : 'Dự kiến'}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </details>
            </>
          )}
        </div>
      </main>

      {state && (
        <NodeDetailModal
          state={state}
          cfg={DEFAULT_CONFIG}
          modal={viewer.nodeDetailModal}
          isViewer
          onOpenLottery={id => setLottery({ state, draws: (state.draws ?? []).filter(draw => draw.drawId === id), eventId: viewer.liveEvent })}
          onClose={() => viewer.setNodeDetailModal(null)}
        />
      )}
      {lottery && <DrawLotteryModal state={lottery.state} draws={lottery.draws} eventName={EVENT_NAMES[lottery.eventId]}
        onClose={() => setLottery(null)} />}
      {liveLottery && <div hidden={!liveLotteryOpen}>
        <DrawLotteryModal key={liveLottery.key} state={liveLottery.state} draws={liveLottery.draws}
          eventName={EVENT_NAMES[liveLottery.eventId]} announcedAt={liveLottery.at} onFinished={setLiveLotteryFinished}
          onClose={() => setLiveLotteryOpen(false)} />
      </div>}
      {showDrawReady && <div className="modal-backdrop lottery-live-backdrop">
        <div className="modal-card" role="dialog" aria-modal="true" aria-labelledby="draw-ready-title">
          <div className="modal-head">
            <h2 id="draw-ready-title">{EVENT_NAMES[drawReady.eventId]} · {drawReady.kind === 'rotation' ? 'Bốc thăm đảo đồng đội' : 'Bốc thăm'}</h2>
            <button type="button" className="btn-sm" onClick={() => setDismissedReadyId(drawReady.id)}>Đóng</button>
          </div>
          <div className="lottery-stage" role="status">Đang chờ BTC bắt đầu quay.</div>
        </div>
      </div>}
    </>
  );
}
