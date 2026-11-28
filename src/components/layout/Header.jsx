import React from 'react';
import { Dices, LogOut, Play, RotateCcw, ShieldCheck, Sparkles } from 'lucide-react';
import { waitingRotations } from '../../engine/tournamentEngine.js';
import { nodeTitle, roundDrawName } from '../../utils/formatters.js';

export function Header({
  isViewer,
  user,
  onLogout,
  page,
  mode,
  state,
  hasTest,
  onDemo,
  onRoundRoster,
  onOpenRotate,
  onOpenLottery,
  onSimStep,
  onSwitchReal,
  onResumeTest,
}) {
  const waitingDraw = state?.rounds?.find((r) => r.awaitingDraw);
  const rotations = waitingRotations(state);
  const lastDraw = state?.draws?.at(-1);

  return (
    <header className="app-header">
      <div className="brand">
        <span className="brand-mark" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
            <path d="m9.6 13.9-2.8-2.8 5.6-7.8 8.3 8.3-7.8 5.6-3.3-3.3Zm0 0 6.9-6.5m-3.6 9.8 5.6-7.6M8.1 12.4l6.3-7.1M7 11.6l-2.7 2.7a3.8 3.8 0 0 0 5.4 5.4l2.7-2.7" />
          </svg>
        </span>
        <div>
          <h1>VQ Badminton</h1>
          <small>{isViewer ? 'Bảng theo dõi trực tiếp' : 'Điều hành giải đấu'}</small>
        </div>
      </div>

      {!isViewer && (
        <div id="toolbar" className="toolbar">
          {page === 'lab' && (
            <button type="button" className="btn-mint" onClick={onDemo}>
              <Sparkles size={15} /> Giả lập theo thiết lập
            </button>
          )}
          {waitingDraw && (
            <button type="button" className="btn-mint" onClick={() => onRoundRoster(waitingDraw.index)}>
              <Dices size={15} /> Bốc thăm {roundDrawName(waitingDraw)}
            </button>
          )}
          {rotations.map((n) => (
            <button key={n.nodeId} type="button" className="btn-mint" onClick={() => onOpenRotate(n.nodeId)}>
              <RotateCcw size={15} /> Đảo cặp · V{n.roundId} {nodeTitle(n, state.rounds[n.roundId - 1].nodes)}
            </button>
          ))}
          {lastDraw && (
            <button type="button" className="btn-toolbar" onClick={() => onOpenLottery(lastDraw.drawId)}>
              <Dices size={15} /> {lastDraw.kind === 'ROTATE' ? 'Xem lại đảo cặp' : 'Xem lại bốc thăm'}
            </button>
          )}
          {mode === 'test' ? (
            <>
              <button type="button" className="btn-toolbar" onClick={() => onSimStep(2)}>
                <Play size={14} /> Chạy một lượt
              </button>
              <button type="button" className="btn-toolbar" onClick={() => onSimStep(4)}>
                <Play size={14} /> Chạy hết giả lập
              </button>
              <button type="button" className="btn-toolbar" onClick={onSwitchReal}>
                Về giải thật
              </button>
            </>
          ) : (
            hasTest && (
              <button type="button" className="btn-toolbar" onClick={onResumeTest}>
                Mở lại giải giả lập
              </button>
            )
          )}
          {user && (
            <>
              <span className="btc-user-pill" title="Tài khoản BTC đang đăng nhập">
                <ShieldCheck size={14} /> {user.username}
              </span>
              {onLogout && (
                <button type="button" className="btn-toolbar" onClick={onLogout}>
                  <LogOut size={14} /> Đăng xuất
                </button>
              )}
            </>
          )}
        </div>
      )}
    </header>
  );
}
