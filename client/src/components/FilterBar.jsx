import { STATUSES, SORT_OPTIONS } from '../constants';

/** Search box + status filter + sort order. Fully controlled by the parent. */
export default function FilterBar({ search, status, sort, onSearchChange, onStatusChange, onSortChange }) {
  return (
    <div className="filter-bar">
      <input
        type="search"
        className="search-input"
        placeholder="Search company, role or location"
        aria-label="Search applications"
        value={search}
        onChange={(event) => onSearchChange(event.target.value)}
      />
      <select aria-label="Filter by status" value={status} onChange={(event) => onStatusChange(event.target.value)}>
        <option value="">All statuses</option>
        {STATUSES.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
      <select aria-label="Sort applications" value={sort} onChange={(event) => onSortChange(event.target.value)}>
        {SORT_OPTIONS.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}
