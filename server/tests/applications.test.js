/**
 * API integration tests.
 * Each test calls the real Express app (via supertest) backed by a real
 * MongoDB database, then checks both the HTTP response AND what was
 * actually stored in the database.
 *
 * Which database?
 *  - If TEST_MONGODB_URI is set (in server/.env), that one is used, e.g. a
 *    "jobtrail_test" database on MongoDB Atlas.
 *  - Otherwise a temporary in-memory MongoDB is started (mongodb-memory-server).
 */
require('dotenv').config({ quiet: true });
const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../src/app');
const { Application } = require('../src/models/Application');

let mongod; // only set when using the in-memory server

beforeAll(async () => {
  const testUri = process.env.TEST_MONGODB_URI;

  if (testUri) {
    await mongoose.connect(testUri);
    // Safety guard: the tests delete every application, so never run them
    // against a database that isn't clearly a test database.
    const dbName = mongoose.connection.name;
    if (!dbName.endsWith('_test')) {
      await mongoose.disconnect();
      throw new Error(`Refusing to run tests on database "${dbName}". Its name must end with "_test".`);
    }
  } else {
    const { MongoMemoryServer } = require('mongodb-memory-server');
    mongod = await MongoMemoryServer.create();
    await mongoose.connect(mongod.getUri());
  }
});

beforeEach(async () => {
  await Application.deleteMany({}); // every test starts with an empty collection
});

afterAll(async () => {
  await Application.deleteMany({});
  await mongoose.disconnect();
  if (mongod) await mongod.stop();
});

const validApplication = {
  company: 'Acme Corp',
  role: 'Software Developer Intern',
  location: 'Remote',
  jobUrl: 'https://example.com/jobs/1',
  appliedDate: '2026-12-10',
  notes: 'Referred by a friend',
};

// Helper: insert directly into the DB, bypassing the API.
function insert(overrides = {}) {
  return Application.create({ ...validApplication, ...overrides });
}

describe('GET /api/health', () => {
  it('reports the API and database as up', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok', database: 'connected' });
  });
});

describe('POST /api/applications', () => {
  it('creates an application, applies defaults and stores it', async () => {
    const res = await request(app).post('/api/applications').send(validApplication);

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ company: 'Acme Corp', role: 'Software Developer Intern', status: 'Applied' });
    expect(res.body._id).toBeDefined();
    expect(res.body.createdAt).toBeDefined();

    const stored = await Application.findById(res.body._id);
    expect(stored).not.toBeNull();
    expect(stored.company).toBe('Acme Corp');
    expect(stored.appliedDate.toISOString()).toBe('2026-12-10T00:00:00.000Z');
  });

  it('trims whitespace from text fields', async () => {
    const res = await request(app)
      .post('/api/applications')
      .send({ company: '   Acme   ', role: '  Intern ' });

    expect(res.status).toBe(201);
    expect(res.body.company).toBe('Acme');
    expect(res.body.role).toBe('Intern');
  });

  it('returns field errors when required fields are missing', async () => {
    const res = await request(app).post('/api/applications').send({ location: 'Remote' });

    expect(res.status).toBe(400);
    expect(res.body.message).toBe('Validation failed');
    expect(res.body.errors).toEqual({ company: 'Company is required', role: 'Role is required' });
    expect(await Application.countDocuments()).toBe(0);
  });

  it('rejects an unknown status', async () => {
    const res = await request(app)
      .post('/api/applications')
      .send({ ...validApplication, status: 'Ghosted' });

    expect(res.status).toBe(400);
    expect(res.body.errors.status).toMatch(/Status must be one of/);
  });

  it('rejects a job URL that is not http(s)', async () => {
    const res = await request(app)
      .post('/api/applications')
      .send({ ...validApplication, jobUrl: 'javascript:alert(1)' });

    expect(res.status).toBe(400);
    expect(res.body.errors.jobUrl).toBe('Job URL must start with http:// or https://');
  });

  it('rejects an invalid date', async () => {
    const res = await request(app)
      .post('/api/applications')
      .send({ ...validApplication, appliedDate: 'not-a-date' });

    expect(res.status).toBe(400);
    expect(res.body.errors.appliedDate).toBe('Invalid value for appliedDate');
  });

  it('stores a follow-up date', async () => {
    const res = await request(app)
      .post('/api/applications')
      .send({ ...validApplication, followUpDate: '2026-12-15' });

    expect(res.status).toBe(201);
    const stored = await Application.findById(res.body._id);
    expect(stored.followUpDate.toISOString()).toBe('2026-12-15T00:00:00.000Z');
  });

  it('rejects a follow-up date before the applied date', async () => {
    const res = await request(app)
      .post('/api/applications')
      .send({ ...validApplication, followUpDate: '2026-12-09' });

    expect(res.status).toBe(400);
    expect(res.body.errors.followUpDate).toBe("Follow-up date can't be before the applied date");
    expect(await Application.countDocuments()).toBe(0);
  });

  it('rejects text that is too long', async () => {
    const res = await request(app)
      .post('/api/applications')
      .send({ ...validApplication, company: 'x'.repeat(101) });

    expect(res.status).toBe(400);
    expect(res.body.errors.company).toBe('Company must be at most 100 characters');
  });

  it('ignores fields the client is not allowed to set', async () => {
    const fakeId = new mongoose.Types.ObjectId().toString();
    const res = await request(app)
      .post('/api/applications')
      .send({ ...validApplication, _id: fakeId, createdAt: '2000-01-01', isAdmin: true });

    expect(res.status).toBe(201);
    expect(res.body._id).not.toBe(fakeId);
    expect(res.body.createdAt.startsWith('2000')).toBe(false);
    expect(res.body.isAdmin).toBeUndefined();
  });

  it('returns 400 for malformed JSON', async () => {
    const res = await request(app)
      .post('/api/applications')
      .set('Content-Type', 'application/json')
      .send('{"company": "Acme",');

    expect(res.status).toBe(400);
    expect(res.body.message).toBe('Malformed JSON in request body');
  });

  it('returns 400 when the body is not a JSON object', async () => {
    const res = await request(app).post('/api/applications').send([validApplication]);

    expect(res.status).toBe(400);
    expect(res.body.message).toBe('Request body must be a JSON object');
  });
});

describe('GET /api/applications', () => {
  it('returns all applications, newest first by default', async () => {
    await insert({ company: 'First' });
    await insert({ company: 'Second' });

    const res = await request(app).get('/api/applications');

    expect(res.status).toBe(200);
    expect(res.body.map((a) => a.company)).toEqual(['Second', 'First']);
  });

  it('sorts by company name', async () => {
    await insert({ company: 'Zeta' });
    await insert({ company: 'Alpha' });

    const res = await request(app).get('/api/applications?sort=company');

    expect(res.body.map((a) => a.company)).toEqual(['Alpha', 'Zeta']);
  });

  it('filters by status', async () => {
    await insert({ company: 'A', status: 'Applied' });
    await insert({ company: 'B', status: 'Offer' });

    const res = await request(app).get('/api/applications?status=Offer');

    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
    expect(res.body[0].company).toBe('B');
  });

  it('searches company, role and location case-insensitively', async () => {
    await insert({ company: 'Acme', role: 'Backend Intern', location: 'Pune' });
    await insert({ company: 'Globex', role: 'Frontend Intern', location: 'Remote' });

    const byCompany = await request(app).get('/api/applications?search=acme');
    const byRole = await request(app).get('/api/applications?search=FRONTEND');
    const byLocation = await request(app).get('/api/applications?search=pun');

    expect(byCompany.body.map((a) => a.company)).toEqual(['Acme']);
    expect(byRole.body.map((a) => a.company)).toEqual(['Globex']);
    expect(byLocation.body.map((a) => a.company)).toEqual(['Acme']);
  });

  it('treats regex characters in the search text literally', async () => {
    await insert({ company: 'C++ Shop' });
    await insert({ company: 'CCC Shop' });

    const res = await request(app).get('/api/applications').query({ search: 'C++' });

    expect(res.status).toBe(200);
    expect(res.body.map((a) => a.company)).toEqual(['C++ Shop']);
  });

  it('rejects an invalid status filter or sort', async () => {
    const badStatus = await request(app).get('/api/applications?status=Ghosted');
    const badSort = await request(app).get('/api/applications?sort=constructor');
    const repeated = await request(app).get('/api/applications?status=Applied&status=Offer');

    expect(badStatus.status).toBe(400);
    expect(badSort.status).toBe(400);
    expect(repeated.status).toBe(400);
  });
});

describe('GET /api/applications/stats', () => {
  it('counts applications per status, including zeros', async () => {
    await insert({ status: 'Applied' });
    await insert({ status: 'Applied' });
    await insert({ status: 'Offer' });

    const res = await request(app).get('/api/applications/stats');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      total: 3,
      byStatus: { Wishlist: 0, Applied: 2, Interview: 0, Offer: 1, Rejected: 0 },
    });
  });
});

describe('GET /api/applications/:id', () => {
  it('returns one application', async () => {
    const doc = await insert();
    const res = await request(app).get(`/api/applications/${doc._id}`);

    expect(res.status).toBe(200);
    expect(res.body.company).toBe('Acme Corp');
  });

  it('returns 404 for a well-formed id that does not exist', async () => {
    const id = new mongoose.Types.ObjectId();
    const res = await request(app).get(`/api/applications/${id}`);

    expect(res.status).toBe(404);
    expect(res.body.message).toBe('Application not found');
  });

  it('returns 400 for a malformed id', async () => {
    const res = await request(app).get('/api/applications/not-an-id');

    expect(res.status).toBe(400);
    expect(res.body.message).toBe('Invalid application id');
  });
});

describe('PATCH /api/applications/:id', () => {
  it('updates only the fields sent and saves them', async () => {
    const doc = await insert();
    const res = await request(app).patch(`/api/applications/${doc._id}`).send({ status: 'Interview' });

    expect(res.status).toBe(200);
    expect(res.body.status).toBe('Interview');
    expect(res.body.company).toBe('Acme Corp');

    const stored = await Application.findById(doc._id);
    expect(stored.status).toBe('Interview');
  });

  it('validates updates the same way as creates', async () => {
    const doc = await insert();
    const res = await request(app).patch(`/api/applications/${doc._id}`).send({ company: '   ', status: 'Nope' });

    expect(res.status).toBe(400);
    expect(Object.keys(res.body.errors).sort()).toEqual(['company', 'status']);

    const stored = await Application.findById(doc._id);
    expect(stored.company).toBe('Acme Corp'); // unchanged
  });

  it('rejects an edit that moves the applied date after the follow-up date', async () => {
    const doc = await insert({ followUpDate: '2026-12-15' });
    const res = await request(app).patch(`/api/applications/${doc._id}`).send({ appliedDate: '2026-12-20' });

    expect(res.status).toBe(400);
    expect(res.body.errors.followUpDate).toBe("Follow-up date can't be before the applied date");

    const stored = await Application.findById(doc._id);
    expect(stored.appliedDate.toISOString()).toBe('2026-12-10T00:00:00.000Z'); // unchanged
  });

  it('rejects an update with no editable fields', async () => {
    const doc = await insert();
    const res = await request(app).patch(`/api/applications/${doc._id}`).send({ _id: 'x' });

    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/at least one field/);
  });

  it('returns 404 when the application does not exist', async () => {
    const id = new mongoose.Types.ObjectId();
    const res = await request(app).patch(`/api/applications/${id}`).send({ status: 'Offer' });

    expect(res.status).toBe(404);
  });
});

describe('DELETE /api/applications/:id', () => {
  it('deletes the application from the database', async () => {
    const doc = await insert();
    const res = await request(app).delete(`/api/applications/${doc._id}`);

    expect(res.status).toBe(204);
    expect(await Application.findById(doc._id)).toBeNull();
  });

  it('returns 404 when deleting twice', async () => {
    const doc = await insert();
    await request(app).delete(`/api/applications/${doc._id}`);
    const res = await request(app).delete(`/api/applications/${doc._id}`);

    expect(res.status).toBe(404);
  });
});

describe('Unknown routes', () => {
  it('return a JSON 404', async () => {
    const res = await request(app).get('/api/nope');

    expect(res.status).toBe(404);
    expect(res.body.message).toBe('Route not found: GET /api/nope');
  });
});
