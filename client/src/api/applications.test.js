import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError, createApplication, deleteApplication, listApplications } from './applications';

// Replace the browser's fetch with a fake that returns `body` with `status`.
function mockFetch(status, body) {
  const fetchMock = vi.fn().mockResolvedValue({
    ok: status >= 200 && status < 300,
    status,
    json: () => (body === undefined ? Promise.reject(new Error('no body')) : Promise.resolve(body)),
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('API client', () => {
  it('builds the query string from filters, skipping empty ones', async () => {
    const fetchMock = mockFetch(200, []);
    await listApplications({ status: 'Applied', search: 'C++ dev', sort: '' });

    expect(fetchMock).toHaveBeenCalledWith('/api/applications?status=Applied&search=C%2B%2B+dev', expect.any(Object));
  });

  it('sends JSON when creating', async () => {
    const fetchMock = mockFetch(201, { _id: '1', company: 'Acme' });
    const result = await createApplication({ company: 'Acme' });

    const [url, options] = fetchMock.mock.calls[0];
    expect(url).toBe('/api/applications');
    expect(options.method).toBe('POST');
    expect(options.headers['Content-Type']).toBe('application/json');
    expect(JSON.parse(options.body)).toEqual({ company: 'Acme' });
    expect(result).toEqual({ _id: '1', company: 'Acme' });
  });

  it('returns null for 204 No Content', async () => {
    mockFetch(204);
    await expect(deleteApplication('abc')).resolves.toBeNull();
  });

  it('throws an ApiError with the server message and field errors', async () => {
    mockFetch(400, { message: 'Validation failed', errors: { company: 'Company is required' } });

    const error = await createApplication({}).catch((err) => err);
    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(400);
    expect(error.message).toBe('Validation failed');
    expect(error.errors).toEqual({ company: 'Company is required' });
  });

  it('explains a 5xx response that has no JSON body', async () => {
    mockFetch(502);
    await expect(listApplications()).rejects.toThrow(/server had a problem/);
  });

  it('throws a friendly error when the server is unreachable', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    await expect(listApplications()).rejects.toThrow('Cannot reach the server');
  });
});
