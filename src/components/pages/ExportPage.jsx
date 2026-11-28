import React from 'react';
import { Download, RotateCcw } from 'lucide-react';
import { LIVE_URL } from '../../engine/constants.js';

export function ExportPage({
  state,
  qaLocal,
  localPublisher,
  liveMessage,
  onExportJson,
  onExportCsv,
  onUndo,
  onImportJson,
  onConnectLiveKey,
}) {
  return (
    <section>
      <h2>Sao lưu và khôi phục</h2>

      {state && (
        <div className="btn-row">
          <button type="button" onClick={onExportJson}>
            <Download size={15} /> Xuất JSON
          </button>
          <button type="button" onClick={onExportCsv}>
            <Download size={15} /> Xuất CSV trận
          </button>
          <button type="button" onClick={onUndo}>
            <RotateCcw size={15} /> Hoàn tác kết quả sau cùng
          </button>
        </div>
      )}

      <div style={{ marginTop: 14 }}>
        <label style={{ display: 'block', fontWeight: 600 }}>
          Khôi phục từ tệp JSON
          <input
            id="import"
            type="file"
            accept=".json"
            style={{ display: 'block', marginTop: 8 }}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) onImportJson(file);
              e.target.value = '';
            }}
          />
        </label>
      </div>

      <hr style={{ margin: '22px 0', border: 0, borderTop: '1px solid var(--line)' }} />

      {qaLocal ? (
        <div>
          <p>
            <a href="/viewer" target="_blank" rel="noopener noreferrer">
              Mở trang xem QA cục bộ
            </a>
          </p>
          <p id="live-status" role="status">
            {liveMessage}
          </p>
        </div>
      ) : localPublisher ? (
        <div>
          <h3>Chia sẻ trực tiếp</h3>
          <p>
            <a href={LIVE_URL} target="_blank" rel="noopener noreferrer">
              Mở trang xem trực tiếp
            </a>
          </p>
          <p>main.py tự đồng bộ khi lưu giải thật.</p>
          <p id="live-status" role="status">
            {liveMessage}
          </p>
        </div>
      ) : (
        <div>
          <h3>Chia sẻ trực tiếp</h3>
          <p>
            <a href={LIVE_URL} target="_blank" rel="noopener noreferrer">
              Mở trang xem trực tiếp
            </a>
          </p>
          <p>Chọn tệp mã đồng bộ để công bố tên VĐV, lịch sân và kết quả của giải thật cho người có link.</p>
          <label style={{ display: 'block', fontWeight: 600 }}>
            Tệp mã đồng bộ
            <input
              id="live-key"
              type="file"
              accept=".txt"
              style={{ display: 'block', marginTop: 8 }}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onConnectLiveKey(file);
                e.target.value = '';
              }}
            />
          </label>
          <p id="live-status" role="status">
            {liveMessage}
          </p>
        </div>
      )}
    </section>
  );
}
