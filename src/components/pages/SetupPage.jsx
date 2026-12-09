import React, { useState } from 'react';
import { Sparkles } from 'lucide-react';
import { CONFIG_FIELD_LABELS, ROUND_KIND_LABELS, SKILL_LEVELS } from '../../engine/constants.js';

function AttendanceChecklist({ config, roster }) {
  const storageKey = `badminton.attendance.${config.mode}`;
  const [arrived, setArrived] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey));
      return new Set(Array.isArray(saved) ? saved : []);
    } catch {
      return new Set();
    }
  });
  const [saveFailed, setSaveFailed] = useState(false);
  const occurrences = new Map();
  const players = roster.slice(0, 2 * config.n).flatMap(([rawName, gender] = [], index) => {
    const name = rawName?.trim();
    if (!name) return [];
    const identity = JSON.stringify([name.normalize('NFC').toLocaleLowerCase('vi'), gender || '']);
    const occurrence = (occurrences.get(identity) ?? 0) + 1;
    occurrences.set(identity, occurrence);
    return [{ name, index: index + 1, key: JSON.stringify([identity, occurrence]) }];
  });
  const count = players.filter(({ key }) => arrived.has(key)).length;

  function updateAttendance(key, checked) {
    const next = new Set(arrived);
    if (checked) next.add(key);
    else next.delete(key);
    setArrived(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify([...next]));
      setSaveFailed(false);
    } catch {
      setSaveFailed(true);
    }
  }

  return (
    <details>
      <summary>Điểm danh VĐV</summary>
      <p role="status">Đã đến {count}/{players.length} · Chưa đến {players.length - count}</p>
      {saveFailed && <p role="alert">Không thể lưu điểm danh trên trình duyệt này.</p>}
      {players.length === 0 ? <p>Nhập họ tên VĐV để tạo danh sách điểm danh.</p> : (
        <div className="roster-editor">
          <table className="roster-table">
            <thead>
              <tr><th scope="col">STT</th><th scope="col">Họ tên VĐV</th><th scope="col">Đã đến</th></tr>
            </thead>
            <tbody>
              {players.map(({ name, index, key }) => (
                <tr key={key}>
                  <td>{index}</td>
                  <th scope="row"><label htmlFor={`attendance-${index}`}>{name}</label></th>
                  <td>
                    <input
                      id={`attendance-${index}`}
                      type="checkbox"
                      aria-label={`VĐV ${index} ${name} đã đến`}
                      checked={arrived.has(key)}
                      onChange={(event) => updateAttendance(key, event.target.checked)}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </details>
  );
}

export function RosterTable({ config, roster, onChangeCell }) {
  const minimum = config.format === 'fixed' ? 4 : 8;
  if (!Number.isInteger(config.n) || 2 * config.n < minimum || config.n > 128) {
    return <p>Nhập số VĐV chẵn từ {minimum} đến 256.</p>;
  }

  const count = 2 * config.n;
  const registered = config.format === 'fixed' && config.pairing === 'registered';

  return (
    <>
      <p>
        Nhập {count} VĐV{config.mode === 'mixed' ? ` gồm ${config.n} nam và ${config.n} nữ` : ''}.
      </p>
      <div className="roster-editor">
        <table className="roster-table">
          <thead>
            <tr>
              <th scope="col">STT</th>
              <th scope="col">Họ tên VĐV</th>
              <th scope="col">Giới tính</th>
              <th scope="col">Trình độ</th>
              {registered && <th scope="col">Cặp đăng ký</th>}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: count }, (_, i) => {
              const [name = '', gender = config.mode === 'mixed' ? '' : config.mode, level = ''] = roster[i] ?? [];
              const index = i + 1;
              return (
                <tr key={i} data-roster-row>
                  <th scope="row">{index}</th>
                  <td>
                    <input
                      type="text"
                      aria-label={`Họ tên VĐV ${index}`}
                      value={name}
                      onChange={(e) => onChangeCell(i, 0, e.target.value)}
                    />
                  </td>
                  <td>
                    <select
                      aria-label={`Giới tính VĐV ${index}`}
                      value={gender}
                      onChange={(e) => onChangeCell(i, 1, e.target.value)}
                    >
                      <option value="">Chọn giới tính</option>
                      <option value="nam">Nam</option>
                      <option value="nữ">Nữ</option>
                    </select>
                  </td>
                  <td>
                    <select
                      aria-label={`Trình độ VĐV ${index}`}
                      value={level}
                      onChange={(e) => onChangeCell(i, 2, e.target.value)}
                    >
                      <option value="">Chọn trình độ</option>
                      {SKILL_LEVELS.map((val) => (
                        <option key={val} value={val}>
                          {val}
                        </option>
                      ))}
                    </select>
                  </td>
                  {registered && <td>Đội {Math.floor(i / 2) + 1}</td>}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}

export function SetupPage({
  cfg,
  roster,
  approved,
  courtInput,
  courtStatus,
  planPreview,
  onUpdateConfig,
  onUpdateCourts,
  onUpdateRoster,
  onFillSample,
  onToggleApproved,
  onPreviewPlan,
  onGoOverview,
  onCreateReal,
}) {
  return (
    <section>
      <h2>1. Thiết lập giải</h2>
      <div className="fields">
        <label>
          Thể thức
          <select id="format" value={cfg.format} onChange={(e) => onUpdateConfig('format', e.target.value)}>
            <option value="rotate">Đảo cặp</option>
            <option value="fixed">Giữ cặp · Loại trực tiếp</option>
          </select>
        </label>

        <label>
          Số VĐV
          <input
            id="n"
            type="number"
            min={cfg.format === 'fixed' ? 4 : 8}
            max={256}
            step={2}
            value={2 * cfg.n || ''}
            onChange={(e) => onUpdateConfig('n', Number(e.target.value) / 2)}
          />
        </label>

        {cfg.format === 'fixed' && (
          <label id="pairing-field">
            Cặp ban đầu
            <select id="pairing" value={cfg.pairing} onChange={(e) => onUpdateConfig('pairing', e.target.value)}>
              <option value="draw">Bốc thăm ghép cặp</option>
              <option value="registered">Ghép theo hai dòng liền nhau</option>
            </select>
          </label>
        )}

        {Object.entries(CONFIG_FIELD_LABELS)
          .filter(([k]) => k !== 'n')
          .map(([k, label]) => (
            <label key={k}>
              {label}
              <input
                id={k}
                type="number"
                value={cfg[k]}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  if (k === 'courts') onUpdateCourts(val, courtInput);
                  else onUpdateConfig(k, val);
                }}
              />
            </label>
          ))}

        <label>
          Số hiệu các sân
          <input
            id="court-ids"
            type="text"
            inputMode="text"
            placeholder="VD: 3, 5, 7"
            value={courtInput}
            onChange={(e) => onUpdateCourts(cfg.courts, e.target.value)}
          />
          <small>Để trống để đánh số từ 1.</small>
        </label>

        {cfg.format !== 'fixed' && (
          <label>
            Số trận vòng tranh giải (4 đội)
            <select
              id="medal-best-of"
              value={cfg.medalBestOf ?? 1}
              onChange={(e) => onUpdateConfig('medalBestOf', Number(e.target.value))}
            >
              <option value={1}>1 trận (Thắng 1)</option>
              <option value={3}>3 trận (Thắng 2/3)</option>
              <option value={5}>5 trận (Thắng 3/5)</option>
            </select>
          </label>
        )}
      </div>

      {courtStatus && (
        <p id="court-settings-status" role="status" className="callout callout-info">
          {courtStatus}
        </p>
      )}

      <div className="btn-row">
        <button type="button" onClick={onPreviewPlan}>
          Xem sơ đồ dự kiến
        </button>
        <button type="button" onClick={onGoOverview}>
          Sơ đồ toàn giải
        </button>
      </div>

      {planPreview && (
        <div id="plan" className="callout">
          {planPreview.error ? (
            <p className="callout-danger">{planPreview.error}</p>
          ) : (
            <>
              <ol>
                {planPreview.plan.rounds.map((r, idx) => (
                  <li key={idx}>
                    {ROUND_KIND_LABELS[r.kind]} · {r.n} đội · {r.matches} trận
                    {r.next ? ` · ${r.next} đội đi tiếp` : ''}
                    {r.automatic ? ` · ${r.automatic} suất miễn đấu` : ''}
                  </li>
                ))}
              </ol>
              <p>
                {planPreview.plan.matches} trận/nội dung · tối đa theo thể thức: {planPreview.plan.max} trận/VĐV. Cận dưới tải sân cho {cfg.contents} nội dung:{' '}
                {planPreview.plan.lower} phút. {planPreview.plan.lower > cfg.budget ? '⚠ Vượt thời gian thuê sân ngay ở cận dưới.' : ''}
              </p>
              <p>
                Lịch mẫu 1 nội dung: {planPreview.sampleMinutes} phút trên {cfg.courts} sân.{' '}
                {planPreview.sampleMinutes > cfg.budget ? '⚠ Lịch mẫu vượt thời gian thuê sân.' : ''}{' '}
                {cfg.contents > 1 ? 'Số nội dung chỉ dùng để dự trù. Phiên điều hành quản lý một nội dung.' : ''}
              </p>
            </>
          )}
        </div>
      )}

      <div style={{ marginTop: 24, paddingTop: 20, borderTop: '1px solid var(--line)' }}>
        <div className="operations-head">
          <h2>2. Nhập VĐV và bốc thăm</h2>
          <button type="button" className="btn-sm" onClick={onFillSample}>
            <Sparkles size={14} /> Điền VĐV mẫu
          </button>
        </div>

        <AttendanceChecklist key={cfg.mode} config={cfg} roster={roster} />

        <div id="roster-fields">
          <RosterTable config={cfg} roster={roster} onChangeCell={onUpdateRoster} />
        </div>

        {cfg.format !== 'fixed' && (
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, margin: '10px 0' }}>
            <input id="approve" type="checkbox" checked={approved} onChange={(e) => onToggleApproved(e.target.checked)} />
            <span>BTC phê duyệt sơ loại và suất miễn đấu ở thể thức đảo cặp</span>
          </label>
        )}

        <div className="btn-row">
          <button type="button" className="btn-primary" onClick={onCreateReal}>
            {cfg.format === 'fixed' && cfg.pairing === 'registered' ? 'Xếp nhánh giải thật' : 'Bốc thăm giải thật'}
          </button>
        </div>
      </div>
    </section>
  );
}
