import ApplicationCard from './ApplicationCard';

export default function ApplicationList({ applications, hasFilters, editingId, onStatusChange, onEdit, onDelete }) {
  if (applications.length === 0) {
    return (
      <div className="empty-state">
        {hasFilters
          ? 'No applications match your filters.'
          : 'No applications yet. Add your first one using the form.'}
      </div>
    );
  }

  return (
    <div className="card-list">
      {applications.map((application) => (
        <ApplicationCard
          key={application._id}
          application={application}
          isBeingEdited={application._id === editingId}
          onStatusChange={onStatusChange}
          onEdit={onEdit}
          onDelete={onDelete}
        />
      ))}
    </div>
  );
}
