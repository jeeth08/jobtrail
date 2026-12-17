const { Application, STATUSES, EDITABLE_FIELDS } = require('../models/Application');
const AppError = require('../utils/AppError');
const pick = require('../utils/pick');
const escapeRegex = require('../utils/escapeRegex');

// Allowed values for ?sort=
// _id is a tie-breaker: two documents created in the same millisecond would
// otherwise come back in an unpredictable order. ObjectIds increase over time.
const SORT_OPTIONS = {
  newest: { createdAt: -1, _id: -1 },
  oldest: { createdAt: 1, _id: 1 },
  company: { company: 1, _id: -1 },
};

/**
 * Reads one query-string parameter as a trimmed string.
 * `?status=a&status=b` arrives as an array, which we reject with 400.
 */
function readQueryString(query, name) {
  const value = query[name];
  if (value === undefined) return undefined;
  if (typeof value !== 'string') {
    throw new AppError(400, `Query parameter "${name}" must be a single value`);
  }
  return value.trim();
}

/**
 * Note: these handlers are async and simply `throw` on errors.
 * Express 5 catches rejected promises from async handlers and passes the
 * error to the error-handling middleware, so no try/catch is needed here.
 */

// GET /api/applications?status=Applied&search=acme&sort=newest
async function listApplications(req, res) {
  const status = readQueryString(req.query, 'status');
  const search = readQueryString(req.query, 'search');
  const sort = readQueryString(req.query, 'sort') || 'newest';

  const filter = {};

  if (status) {
    if (!STATUSES.includes(status)) {
      throw new AppError(400, `Invalid status filter. Use one of: ${STATUSES.join(', ')}`);
    }
    filter.status = status;
  }

  if (search) {
    // Case-insensitive "contains" match on company, role or location.
    const pattern = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ company: pattern }, { role: pattern }, { location: pattern }];
  }

  // Object.hasOwn (not SORT_OPTIONS[sort]) so "?sort=constructor" can't sneak through.
  if (!Object.hasOwn(SORT_OPTIONS, sort)) {
    throw new AppError(400, `Invalid sort. Use one of: ${Object.keys(SORT_OPTIONS).join(', ')}`);
  }

  const applications = await Application.find(filter).sort(SORT_OPTIONS[sort]);
  res.json(applications);
}

// GET /api/applications/stats  ->  { total, byStatus: { Wishlist: 0, Applied: 3, ... } }
async function getStats(req, res) {
  const groups = await Application.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]);

  // Start every status at 0 so the client always gets all five keys.
  const byStatus = Object.fromEntries(STATUSES.map((status) => [status, 0]));
  let total = 0;
  for (const { _id, count } of groups) {
    byStatus[_id] = count;
    total += count;
  }

  res.json({ total, byStatus });
}

// GET /api/applications/:id
async function getApplication(req, res) {
  const application = await Application.findById(req.params.id);
  if (!application) {
    throw new AppError(404, 'Application not found');
  }
  res.json(application);
}

// POST /api/applications
async function createApplication(req, res) {
  const data = pick(req.body, EDITABLE_FIELDS);
  const application = await Application.create(data); // schema validation runs here
  res.status(201).json(application);
}

// PATCH /api/applications/:id   (partial update: send only the fields that change)
async function updateApplication(req, res) {
  const updates = pick(req.body, EDITABLE_FIELDS);
  if (Object.keys(updates).length === 0) {
    throw new AppError(400, `Provide at least one field to update: ${EDITABLE_FIELDS.join(', ')}`);
  }

  const application = await Application.findById(req.params.id);
  if (!application) {
    throw new AppError(404, 'Application not found');
  }

  // Load -> modify -> save, so the full schema validation runs exactly as on create.
  application.set(updates);
  await application.save();
  res.json(application);
}

// DELETE /api/applications/:id
async function deleteApplication(req, res) {
  const deleted = await Application.findByIdAndDelete(req.params.id);
  if (!deleted) {
    throw new AppError(404, 'Application not found');
  }
  res.status(204).end();
}

module.exports = {
  listApplications,
  getStats,
  getApplication,
  createApplication,
  updateApplication,
  deleteApplication,
};
