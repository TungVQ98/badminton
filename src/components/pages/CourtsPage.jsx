import React, { useState } from 'react';
import { Search } from 'lucide-react';
import { team } from '../../engine/tournamentEngine.js';
import { courtNumber } from '../../utils/formatters.js';
import { MatchCard } from '../common/MatchCard.jsx';
import { SummaryBar } from './OperationsPage.jsx';

export function CourtsPage({ state, onGoSetup, onStart, onWin, onEdit, onAdjustScore }) {
  const [searchText, setSearchText] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  if (!state) {
    return (
      <section>
        <h2>Lịch sân</h2>
        <p>Chưa có giải đang chạy.</p>
        <button type="button" className="btn-primary" onClick={onGoSetup}>
          Thiết lập và nhập VĐV
        </button>
      </section>
    );
  }

  const qLower = searchText.trim().toLocaleLowerCase();
  const courts = [...new Set([
    ...Array.from({ length: state.c.courts }, (_, index) => courtNumber(state, index + 1)),
    ...state.matches.map(match => courtNumber(state, match)),
  ])];

  return (
    <section>
      <h2>Trận đã xếp sân</h2>
      <SummaryBar state={state} />

      <div className="filter-bar">
        <label className="viewer-search-label" style={{ flex: '1 1 240px', maxWidth: 360 }}>
          <Search size={15} />
          <input
            type="search"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            placeholder="Tìm VĐV, mã đội (Đ01), hoặc số trận…"
            style={{ border: 0, width: '100%', padding: '7px 4px', background: 'transparent' }}
          />
        </label>
        <div className="v-tools-group">
          {[
            ['all', 'Tất cả'],
            ['waiting', 'Chờ đánh'],
            ['live', 'Đang đánh'],
            ['done', 'Đã xong'],
          ].map(([k, label]) => (
            <button
              key={k}
              type="button"
              className={`btn-sm ${statusFilter === k ? 'selected' : ''}`}
              onClick={() => setStatusFilter(k)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {courts.map(court => {
        const list = state.matches
          .filter((m) => courtNumber(state, m) === court)
          .filter((m) => {
            if (statusFilter === 'waiting') return m.winner === null && !m.live;
            if (statusFilter === 'live') return m.winner === null && m.live;
            if (statusFilter === 'done') return m.winner !== null;
            return true;
          })
          .filter((m) => {
            if (!qLower) return true;
            if (String(m.id) === qLower) return true;
            return m.teams.some((tid) => {
              if (`đ${String(tid).padStart(2, '0')}`.includes(qLower) || `đ${tid}` === qLower) return true;
              return team(state, tid).players.some((pid) => state.players[pid].name.toLocaleLowerCase().includes(qLower));
            });
          })
          .sort((a, b) => a.start - b.start);

        if (list.length === 0 && (qLower || statusFilter !== 'all')) return null;

        return (
          <details key={court} open className="panel-details">
            <summary>
              Sân {court} · {list.length} trận
            </summary>
            <div className="court-grid" style={{ marginTop: 10 }}>
              {list.map((m) => (
                <MatchCard key={m.id} state={state} match={m} search={qLower} onStart={onStart} onWin={onWin} onEdit={onEdit} onAdjustScore={onAdjustScore} />
              ))}
            </div>
          </details>
        );
      })}
    </section>
  );
}
