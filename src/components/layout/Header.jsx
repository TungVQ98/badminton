import React from 'react';
import { Dices, LogIn, LogOut, RotateCcw, ShieldCheck } from 'lucide-react';
import { waitingRotations } from '../../engine/tournamentEngine.js';
import { nodeTitle, roundDrawName } from '../../utils/formatters.js';

export function Header({
  isViewer,
  user,
  onLogout,
  state,
  onRoundRoster,
  onOpenRotate,
  onOpenLottery,
}) {
  const waitingDraw = state?.rounds?.find((r) => r.awaitingDraw);
  const rotations = waitingRotations(state);
  const lastDraw = state?.draws?.at(-1);

  return (
    <header className="app-header">
      <div className="brand">
        <span className="brand-mark" aria-hidden="true">
          <img src="https://res.cloudinary.com/dvbxj8sdd/image/upload/v1795882269/128_aw4qyn.png" alt="VQ Badminton" />
        </span>
        <div>
          <h1>VQ Badminton</h1>
          <small>{isViewer ? 'Bảng theo dõi trực tiếp' : 'Điều hành giải đấu'}</small>
        </div>
      </div>

      {isViewer && <a className="viewer-login-link" href="/login"><LogIn size={16} /> Đăng nhập BTC</a>}
      {!isViewer && (
        <div id="toolbar" className="toolbar">
          <a href="/viewer" target="_blank" rel="noopener">Link xem trực tiếp</a>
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
