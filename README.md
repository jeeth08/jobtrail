# JobTrail: Job Application Tracker (MERN)

JobTrail is a small full-stack app for keeping track of job and internship applications:
which companies you applied to, for what role, where each application stands, and what
happens next.

## The problem

Students applying for internships often send 20+ applications across job portals, referrals
and company career pages. The details end up scattered across emails, spreadsheets and memory,
which leads to missed interviews, duplicate applications and forgotten follow-ups. JobTrail keeps
every application in one place with a clear status pipeline and a quick overview.

## Features

- **Add, edit and delete applications**: company, role, status, location, job posting URL, applied date, follow-up date, notes
- **Status pipeline**: Wishlist → Applied → Interview → Offer / Rejected, changeable straight from the list
- **Follow-up reminders**: an optional follow-up date, shown on the card and never allowed before the applied date
- **Overview counters**: total applications and a count per status; click a counter to filter by it
- **Search**: case-insensitive search across company, role and location (debounced while typing)
- **Filter and sort**: by status; newest, oldest, or company A–Z
- **Validation on both sides**: instant client-side feedback, plus authoritative server-side validation with per-field error messages
- **Error handling**: consistent JSON errors from the API; loading, empty, error and "try again" states in the UI
- **Accessible form**: labelled inputs, `aria-invalid` and error descriptions for screen readers

## Tech stack

| Layer    | Technology | Why |
|----------|------------|-----|
| Database | **MongoDB** (Atlas or local) | Document model fits one self-contained "application" record |
| ODM      | **Mongoose 9** | Schema, validation, defaults and timestamps in one place |
| Backend  | **Node.js + Express 5** | Express 5 forwards errors from `async` handlers automatically |
| Frontend | **React 19 + Vite** | Fast dev server with a proxy to the API |
| Testing  | **Jest + Supertest** (API), **Vitest + React Testing Library** (UI) | Test real HTTP requests and real user interactions |

No UI framework or state-management library is used. Everything is plain React and CSS, so all of it can be read and explained.

## Architecture

```mermaid
flowchart LR
  subgraph Browser
    UI[React components] --> Hook[useApplications hook] --> Client[api/applications.js<br/>fetch wrapper]
  end
  Client -- "/api/* (Vite proxy in dev)" --> Express
  subgraph Server[Node.js / Express]
    Express[app.js] --> Routes[routes] --> MW[middleware<br/>validate id / JSON body] --> Ctrl[controllers]
    Ctrl --> Model[Mongoose model<br/>schema + validation]
    Ctrl -. throws .-> EH[errorHandler<br/>→ JSON error]
  end
  Model --> DB[(MongoDB)]
```

**Request lifecycle (example: adding an application)**

1. `ApplicationForm` validates the input (`validateApplication`) and calls `onSubmit` with a cleaned payload.
2. `useApplications.create` → `api/applications.js` sends `POST /api/applications` with a JSON body.
3. Vite's dev server proxies `/api` to Express on port 5050.
4. Express parses the JSON. `requireJsonBody` checks that it's an object, and the controller keeps only whitelisted fields.
5. `Application.create()` runs the Mongoose schema validation and inserts the document into MongoDB.
6. The API responds `201` with the saved document. On failure, `errorHandler` responds `400` with `{ message, errors }`.
7. The hook refreshes the list and stats. If there were errors, the form shows them next to the fields.

### Project structure

```
jobtrail/
├── server/                      # Express + MongoDB REST API
│   ├── src/
│   │   ├── app.js               # Express app: middleware, routes, error handling (no listen)
│   │   ├── server.js            # Entry point: load .env, connect to MongoDB, start listening
│   │   ├── config/db.js         # Mongoose connection
│   │   ├── models/Application.js        # Schema, validation rules, allowed fields
│   │   ├── controllers/applicationController.js  # Request handlers (business logic)
│   │   ├── routes/applicationRoutes.js  # URL → middleware → controller mapping
│   │   ├── middleware/          # validateObjectId, requireJsonBody, notFound, errorHandler
│   │   ├── utils/               # AppError, pick (field whitelist), escapeRegex
│   │   ├── data/                # Sample data + seeding logic
│   │   ├── seed.js              # `npm run seed`
│   │   └── devMemoryServer.js   # `npm run dev:memory` (optional, in-memory MongoDB)
│   └── tests/applications.test.js   # 31 API integration tests
├── client/                      # React frontend (Vite)
│   └── src/
│       ├── App.jsx              # Page layout and top-level state
│       ├── api/applications.js  # The only place that talks to the backend
│       ├── hooks/               # useApplications (data + actions), useDebouncedValue
│       ├── components/          # ApplicationForm, ApplicationList, ApplicationCard, FilterBar, StatsBar
│       ├── utils/               # validateApplication, form value conversion, date formatting
│       └── constants.js         # Statuses and sort options (mirror the server)
└── docs/
    ├── WALKTHROUGH.md           # Detailed code walkthrough and design decisions
    └── screenshots/
```

## REST API

Base URL: `http://localhost:5050/api`

| Method | Endpoint | Description | Success |
|--------|----------|-------------|---------|
| GET    | `/health` | API and database status | 200 |
| GET    | `/applications?status=&search=&sort=` | List applications. `sort` = `newest` (default), `oldest`, `company` | 200 |
| GET    | `/applications/stats` | `{ total, byStatus: { Wishlist, Applied, Interview, Offer, Rejected } }` | 200 |
| GET    | `/applications/:id` | One application | 200 |
| POST   | `/applications` | Create. `company` and `role` are required | 201 |
| PATCH  | `/applications/:id` | Partial update: send only the fields that change | 200 |
| DELETE | `/applications/:id` | Delete | 204 |

**Application fields:** `company`* (≤100), `role`* (≤100), `status` (`Wishlist` | `Applied` | `Interview` | `Offer` | `Rejected`, default `Applied`),
`location` (≤100), `jobUrl` (must start with `http://` or `https://`), `appliedDate` (date), `followUpDate` (date, not before `appliedDate`), `notes` (≤1000).
`_id`, `createdAt` and `updatedAt` are set by the server; clients can't overwrite them.

**Error format** (every error, from every endpoint):

```json
{ "message": "Validation failed", "errors": { "company": "Company is required" } }
```

| Status | When |
|--------|------|
| 400 | Validation failed, malformed JSON, body isn't an object, malformed id, invalid filter/sort |
| 404 | Application or route doesn't exist |
| 413 | Request body over 10 KB |
| 500 | Unexpected server error (logged on the server; details hidden from the client) |

## Setup and installation

### Prerequisites

- **Node.js 20+** and npm
- **MongoDB**: a free [MongoDB Atlas](https://www.mongodb.com/cloud/atlas/register) cluster (recommended) or a local MongoDB server

### 1. Install dependencies

```bash
git clone <this-repo-url>
cd jobtrail
npm run install:all        # installs server/ and client/ dependencies
```

### 2. Configure the database

```bash
cp server/.env.example server/.env
```

Edit `server/.env`:

```env
PORT=5050
MONGODB_URI=mongodb+srv://<user>:<password>@<cluster>.mongodb.net/jobtrail?retryWrites=true&w=majority
# optional, for tests (name must end in _test):
TEST_MONGODB_URI=mongodb+srv://<user>:<password>@<cluster>.mongodb.net/jobtrail_test?retryWrites=true&w=majority
```

For Atlas, make sure your IP is allowed under **Network Access** and the user exists under **Database Access**.
If the password contains special characters such as `@`, `:` or `/`, URL-encode them.

### 3. (Optional) Load sample data

```bash
npm run seed               # replaces all applications in MONGODB_URI with 6 sample ones
```

## Running the application

Use two terminals:

```bash
npm run dev:server         # API on http://localhost:5050 (restarts on file changes)
npm run dev:client         # UI  on http://localhost:5173
```

Open **http://localhost:5173**.

> **No MongoDB handy?** `npm run dev:memory --prefix server` starts the API on a temporary in-memory
> MongoDB with sample data (downloads a MongoDB binary on first run; data is lost on stop).

Production build of the frontend: `npm run build` (output in `client/dist`).

## Testing

```bash
npm test                   # runs both suites below
npm test --prefix server   # 31 API integration tests (Jest + Supertest)
npm test --prefix client   # 30 frontend tests (Vitest + React Testing Library)
```

**API tests** send real HTTP requests to the Express app, backed by a real MongoDB: `TEST_MONGODB_URI` if set,
otherwise an in-memory MongoDB. They check the HTTP response **and** what's actually stored in the database. They cover:
create (defaults, trimming, required fields, enum, URL, date, follow-up date before the applied date, max length, ignored fields like `_id`, malformed JSON,
non-object body), list (default sort, sort by company, status filter, case-insensitive search, regex characters
taken literally, invalid filter/sort/repeated params), stats (including zero counts), get by id (found, 404, malformed id),
partial update (persisted, validated, an applied date moved past the follow-up date rejected, empty update rejected, 404), delete (removed from DB, 404 on second delete), unknown routes.

To protect real data, the tests refuse to run on any database whose name doesn't end in `_test`.

**Frontend tests** cover the API client (query building, JSON requests, 204 handling, server/network errors),
client-side validation (including the follow-up date rule), form-value conversion (including date/time-zone handling), the form component
(validation messages, submitted payload, server errors shown next to fields, edit mode and cancel), and the
status counters (exact counts, "–" while loading, filter toggling, `aria-pressed`).

### Manual end-to-end testing (MongoDB Atlas)

With the app running against an Atlas cluster, each workflow was checked in the browser and the
result was confirmed through the API and database:

| Workflow | Result |
|----------|--------|
| Submit an empty form / invalid URL | Field errors shown; no request sent |
| Add an application | Appears at the top; counters update; document stored with `createdAt`/`updatedAt` |
| Change status from the card | Badge and counters update; change persisted |
| Edit (date + notes) | Form pre-filled; saved values survive a page reload; date shows the correct day |
| Search "REMOTE" | Case-insensitive match on location; 6 keystrokes → 1 request (debounce) |
| Click a status counter | List filtered; status dropdown stays in sync |
| Sort "Company A–Z" | Alphabetical order |
| Delete → Cancel / OK | Cancel keeps it; OK removes it from the UI and the database |
| API server stopped | Friendly error with "Try again"; recovers once the API is back |

To check the tests aren't vacuous, two bugs were introduced on purpose (removing `trim` from the schema and
replacing the `Object.hasOwn` check). 3 API tests failed as expected, then passed again once the code was restored.

### Bugs found and fixed during development

| Issue | Cause | Fix |
|-------|-------|-----|
| API tests failed with `spawn ... mongod.exe ENOENT` on Windows even though the binary had downloaded | The binary's path inside `node_modules/.cache` was 279 characters, over the Windows 260-character limit | Keep the project in a short path, or set `MONGOMS_DOWNLOAD_DIR` to a short folder |
| Windows **Smart App Control** blocked the downloaded MongoDB test binary | The binary isn't trusted by Smart App Control | Added `TEST_MONGODB_URI` so tests can run against an Atlas `_test` database instead, with a safety check on the database name |
| Possible flaky ordering for "newest first" | Two documents created in the same millisecond have equal `createdAt`, so their order was undefined | Added `_id` as a tie-breaker in every sort |
| `?sort=constructor` would have passed a `SORT_OPTIONS[sort]` check | Plain objects inherit properties such as `constructor` | Check with `Object.hasOwn` instead; covered by a test |

## Screenshots

**Overview**: status counters, add form, application list with search, filter and sort

![Overview](docs/screenshots/overview.png)

**Validation**: required fields and an invalid URL are caught before anything is sent

![Validation errors](docs/screenshots/validation.png)

**Editing**: the form is pre-filled and the card being edited is highlighted

![Edit mode](docs/screenshots/edit.png)

## Known limitations

- **No user accounts.** It's a single-user tool: everyone using the same database sees the same applications. Adding authentication (JWT + bcrypt) and an `owner` field on each application is the natural next step.
- **No pagination.** The list returns every match, which is fine for hundreds of applications but not for very large datasets.
- **Search uses a regex scan.** Fine at this scale; a MongoDB text index or Atlas Search would be better for large data.
- **Status and sort lists are defined on both sides** (`server/src/models/Application.js` and `client/src/constants.js`) and must be kept in sync.
- **The list reloads after every change** instead of updating optimistically. It's simpler and always consistent with the database, at the cost of one extra request.
- **Development setup only:** in production the built client would be served by Express or a static host, with CORS configured if they run on different origins.
- `npm run dev:memory` and the default test setup download a MongoDB binary, which some Windows security settings (Smart App Control) block. Use Atlas or a local MongoDB in that case.

## AI development experience

This project was developed with AI assistance. I used **Code0** (VS Code extension) for the tasks below,
and I also used Claude Code (Anthropic) to help build the initial version, and reviewed and tested its output myself. For each task, I describe what the
AI suggested, what I checked myself, and the outcome.

| # | Task | How Code0 helped | What I verified independently | Outcome |
|---|------|------------------|-------------------------------|---------|
| 1 | Tracing what happens when a status counter is clicked, from React down to the MongoDB query | Code0 walked through StatsBar → `useApplications` → `api/applications.js` → the Express route → the controller, with file and line references. | Its first answer had two errors. It named the `/stats` aggregation as the filtering query, but that one is never filtered; the filter is `Application.find(filter)` in `listApplications`. It also said the request was `?status=Interview&search=&sort=newest`, but `api/applications.js:47-49` only adds parameters that have a value. I pointed it at the code and it corrected both; I then opened each file and line it cited and confirmed they match the code. | A correct end-to-end explanation I can give without the tool. Lesson: its first answer sounded confident and was wrong in two places, so file/line claims need checking. |
| 2 | Writing tests for the StatsBar component | Code0's Test Writer created `StatsBar.test.jsx` with 5 passing tests: counts, the "–" placeholder while loading, and click behaviour. | Passing tests don't prove much, so the tests were checked by breaking `StatsBar.jsx` on purpose and re-running them. Adding 100 to every count still passed, because the checks matched substrings (102 matched "2"). After my feedback Code0 made the checks exact and added a test for "All", but its new test data gave Offer and Rejected the same count (101), so showing Offer's number under Rejected still passed. I fixed the test data by hand with distinct counts (2, 5, 3, 1, 4), then made the Rejected counter show Offer's count myself and saw the test fail, pointing at the Rejected button. | All six deliberate bugs now fail a test, and I ran the full client suite myself: 26/26 pass. Committed in `4bac99a`. |
| 3 | Security review of dependencies and input handling | Code0 sorted the 18 npm audit warnings and checked four input risks (NoSQL injection, regex injection/ReDoS, mass assignment, body size), citing file and line for each. | Its package list and line numbers were correct, but it called `npm audit fix --force` "safe", although npm itself calls it a breaking change (it swaps the Jest version). I did not run it: `npm audit --omit=dev` shows 0 production vulnerabilities. It also claimed Mongoose prevents NoSQL injection by itself, which is false (Mongoose's `sanitizeFilter` option is off by default), and missed the real protections: `readQueryString` (`applicationController.js:22`) and the 413 mapping in `errorHandler.js:43-44`. I confirmed both against the running API: sending `status` twice returns 400 "must be a single value", and an 11 KB body returns 413 "Request body is too large". | No changes needed: the code was already protected, and I avoided a risky "fix". |
| 4 | Adding a follow-up date feature end to end (model, validation, form, card, tests) | Code0 added `followUpDate` to the schema and the allowed-fields list, with a validator rejecting dates before `appliedDate`. It also added the date input to the form, the line on the card, the matching client-side rule and 4 validation tests. | Its edits to existing files kept failing ("old_string was not found"), so it rewrote whole files instead, which broke code it wasn't asked to touch. It cut `server/tests/applications.test.js` from 342 lines to a 19-line fragment, so the API suite didn't run at all. It deleted `URL_PATTERN` from `validateApplication.js` (a ReferenceError) and changed a correct test so it expected an error for a valid `https://` URL. It also left two tests that compare whole objects un-updated, and its validator threw an error instead of returning `false`. Result before review: 3 frontend tests failed and 0 API tests ran. These were found by reading the full `git diff` and running both suites. The test file was restored from git, the deleted line and the changed test were put back, the validator now returns a boolean, and 3 API tests were added: storing a date, rejecting one before the applied date, and rejecting an edit that moves the applied date past the follow-up date. I then broke the rule myself (`<` → `>` in the validator): exactly those 3 tests failed and the other 28 passed. After undoing it, 31/31 passed. | Feature working, with both suites passing (30 frontend, 31 API). Lesson: with AI edits to existing files, review the whole diff, not just the new code, because Code0 silently deleted code it never mentioned. |

**Reflection:** Code0 was genuinely useful for getting around the codebase quickly: it traced a request from a React click to the MongoDB query, drafted a test file in seconds, and cited file and line numbers that were mostly correct. But in every task its first answer contained a confident mistake: it pointed to the wrong query, wrote tests that still passed when I broke the code on purpose, called `npm audit fix --force` "safe" when npm itself warns it is a breaking change, and, while adding a feature, deleted code and truncated a test file without saying so. The main thing I learned is that passing tests and confident explanations are not proof. I now check AI output against the code itself and against deliberately broken versions of it. Next time I would give Code0 narrower prompts with the context included (for example, pasting the audit output instead of letting it run commands), which also matters because the free tier ran out of its 50 daily requests in the middle of a task.

## License

MIT
