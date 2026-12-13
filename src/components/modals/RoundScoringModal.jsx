import React, { useState } from 'react';

export function RoundScoringModal({ round, starting, onClose, onSave }) {
  const [sets, setSets] = useState(round.scoring?.sets ?? 1);
  const [target, setTarget] = useState(round.scoring?.target ?? 21);
  const [cap, setCap] = useState(round.scoring?.cap ?? 25);
  const [error, setError] = useState('');

  function submit(event) {
    event.preventDefault();
    setError('');
    try {
      onSave({ sets: Number(sets), target: Number(target), cap: Number(cap) });
    } catch (exception) {
      setError(exception.message);
    }
  }

  return <div className="modal-backdrop" onClick={event => event.target === event.currentTarget && onClose()}>
    <div className="modal-card" role="dialog" aria-modal="true" aria-labelledby="round-scoring-title">
      <div className="modal-head">
        <h2 id="round-scoring-title">Luật thi đấu vòng {round.index}</h2>
        <button type="button" className="btn-sm" onClick={onClose}>Đóng</button>
      </div>
      <form onSubmit={submit}>
        <div className="fields">
          <label>Số séc mỗi trận <input type="number" min="1" max="5" required value={sets}
            onChange={event => setSets(event.target.value)} /></label>
          <label>Điểm thắng mỗi séc <input type="number" min="1" max="999" required value={target}
            onChange={event => setTarget(event.target.value)} /></label>
          <label>Điểm chạm tối đa <input type="number" min={target || 1} max="999" required value={cap}
            onChange={event => setCap(event.target.value)} /></label>
        </div>
        <p>Áp dụng cho mọi trận của vòng này. Đủ điểm thắng và dẫn 2 điểm, hoặc chạm điểm tối đa trước, thì thắng séc.</p>
        {Number(sets) > 1 && <p>Đội thắng {Math.floor(Number(sets) / 2) + 1} séc trước thắng trận.
            {Number(sets) % 2 === 0 && ' Nếu hòa sau số séc đã chọn, đánh thêm một séc quyết định cùng luật điểm.'}</p>}
        {error && <p className="callout callout-danger" role="alert">{error}</p>}
        <div className="btn-row">
          <button type="button" onClick={onClose}>Hủy</button>
          <button type="submit" className="btn-primary">{starting ? 'Lưu luật vòng và bắt đầu' : 'Lưu luật vòng'}</button>
        </div>
      </form>
    </div>
  </div>;
}
