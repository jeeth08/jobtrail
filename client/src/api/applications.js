/**
 * All communication with the backend lives in this file.
 * Components never call fetch() directly; they call these functions.
 */
const BASE_URL = '/api/applications';

/** Error thrown for any failed API call. `errors` holds per-field messages from the server. */
export class ApiError extends Error {
  constructor(message, status, errors = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.errors = errors;
  }
}

async function request(url, options = {}) {
  let response;
  try {
    response = await fetch(url, {
      headers: { 'Content-Type': 'application/json' },
      ...options,
    });
  } catch {
    // fetch only rejects on network failure (server down, offline...)
    throw new ApiError('Cannot reach the server. Check that the API is running.', 0);
  }

  if (response.status === 204) return null; // No Content (successful delete)

  // The body may not be JSON (e.g. the dev proxy's error page), so don't let parsing crash.
  const data = await response.json().catch(() => null);

  if (!response.ok) {
    const fallback =
      response.status >= 500
        ? 'The server had a problem. Check that the API and database are running.'
        : `Request failed (${response.status})`;
    throw new ApiError(data?.message || fallback, response.status, data?.errors || {});
  }

  return data;
}

export function listApplications({ status, search, sort } = {}) {
  const params = new URLSearchParams();
  if (status) params.set('status', status);
  if (search) params.set('search', search);
  if (sort) params.set('sort', sort);

  const query = params.toString();
  return request(query ? `${BASE_URL}?${query}` : BASE_URL);
}

export function getStats() {
  return request(`${BASE_URL}/stats`);
}

export function createApplication(data) {
  return request(BASE_URL, { method: 'POST', body: JSON.stringify(data) });
}

export function updateApplication(id, changes) {
  return request(`${BASE_URL}/${id}`, { method: 'PATCH', body: JSON.stringify(changes) });
}

export function deleteApplication(id) {
  return request(`${BASE_URL}/${id}`, { method: 'DELETE' });
}
