import { useCallback, useEffect, useState } from 'react';
import * as api from '../api/applications';

/**
 * Loads the application list + stats for the current filters, and exposes
 * create / update / remove actions that refresh the data afterwards.
 */
export function useApplications({ status, search, sort }) {
  const [applications, setApplications] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  // Incrementing this number re-runs the effect below, i.e. "fetch again".
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    // If the filters change while a request is in flight, the old response
    // must not overwrite the newer one. `ignore` marks this run as stale.
    let ignore = false;

    setLoading(true);
    setError('');

    Promise.all([api.listApplications({ status, search, sort }), api.getStats()])
      .then(([list, statsData]) => {
        if (ignore) return;
        setApplications(list);
        setStats(statsData);
      })
      .catch((err) => {
        if (!ignore) setError(err.message);
      })
      .finally(() => {
        if (!ignore) setLoading(false);
      });

    return () => {
      ignore = true; // cleanup runs when dependencies change or the component unmounts
    };
  }, [status, search, sort, reloadKey]);

  const reload = useCallback(() => setReloadKey((key) => key + 1), []);

  // Mutations re-throw errors so the caller (e.g. the form) can show them.
  const create = useCallback(
    async (data) => {
      await api.createApplication(data);
      reload();
    },
    [reload]
  );

  const update = useCallback(
    async (id, changes) => {
      await api.updateApplication(id, changes);
      reload();
    },
    [reload]
  );

  const remove = useCallback(
    async (id) => {
      await api.deleteApplication(id);
      reload();
    },
    [reload]
  );

  return { applications, stats, loading, error, create, update, remove, reload };
}
