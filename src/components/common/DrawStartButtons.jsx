import React, { useState } from 'react';
import { authFetch } from '../../services/authService.js';

export function DrawStartButtons({ eventId, kind, disabled, announce = true, onDraw }) {
  const [readyAt, setReadyAt] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const ready = readyAt !== null && Date.now() - readyAt < 120_000;

  async function prepare() {
    setBusy(true);
    setError('');
    try {
      if (announce) {
        const response = await authFetch('/api/btc/draw-ready', {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ eventId, kind }),
        });
        if (!response.ok) throw new Error('Chưa mở được bảng quay trên Viewer. Hãy thử lại.');
        // Give the public Viewer a polling cycle to show the waiting screen.
        await new Promise(resolve => setTimeout(resolve, 1200));
      }
      setReadyAt(Date.now());
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function draw() {
    if (Date.now() - readyAt >= 120_000) {
      setReadyAt(null);
      setError('Lượt chờ đã hết hạn. Hãy xác nhận lại.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await onDraw();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return <div className="btn-row">
    <button type="button" disabled={disabled || busy || (kind === 'rotation' && ready)} onClick={prepare}>
      {kind === 'rotation' ? 'Bốc thăm đảo đồng đội' : 'Xác nhận tiến hành bốc thăm'}
    </button>
    <button type="button" className="btn-primary" disabled={disabled || busy || !ready} onClick={draw}>
      {kind === 'rotation' ? 'Xác nhận quay' : 'Bốc thăm'}
    </button>
    {kind === 'rotation' && ready && <span role="status">Bảng chờ đã mở. Chưa công bố cặp đấu.</span>}
    {error && <p role="alert">{error}</p>}
  </div>;
}
