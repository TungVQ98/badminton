import React, { useEffect, useState } from 'react';
import { CheckCircle2, Clock3, ReceiptText, Users } from 'lucide-react';
import { printRosterPdf } from '../../services/athleteExport.js';

const searchKey = value => value.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replaceAll('đ', 'd');
const codes = new Intl.Collator('vi', { numeric: true });
const paymentReports = [
  { gender: 'nam', label: 'Đôi nam' },
  { gender: 'nữ', label: 'Đôi nữ' },
];

export function PaymentsPage({ workflow, onDirty, onPool }) {
  const { data, connected, action, error, mutate } = workflow;
  const [draft, setDraft] = useState(null);
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('all');
  const [exportError, setExportError] = useState('');
  const roster = data?.roster ?? [];
  const stale = draft && draft.version !== data?.rosterVersion;
  const isPaid = player => draft?.changes.get(player.id) ?? player.paid === true;
  const paid = roster.filter(isPaid).length;
  const sortedRoster = [...roster].sort((a, b) => codes.compare(a.code, b.code));
  const confirmed = sortedRoster.filter(player => player.paid === true);
  const visible = sortedRoster.filter(player =>
    (status === 'all' || isPaid(player) === (status === 'paid'))
    && searchKey(player.name + ' ' + player.code).includes(searchKey(query.trim())));

  useEffect(() => {
    if (!draft) return;
    const warn = event => { event.preventDefault(); event.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [draft]);

  function edit(player, value) {
    const changes = new Map(draft?.changes);
    if (value === (player.paid === true)) changes.delete(player.id);
    else changes.set(player.id, value);
    setDraft(changes.size ? { version: draft?.version ?? data.rosterVersion, changes } : null);
    onDirty(changes.size > 0);
  }

  function discard() {
    setDraft(null);
    onDirty(false);
  }

  async function save() {
    const result = await mutate('savePayments', {
      changes: [...draft.changes].map(([id, paid]) => ({ id, paid })),
    });
    if (result) discard();
  }

  function exportConfirmed(label, players) {
    setExportError('');
    try {
      printRosterPdf(label, players, { title: 'Đã xác nhận tham gia', includeNotes: false });
    } catch (error) {
      setExportError(error.message);
    }
  }

  return <section className="payments-page" aria-labelledby="payments-title">
    <header className="payments-head">
      <div><h2 id="payments-title"><ReceiptText size={24} /> Đối soát lệ phí</h2>
        <p>Chỉ VĐV đã xác nhận chuyển khoản mới có thể đăng ký thi đấu.</p></div>
      <button type="button" onClick={onPool}>Mở danh sách VĐV chung</button>
    </header>
    <div className="payments-stats">
      <div><Users size={18} /><span>Tổng VĐV</span><strong>{roster.length}</strong></div>
      <div className="is-paid"><CheckCircle2 size={18} /><span>Đã chuyển khoản</span><strong>{paid}</strong></div>
      <div className="is-pending"><Clock3 size={18} /><span>Chưa xác nhận</span><strong>{roster.length - paid}</strong></div>
    </div>
    <div className="workflow-tools">
      <label>Tìm tên hoặc mã VĐV <input type="search" value={query} onChange={event => setQuery(event.target.value)} /></label>
      <label>Trạng thái <select value={status} onChange={event => setStatus(event.target.value)}>
        <option value="all">Tất cả</option>
        <option value="paid">Đã chuyển khoản</option>
        <option value="unpaid">Chưa xác nhận</option>
      </select></label>
      <button type="button" className="btn-primary" disabled={!draft || stale || !connected || !!action}
        onClick={save}>Lưu xác nhận</button>
      {paymentReports.map(({ gender, label }) => {
        const players = confirmed.filter(player => player.gender === gender);
        return <button key={gender} type="button" disabled={!players.length}
          onClick={() => exportConfirmed(label, players)}>
          In / Lưu PDF · {label}
        </button>;
      })}
      {draft && <button type="button" disabled={!!action} onClick={discard}>Hủy sửa</button>}
      {draft && <span role="status">{draft.changes.size} thay đổi chưa lưu</span>}
    </div>
    {!connected && <p role="status">{workflow.connectionError || 'Đang kết nối máy chủ.'}</p>}
    {stale && <p role="alert">Danh sách đã đổi trên thiết bị khác. Hủy bản sửa để đối soát lại.</p>}
    {error && <p role="alert" className="workflow-error">{error}</p>}
    {exportError && <p role="alert" className="workflow-error">{exportError}</p>}
    {visible.length ? <div className="payments-scroll" tabIndex={0} aria-label="Bảng đối soát lệ phí">
      <table className="payments-table">
        <thead><tr><th scope="col">Mã VĐV</th><th scope="col">Họ tên</th><th scope="col">Giới tính</th>
          <th scope="col">Hạng</th><th scope="col">Chuyển khoản</th></tr></thead>
        <tbody>{visible.map(player => {
          const checked = isPaid(player);
          return <tr key={player.id}>
            <td className="payment-code">{player.code}</td><th scope="row">{player.name}</th>
            <td>{player.gender === 'nam' ? 'Nam' : player.gender === 'nữ' ? 'Nữ' : '—'}</td>
            <td>{player.level || '—'}</td>
            <td className={checked ? 'is-paid' : 'is-pending'}>
              <label className="payment-check">
                <input type="checkbox" checked={checked} disabled={!connected || !!action || !!stale}
                  aria-label={`Đã chuyển khoản: ${player.name} (${player.code})`}
                  onChange={event => edit(player, event.target.checked)} />
                <span>{checked ? 'Đã xác nhận' : 'Chưa xác nhận'}</span>
              </label>
            </td>
          </tr>;
        })}</tbody>
      </table>
    </div> : connected && <p>{roster.length ? 'Không có VĐV phù hợp với bộ lọc.' : 'Danh sách VĐV chung đang trống.'}</p>}
  </section>;
}
