import React from 'react';
import { Calendar, Database, FlaskConical, GitBranch, LayoutGrid, PlayCircle, Sliders } from 'lucide-react';
import { EVENT_NAMES, FUNCTION_PAGES } from '../../engine/constants.js';

const PAGE_ICONS = {
  run: PlayCircle,
  overview: LayoutGrid,
  graph: GitBranch,
  courts: Calendar,
  setup: Sliders,
  lab: FlaskConical,
  export: Database,
};

export function Navigation({ eventId, page, onSelectEvent, onSelectPage }) {
  const activePage = page === 'demo-setup' ? 'lab' : page;

  return (
    <nav id="nav" className="app-nav" aria-label="Điều hướng giải đấu">
      <div className="nav-group nav-events" role="group" aria-label="Nội dung thi đấu">
        {Object.entries(EVENT_NAMES).map(([id, label]) => (
          <button
            key={id}
            type="button"
            className={`nav-btn ${id === eventId ? 'is-event-active' : ''}`}
            aria-pressed={id === eventId}
            onClick={() => onSelectEvent(id)}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="nav-group" role="group" aria-label="Trang chức năng">
        {FUNCTION_PAGES.map(([id, label]) => {
          const Icon = PAGE_ICONS[id];
          const isCurrent = id === activePage;
          return (
            <button
              key={id}
              type="button"
              className={`nav-btn ${isCurrent ? 'is-active' : ''}`}
              aria-current={isCurrent ? 'page' : undefined}
              onClick={() => onSelectPage(id)}
            >
              {Icon && <Icon size={15} />}
              {label}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
