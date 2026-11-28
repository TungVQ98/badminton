import React from 'react';
import { SummaryBar } from './OperationsPage.jsx';
import { RosterTable } from './SetupPage.jsx';

export function DemoSetupPage({ demoDraft, onUpdateCell, onConfirmDraw }) {
  if (!demoDraft) return null;
  return (
    <section>
      <h2>Danh sách giả lập · {demoDraft.config.n * 2} VĐV</h2>
      <p>Kiểm tra hoặc sửa danh sách trước khi xếp lịch cho {demoDraft.config.n} đội.</p>
      <div className="btn-row">
        <button type="button" className="btn-primary" onClick={onConfirmDraw}>
          Bốc thăm giả lập
        </button>
      </div>
      <RosterTable config={demoDraft.config} roster={demoDraft.players} onChangeCell={onUpdateCell} />
    </section>
  );
}

export function LabPage({
  dis,
  policy,
  report,
  mode,
  state,
  onChangeDis,
  onChangePolicy,
  onCreateTest,
  onSimStep,
  onRunBatch,
  onStopBatch,
}) {
  return (
    <section>
      <h2>TEST LAB</h2>
      <p>Dùng cấu hình ở Thiết lập. TEST lưu riêng.</p>

      <div className="fields" style={{ maxWidth: 480 }}>
        <label>
          Phân bố
          <select id="dis" value={dis} onChange={(e) => onChangeDis(e.target.value)}>
            <option value="even">Đồng đều</option>
            <option value="random">Ngẫu nhiên</option>
            <option value="strong">Thiên mạnh</option>
            <option value="weak">Thiên yếu</option>
          </select>
        </label>

        <label>
          Kết quả
          <select id="policy" value={policy} onChange={(e) => onChangePolicy(e.target.value)}>
            <option value="random">50/50</option>
            <option value="weighted">Theo sức mạnh</option>
          </select>
        </label>
      </div>

      <div className="btn-row">
        <button type="button" className="btn-primary" onClick={onCreateTest}>
          Tạo TEST theo cấu hình
        </button>
        {['Trận', 'Nhóm', 'Lượt', 'Vòng', 'Toàn giải'].map((label, idx) => (
          <button key={label} type="button" onClick={() => onSimStep(idx)}>
            Chạy {label}
          </button>
        ))}
        <button type="button" onClick={() => onRunBatch(100)}>
          100 giải
        </button>
        <button type="button" onClick={() => onRunBatch(1000)}>
          1.000 giải
        </button>
        <button type="button" onClick={onStopBatch}>
          Dừng
        </button>
      </div>

      {report && <pre className="callout">{report}</pre>}
      {mode === 'test' && state && <SummaryBar state={state} />}
    </section>
  );
}
