import { STATUSES } from '../constants';

/**
 * Count per status. Clicking a status filters the list by it;
 * clicking it again (or "All") clears the filter.
 */
export default function StatsBar({ stats, activeStatus, onSelectStatus }) {
  const byStatus = stats?.byStatus ?? {};

  return (
    <nav className="stats" aria-label="Applications by status">
      <button
        type="button"
        className={`stat${activeStatus === '' ? ' stat-active' : ''}`}
        aria-pressed={activeStatus === ''}
        onClick={() => onSelectStatus('')}
      >
        <span className="stat-count">{stats?.total ?? '–'}</span>
        <span className="stat-label">All</span>
      </button>

      {STATUSES.map((status) => (
        <button
          key={status}
          type="button"
          className={`stat stat-${status.toLowerCase()}${activeStatus === status ? ' stat-active' : ''}`}
          aria-pressed={activeStatus === status}
          onClick={() => onSelectStatus(activeStatus === status ? '' : status)}
        >
          <span className="stat-count">{byStatus[status] ?? '–'}</span>
          <span className="stat-label">{status}</span>
        </button>
      ))}
    </nav>
  );
}
