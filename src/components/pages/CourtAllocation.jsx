import React, { useEffect, useState } from 'react';
import { EVENT_NAMES } from '../../engine/constants.js';
import { parseCourtIds } from '../../utils/formatters.js';

export function CourtAllocation({ workflow, fallbackInput, onDirty }) {
  const [draft, setDraft] = useState(null);
  const plan = workflow.data?.courtPlan;
  const events = workflow.data?.events ?? [];
  const official = plan?.allocations ?? Object.fromEntries(events.map(event => [event.eventId, event.activeCourts]));
  const activeCourts = events.flatMap(event => event.activeCourts ?? []);
  const input = draft?.input ?? (plan?.ids ?? [...new Set(activeCourts)]).join(', ');
  const text = draft || input ? input : fallbackInput;
  const ids = parseCourtIds(text) ?? [];
  const allocations = draft?.allocations ?? official;
  const changedElsewhere = draft && draft.base !== JSON.stringify(plan ?? null);
  const visible = [...new Set(ids.filter(id => Number.isSafeInteger(id) && id > 0))];
  const assigned = Object.values(allocations).flat();
  const valid = ids.length > 0 && ids.length <= 32 && visible.length === ids.length
    && assigned.every(court => visible.includes(court)) && assigned.length === new Set(assigned).size;

  useEffect(() => {
    if (!draft) return;
    const warn = event => { event.preventDefault(); event.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [draft]);

  function edit(nextInput, nextAllocations) {
    setDraft({ input: nextInput, allocations: nextAllocations, base: draft?.base ?? JSON.stringify(plan ?? null) });
    onDirty(true);
  }

  return <section className="callout" aria-labelledby="court-allocation-title">
    <h3 id="court-allocation-title">Phân bổ sân theo nội dung</h3>
    <p>Nhập các sân của giải, rồi chọn sân dành riêng cho từng nội dung.</p>
    <div className="workflow-tools">
      <label>Danh sách sân chung
        <input value={text} placeholder="Ví dụ: 3, 5, 7, 9" disabled={!!workflow.action}
          onChange={e => edit(e.target.value, allocations)} />
      </label>
    </div>
    <div className="fields">
      {Object.entries(EVENT_NAMES).map(([id, label]) => {
        const selected = allocations[id] ?? [];
        const isLocked = events.some(event => event.eventId === id && event.hasReal);
        return <fieldset key={id} disabled={isLocked || !!workflow.action}>
          <legend>{label}{isLocked ? ' · Đã bốc thăm' : ''}</legend>
          {visible.map(court => {
            const owner = Object.keys(allocations).find(event => event !== id && allocations[event].includes(court));
            return <label key={court} style={{ display: 'block' }}>
              <input type="checkbox" checked={selected.includes(court)} disabled={Boolean(owner)}
                onChange={e => edit(text, {
                  ...allocations,
                  [id]: e.target.checked ? [...selected, court] : selected.filter(value => value !== court),
                })} />
              {' '}Sân {court}{owner && ` · Đã gán cho ${EVENT_NAMES[owner]}`}
            </label>;
          })}
          {selected.some(court => !visible.includes(court)) && <p>Danh sách sân chung thiếu sân đã gán.</p>}
        </fieldset>;
      })}
    </div>
    {draft && !valid && <p role="alert">Kiểm tra số hiệu sân, sân dùng chung và các sân đã gán.</p>}
    {changedElsewhere && <p role="alert">Phân bổ sân đã đổi trên thiết bị khác. Hủy bản sửa để tải lại phân bổ đã lưu.</p>}
    {!workflow.connected && <p role="status">Cần kết nối D1 để lưu phân bổ sân.</p>}
    {workflow.error && <p role="alert">{workflow.error}</p>}
    <div className="btn-row">
      <button type="button" className="btn-primary" disabled={!draft || !valid || !workflow.connected || !!workflow.action || changedElsewhere}
        onClick={async () => {
          const current = await workflow.mutate('saveCourts', { courtPlan: { ids, allocations } });
          if (current) { setDraft(null); onDirty(false); }
        }}>Lưu phân bổ sân</button>
      {draft && <button type="button" disabled={!!workflow.action} onClick={() => { setDraft(null); onDirty(false); }}>Hủy sửa sân</button>}
      {!draft && plan && <span role="status">Đã lưu phân bổ sân lên D1.</span>}
    </div>
  </section>;
}
