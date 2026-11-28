import React from 'react';
import { Calendar, Dices, RotateCcw, Trash2 } from 'lucide-react';
import { EVENT_NAMES } from '../../engine/constants.js';
import { pending, stats, waitingRotations } from '../../engine/tournamentEngine.js';
import { courtNumber, nodeTitle, roundDrawName } from '../../utils/formatters.js';
import { LatestResult } from '../common/LatestResult.jsx';
import { MatchCard } from '../common/MatchCard.jsx';
import { Podium } from '../common/Podium.jsx';
import { RoundStandings } from '../common/RoundStandings.jsx';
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

export function OperationsPage({ state, mode, eventId, onGoSetup, onGoCourts, onStart, onWin, onEdit, onResolveRule, onRoundRoster, onOpenRotate, onRequestDelete }) {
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

  if (state.phase === 'DONE') {
    return (
      <section>
        <h2>Kết quả chung cuộc</h2>
        <SummaryBar state={state} />
        <Podium state={state} />
        <LatestResult state={state} onEdit={onEdit} onViewCourts={onGoCourts} />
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
        <button type="button" onClick={onGoCourts}>
          <Calendar size={15} /> Lịch đầy đủ
        </button>
      </div>

      {queueAll.length > 0 && <p>Chọn đội thắng khi trận kết thúc để nhập kết quả.</p>}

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

      <div className="court-grid">
        {Array.from({ length: state.c.courts }, (_, index) => {
          const court = index + 1;
          const queue = queueAll.filter((m) => m.court === court);
          const next = queue[0];
          return (
            <section key={court} className="court-panel">
              <div className="court-title">
                <h3>Sân {courtNumber(state, court)}</h3>
                <span className="court-state" data-live={!!next?.live} data-waiting={!!next && !next.live}>
                  {next?.live ? 'Đang đánh' : next ? 'Chờ đánh' : 'Trống'}
                </span>
              </div>
              {next ? (
                <MatchCard state={state} match={next} hideStatus onStart={onStart} onWin={onWin} onEdit={onEdit} />
              ) : (
                <p>Chưa có trận chờ trên sân này.</p>
              )}
              {queue.length > 1 && (
                <p>
                  <small>
                    Tiếp theo: Trận {queue[1].id} · <TeamBadge state={state} teamId={queue[1].teams[0]} /> gặp{' '}
                    <TeamBadge state={state} teamId={queue[1].teams[1]} />
                    {queue.length > 2 ? ` và ${queue.length - 2} trận khác` : ''}
                  </small>
                </p>
              )}
            </section>
          );
        })}
      </div>

      <LatestResult state={state} onEdit={onEdit} onViewCourts={onGoCourts} />
      <RoundStandings state={state} round={activeRound} />
      {dangerZone}
    </section>
  );
}
