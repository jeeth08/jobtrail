import { STATUSES } from '../constants';
import { formatDate } from '../utils/formValues';

/** One application in the list, with quick status change, edit and delete. */
export default function ApplicationCard({ application, isBeingEdited, onStatusChange, onEdit, onDelete }) {
  const { company, role, status, location, jobUrl, appliedDate, followUpDate, notes } = application;

  return (
    <article className={`card${isBeingEdited ? ' card-editing' : ''}`}>
      <header className="card-header">
        <div>
          <h3 className="card-title">{role}</h3>
          <p className="card-subtitle">
            {company}
            {location && <span> · {location}</span>}
          </p>
        </div>
        <span className={`badge badge-${status.toLowerCase()}`}>{status}</span>
      </header>

      <p className="card-meta">{appliedDate ? `Applied ${formatDate(appliedDate)}` : 'Not applied yet'}</p>
      {followUpDate && <p className="card-meta">Follow up {formatDate(followUpDate)}</p>}

      {/* React escapes text content, so notes can't inject HTML. */}
      {notes && <p className="card-notes">{notes}</p>}

      <footer className="card-actions">
        <select
          className="status-select"
          value={status}
          onChange={(event) => onStatusChange(application, event.target.value)}
          aria-label={`Change status for ${role} at ${company}`}
        >
          {STATUSES.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>

        {/* jobUrl is validated as http(s) on the server, so a "javascript:" link can't get here. */}
        {jobUrl && (
          <a className="link" href={jobUrl} target="_blank" rel="noopener noreferrer">
            Job posting ↗
          </a>
        )}

        <span className="spacer" />
        <button type="button" className="btn btn-small" onClick={() => onEdit(application)}>
          Edit
        </button>
        <button type="button" className="btn btn-small btn-danger" onClick={() => onDelete(application)}>
          Delete
        </button>
      </footer>
    </article>
  );
}
