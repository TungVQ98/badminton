import React, { useState } from 'react';
import { Calendar, Dices, RotateCcw, Search, Trash2 } from 'lucide-react';
import { EVENT_NAMES } from '../../engine/constants.js';
import { canConfigureRound, pending, stats, team, waitingRotations } from '../../engine/tournamentEngine.js';
import { courtNumber, nodeTitle, roundDrawName } from '../../utils/formatters.js';
import { MatchHistory } from '../common/MatchHistory.jsx';
import { MatchCard } from '../common/MatchCard.jsx';
import { Podium } from '../common/Podium.jsx';
import { LeagueStandings, RoundStandings } from '../common/RoundStandings.jsx';
import { TeamBadge } from '../common/TeamBadge.jsx';

export function SummaryBar({ state }) {
  const q = stats(state);
  return (
    <div className="stats-strip">
      <span className="stat-chip">
        {q.matches}/{state.plan.matches} trận
      </span>
      <span className="stat-chip">{q.rotation} nhóm đã đảo</span>
      <span className="stat-chip">
        Tối đa hiện tại {q.max} · theo luật {state.plan.max} trận/VĐV
      </span>
      <span className="stat-chip">
        Lịch xếp tới phút {q.minutes}
        {q.minutes > state.c.budget ? ' · ⚠ Vượt thời gian thuê sân' : ''}
      </span>
      <span className="stat-chip">Chênh lực lớn nhất {q.spread}</span>
    </div>
  );
}

export function OperationsPage({ state, mode, eventId, onGoSetup, onGoCourts, onStart, onWin, onEdit, onConfigureRound, onConfirmRanking, onAdjustScore, onResolveRule, onRoundRoster, onOpenRotate, onRequestDelete }) {
  const [searchText, setSearchText] = useState('');
  const [courtFilter, setCourtFilter] = useState('all');
  const [selectedCourt, setSelectedCourt] = useState(null);

  if (!state) {
    return (
      <section>
        <h2>Tổ chức một giải</h2>
        <p>Thiết lập → Nhập VĐV → Bốc thăm → Chọn đội thắng.</p>
        <div className="btn-row">
          <button type="button" className="btn-primary" onClick={onGoSetup}>
            Thiết lập và nhập VĐV
          </button>
        </div>
      </section>
    );
  }

  const dangerZone =
    mode === 'real' && onRequestDelete ? (
      <div className="danger-zone">
        <div>
          <strong>Vùng nguy hiểm · Giải thật {EVENT_NAMES[eventId]}</strong>
          <p style={{ margin: '2px 0 0', fontSize: 13 }}>
            Xoá toàn bộ dữ liệu giải {EVENT_NAMES[eventId]} hiện tại (yêu cầu nhập lại mật khẩu BTC).
          </p>
        </div>
        <button type="button" className="btn-danger" onClick={onRequestDelete}>
          <Trash2 size={15} /> Xoá toàn bộ giải {EVENT_NAMES[eventId]}
        </button>
      </div>
    ) : null;

  const league = state.c.format === 'round-robin';
  if (state.phase === 'DONE') {
    return (
      <section>
        <h2>Kết quả chung cuộc</h2>
        <SummaryBar state={state} />
        <Podium state={state} />
        {league && <LeagueStandings state={state} />}
        <MatchHistory state={state} onEdit={onEdit} onViewCourts={onGoCourts} />
        {dangerZone}
      </section>
    );
  }

  const waitingDraw = state.rounds.find((r) => r.awaitingDraw);
  const queueAll = pending(state);
  const playing = queueAll.filter((m) => m.live).length;
  const currentRound = state.rounds.at(-1);
  const activeRound = state.rounds[queueAll[0]?.roundId - 1] ?? currentRound;
  const activeLayer = queueAll[0]?.layer;
  const rule = activeRound?.needsRule;
  const rotations = waitingRotations(state);

  return (
    <section>
      <div className="operations-head">
        <div>
          <h2>Điều hành trận đấu</h2>
          <p>
            Vòng {activeRound.index}
            {activeLayer ? ` · Lượt ${activeLayer}` : ''}
          </p>
          <div className="stats-strip">
            <span className="stat-chip">{playing} đang đánh</span>
            <span className="stat-chip">{queueAll.length - playing} chờ đánh</span>
            <span className="stat-chip">
              {state.matches.length - queueAll.length}/{state.plan.matches} đã xong
            </span>
          </div>
        </div>
        <div className="btn-row">
          {onConfigureRound && canConfigureRound(state, activeRound.index) && (
            <button type="button" onClick={() => onConfigureRound(activeRound.index)}>
              {activeRound.scoring ? 'Sửa luật vòng' : 'Cài đặt luật vòng'}
            </button>
          )}
          <button type="button" onClick={onGoCourts}>
            <Calendar size={15} /> Lịch đầy đủ
          </button>
        </div>
      </div>

      {activeRound.scoring
        ? <p>Luật vòng {activeRound.index} · {activeRound.scoring.sets} séc mỗi trận · Thắng {activeRound.scoring.target}, chạm {activeRound.scoring.cap}</p>
        : queueAll.length > 0 && <p>Chọn đội thắng khi trận kết thúc để nhập kết quả.</p>}

      {rule && (
        <div role="status" className="callout callout-warn" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
          <span>
            <strong>NEEDS_RULE</strong> · {rule}
          </span>
          {onResolveRule && (
            <button type="button" className="btn-primary btn-sm" onClick={() => onResolveRule(activeRound.index)}>
              {activeRound.nodes[1]?.nodeStatus === 'PENDING'
                ? 'Tự động ghép 1 trận chéo nhánh & tiếp tục'
                : 'Tự động chia nhóm & mở lượt tiếp theo'}
            </button>
          )}
        </div>
      )}

      {waitingDraw ? (
        <div className="callout callout-info" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
          <span>
            <span className="action-arrow-inline" aria-hidden="true">👉</span>{' '}
            <strong>{roundDrawName(waitingDraw)}</strong> đang chờ bốc thăm {waitingDraw.entry.length} VĐV.
          </span>
          {onRoundRoster && (
            <button type="button" className="btn-primary btn-sm" onClick={() => onRoundRoster(waitingDraw.index)}>
              <Dices size={14} /> Bốc thăm {roundDrawName(waitingDraw)}
            </button>
          )}
        </div>
      ) : (
        rotations.length > 0 && (
          <div className="callout callout-info" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
            <span>
              <span className="action-arrow-inline" aria-hidden="true">👉</span>{' '}
              <strong>Chờ BTC quay đảo cặp</strong> để xếp trận tiếp theo ({rotations.length} nhóm sẵn sàng).
            </span>
            {onOpenRotate && (
              <div className="btn-row" style={{ margin: 0 }}>
                {rotations.map((n) => (
                  <button key={n.nodeId} type="button" className="btn-primary btn-sm" onClick={() => onOpenRotate(n.nodeId)}>
                    <RotateCcw size={14} /> Quay đảo cặp · {nodeTitle(n, state.rounds[n.roundId - 1].nodes)}
                  </button>
                ))}
              </div>
            )}
          </div>
        )
      )}

      <div className="filter-bar">
        <label className="viewer-search-label" style={{ flex: '1 1 240px', maxWidth: 360 }}>
          <Search size={15} />
          <input
            type="search"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            placeholder="Tìm VĐV, mã đội (Đ01), hoặc số trận…"
            style={{ border: 0, width: '100%', padding: '7px 4px', background: 'transparent' }}
          />
        </label>
        <div className="v-tools-group">
          {[
            ['all', 'Tất cả sân'],
            ['live', 'Đang đánh'],
            ['waiting', 'Chờ đánh'],
          ].map(([k, label]) => (
            <button
              key={k}
              type="button"
              className={`btn-sm ${courtFilter === k && selectedCourt === null ? 'selected' : ''}`}
              onClick={() => {
                setCourtFilter(k);
                setSelectedCourt(null);
              }}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="v-tools-group" role="group" aria-label="Lọc theo sân">
          {Array.from({ length: state.c.courts }, (_, idx) => {
            const c = idx + 1;
            const cQueue = queueAll.filter((m) => m.court === c);
            const hasLive = cQueue.some((m) => m.live);
            return (
              <button
                key={c}
                type="button"
                className={`btn-sm ${selectedCourt === c ? 'selected' : ''}`}
                onClick={() => setSelectedCourt(selectedCourt === c ? null : c)}
              >
                {hasLive ? '● ' : ''}Sân {courtNumber(state, c)} ({cQueue.length})
              </button>
            );
          })}
        </div>
      </div>

      {selectedCourt !== null ? (
        (() => {
          const qLower = searchText.trim().toLocaleLowerCase();
          const matchesQuery = (m) => {
            if (!qLower) return true;
            if (String(m.id) === qLower) return true;
            return m.teams.some((tid) => {
              if (`đ${String(tid).padStart(2, '0')}`.includes(qLower) || `đ${tid}` === qLower) return true;
              return team(state, tid).players.some((pid) => state.players[pid].name.toLocaleLowerCase().includes(qLower));
            });
          };
          const pendingForCourt = queueAll
            .filter((m) => m.court === selectedCourt)
            .filter((m) => (courtFilter === 'live' ? m.live : courtFilter === 'waiting' ? !m.live : true))
            .filter(matchesQuery);
          const doneForCourt = state.matches
            .filter((m) => m.winner !== null && courtNumber(state, m) === courtNumber(state, selectedCourt))
            .filter(matchesQuery)
            .sort((a, b) => b.id - a.id);

          return (
            <section className="court-panel" style={{ marginBottom: 18 }}>
              <div className="court-title">
                <h3>
                  Sân {courtNumber(state, selectedCourt)} · Danh sách đầy đủ ({pendingForCourt.length} trận chờ/đang đánh)
                </h3>
                <button type="button" className="btn-sm" onClick={() => setSelectedCourt(null)}>
                  Xem tất cả sân
                </button>
              </div>
              {pendingForCourt.length > 0 ? (
                <div className="court-grid" style={{ margin: '6px 0' }}>
                  {pendingForCourt.map((m) => (
                    <MatchCard
                      key={m.id}
                      state={state}
                      match={m}
                      search={qLower}
                      onStart={onStart}
                      onWin={onWin}
                      onEdit={onEdit}
                      onAdjustScore={onAdjustScore}
                    />
                  ))}
                </div>
              ) : (
                <p>Không có trận đang chờ hoặc đang đánh trên sân này.</p>
              )}
              {doneForCourt.length > 0 && (
                <details className="panel-details">
                  <summary>Các trận đã xong trên Sân {courtNumber(state, selectedCourt)} ({doneForCourt.length})</summary>
                  <div className="court-grid" style={{ marginTop: 10 }}>
                    {doneForCourt.map((m) => (
                      <MatchCard key={m.id} state={state} match={m} search={qLower} onEdit={onEdit} />
                    ))}
                  </div>
                </details>
              )}
            </section>
          );
        })()
      ) : (
        <div className="court-grid">
        {Array.from({ length: state.c.courts }, (_, index) => {
          const court = index + 1;
          const queue = queueAll.filter((m) => m.court === court);
          const next = queue[0];
          if (courtFilter === 'live' && !next?.live) return null;
          if (courtFilter === 'waiting' && (!next || next.live)) return null;
          const qLower = searchText.trim().toLocaleLowerCase();
          if (qLower) {
            const matchHits = queue.some((m) => {
              if (String(m.id) === qLower) return true;
              return m.teams.some((tid) => {
                if (`đ${String(tid).padStart(2, '0')}`.includes(qLower) || `đ${tid}` === qLower) return true;
                return team(state, tid).players.some((pid) => state.players[pid].name.toLocaleLowerCase().includes(qLower));
              });
            });
            if (!matchHits) return null;
          }
          return (
            <section key={court} className="court-panel">
              <div className="court-title">
                <h3>Sân {courtNumber(state, court)}</h3>
                <span className="court-state" data-live={!!next?.live} data-waiting={!!next && !next.live}>
                  {next?.live ? 'Đang đánh' : next ? 'Chờ đánh' : 'Trống'}
                </span>
              </div>
              {next ? (
                <MatchCard state={state} match={next} hideStatus search={qLower} onStart={onStart} onWin={onWin} onEdit={onEdit} onAdjustScore={onAdjustScore} />
              ) : (
                <p>Chưa có trận chờ trên sân này.</p>
              )}
              {queue.length > 1 && (
                <p>
                  <small>
                    Tiếp theo: Trận {queue[1].id} · <TeamBadge state={state} teamId={queue[1].teams[0]} search={qLower} /> gặp{' '}
                    <TeamBadge state={state} teamId={queue[1].teams[1]} search={qLower} />
                    {queue.length > 2 ? ` và ${queue.length - 2} trận khác` : ''}
                  </small>
                </p>
              )}
            </section>
          );
        })}
        </div>
      )}

      <MatchHistory state={state} onEdit={onEdit} onViewCourts={onGoCourts} />
      {league ? <LeagueStandings state={state} onConfirmRanking={onConfirmRanking} />
        : <RoundStandings state={state} round={activeRound} />}
      {dangerZone}
    </section>
  );
}
