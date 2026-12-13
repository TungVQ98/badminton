import React, { useState } from 'react';

export function StartMatchModal({ match, onClose, onStart }) {
  const [sets, setSets] = useState(1);
  const [target, setTarget] = useState(match.scoringPreset?.target ?? 21);
  const [cap, setCap] = useState(match.scoringPreset?.cap ?? 25);
  const [error, setError] = useState('');
  const series = match.bestOf > 1;

  function submit(event) {
    event.preventDefault();
    setError('');
    try {
      onStart(match.id, { sets: Number(sets), target: Number(target), cap: Number(cap) });
    } catch (exception) {
      setError(exception.message);
    }
  }

  return <div className="modal-backdrop" onClick={event => event.target === event.currentTarget && onClose()}>
    <div className="modal-card" role="dialog" aria-modal="true" aria-labelledby="start-match-title">
      <div className="modal-head">
        <h2 id="start-match-title">Bắt đầu trận {match.id}</h2>
        <button type="button" className="btn-sm" onClick={onClose}>Đóng</button>
      </div>
      <form onSubmit={submit}>
        <div className="fields">
          <label>Số séc <input type="number" min="1" max="5" required value={sets} disabled={series}
            onChange={event => setSets(event.target.value)} /></label>
          <label>Điểm thắng mỗi séc <input type="number" min="1" max="999" required value={target}
            onChange={event => setTarget(event.target.value)} /></label>
          <label>Điểm chạm tối đa <input type="number" min={target || 1} max="999" required value={cap}
            onChange={event => setCap(event.target.value)} /></label>
        </div>
        <p>Thắng séc khi đủ điểm thắng và dẫn 2 điểm, hoặc chạm điểm tối đa trước.</p>
        {series ? <p>Trận này thuộc loạt tranh giải đã chia sẵn. Mỗi lượt có một séc.</p>
          : Number(sets) > 1 && <p>Đội thắng {Math.floor(Number(sets) / 2) + 1} séc trước thắng trận.
            {Number(sets) % 2 === 0 && ' Nếu hòa sau số séc đã chọn, đánh thêm một séc quyết định cùng luật điểm.'}</p>}
        {error && <p className="callout callout-danger" role="alert">{error}</p>}
        <div className="btn-row">
          <button type="button" onClick={onClose}>Hủy</button>
          <button type="submit" className="btn-primary">Bắt đầu đánh</button>
        </div>
      </form>
    </div>
  </div>;
}
