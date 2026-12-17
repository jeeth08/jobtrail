import { useState } from 'react';
import ApplicationForm from './components/ApplicationForm';
import ApplicationList from './components/ApplicationList';
import FilterBar from './components/FilterBar';
import StatsBar from './components/StatsBar';
import { useApplications } from './hooks/useApplications';
import { useDebouncedValue } from './hooks/useDebouncedValue';

export default function App() {
  // Filter state. The search box updates instantly; the request waits 300 ms.
  const [statusFilter, setStatusFilter] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [sort, setSort] = useState('newest');
  const search = useDebouncedValue(searchInput.trim(), 300);

  const { applications, stats, loading, error, create, update, remove, reload } = useApplications({
    status: statusFilter,
    search,
    sort,
  });

  const [editing, setEditing] = useState(null); // the application in the form, or null when adding
  const [actionError, setActionError] = useState(''); // errors from status change / delete

  async function handleSubmit(payload) {
    // Errors are thrown back to the form, which shows them next to the fields.
    if (editing) {
      await update(editing._id, payload);
      setEditing(null);
    } else {
      await create(payload);
    }
  }

  async function handleStatusChange(application, status) {
    setActionError('');
    try {
      await update(application._id, { status });
    } catch (err) {
      setActionError(err.message);
    }
  }

  async function handleDelete(application) {
    const confirmed = window.confirm(`Delete "${application.role}" at ${application.company}? This cannot be undone.`);
    if (!confirmed) return;

    setActionError('');
    try {
      await remove(application._id);
      if (editing?._id === application._id) setEditing(null);
    } catch (err) {
      setActionError(err.message);
    }
  }

  function handleEdit(application) {
    setEditing(application);
    window.scrollTo({ top: 0, behavior: 'smooth' }); // the form is at the top on small screens
  }

  const hasFilters = Boolean(statusFilter || search);

  return (
    <div className="app">
      <header className="app-header">
        <h1>
          Job<span>Trail</span>
        </h1>
        <p>Track every job and internship application in one place.</p>
      </header>

      <StatsBar stats={stats} activeStatus={statusFilter} onSelectStatus={setStatusFilter} />

      <main className="layout">
        <section className="panel form-panel" aria-labelledby="form-heading">
          <h2 id="form-heading">{editing ? 'Edit application' : 'Add application'}</h2>
          <ApplicationForm
            key={editing?._id ?? 'new'}
            application={editing}
            onSubmit={handleSubmit}
            onCancel={() => setEditing(null)}
          />
        </section>

        <section className="panel list-panel" aria-labelledby="list-heading">
          <div className="list-header">
            <h2 id="list-heading">Applications</h2>
            {loading && <span className="loading">Loading...</span>}
          </div>

          <FilterBar
            search={searchInput}
            status={statusFilter}
            sort={sort}
            onSearchChange={setSearchInput}
            onStatusChange={setStatusFilter}
            onSortChange={setSort}
          />

          {actionError && (
            <div className="alert" role="alert">
              {actionError}
            </div>
          )}

          {error ? (
            <div className="alert" role="alert">
              <p>{error}</p>
              <button type="button" className="btn btn-small" onClick={reload}>
                Try again
              </button>
            </div>
          ) : (
            !(loading && applications.length === 0) && (
              <ApplicationList
                applications={applications}
                hasFilters={hasFilters}
                editingId={editing?._id}
                onStatusChange={handleStatusChange}
                onEdit={handleEdit}
                onDelete={handleDelete}
              />
            )
          )}
        </section>
      </main>
    </div>
  );
}
