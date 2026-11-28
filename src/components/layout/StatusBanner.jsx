import React from 'react';
import { EVENT_NAMES } from '../../engine/constants.js';

export function StatusBanner({ isViewer, eventId, mode, page, qaLocal, notice, liveStatusText }) {
  if (isViewer) {
    return (
      <div id="status" className="status-banner" role="status">
        <span>{liveStatusText}</span>
      </div>
    );
  }

  const modeLabel =
    page === 'demo-setup'
      ? 'GIẢ LẬP'
      : mode === 'test'
        ? 'TEST · Mô phỏng'
        : 'GIẢI THẬT';

  return (
    <div id="status" className="status-banner" data-mode={mode} role="status">
      <div>
        <span className="status-pill">{EVENT_NAMES[eventId]}</span>{' '}
        {qaLocal && <span className="status-pill">QA CỤC BỘ</span>}{' '}
        <span>{modeLabel}</span>
        {notice && <span> · {notice}</span>}
      </div>
      {liveStatusText && <small>{liveStatusText}</small>}
    </div>
  );
}
