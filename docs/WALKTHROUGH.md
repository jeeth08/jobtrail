# JobTrail: Code Walkthrough

A guide to every part of the codebase: what it does, why it's written that way, and how to check it
yourself. Read it alongside the code.

---

## 1. The 60-second explanation

> JobTrail is a MERN app for tracking job applications. The **React** frontend has a form to add or edit
> applications and a list with search, filters and status counters. It talks to an **Express** REST API
> through a single fetch wrapper. The API is split into routes, middleware and controllers, and stores data in
> **MongoDB** through a **Mongoose** schema, which is the single source of truth for validation. Every error
> goes through one error-handling middleware, so the client always gets `{ message, errors }` with the right
> status code. I tested it with 28 API integration tests against a real MongoDB, which check the database as
> well as the response, plus 26 frontend tests for validation, the API client, the form and the status counters.

---

## 2. Backend (`server/src`)

### `server.js` and `app.js`: why two files?
- `app.js` **builds** the Express app (middleware + routes) but doesn't start it.
- `server.js` loads `.env`, **connects to MongoDB first**, then calls `app.listen`. If the DB is unreachable, it logs and exits instead of running a broken server.
- The split lets the tests `require('../src/app')` and send requests with Supertest without opening a port or connecting to the production database.
- `require.main === module` means "only auto-start when run directly". `devMemoryServer.js` imports `start()` and passes its own database URI.

### Middleware order in `app.js`
1. `express.json({ limit: '10kb' })` parses JSON bodies into `req.body` and rejects bodies over 10 KB (413).
2. `/api/health` is a simple liveness check that also reports DB connection state (`readyState === 1` means connected).
3. `/api/applications` → the router.
4. `notFound` handles anything that didn't match a route. It creates a 404 error.
5. `errorHandler` turns every error into JSON. It must be **last**, and it must have **4 parameters** `(err, req, res, next)`. That's how Express recognizes error middleware.

### `models/Application.js`: the schema
- **Single source of truth for validation:** `required`, `maxlength`, `enum`, a custom `validate` for the URL, and `trim`.
- `default` values (`status: 'Applied'`, empty strings) mean a document always has every field.
- `timestamps: true` adds `createdAt`/`updatedAt` automatically.
- `EDITABLE_FIELDS` lists what a client may set. It's used by the controller as a whitelist.
- An index on `{ status: 1, createdAt: -1 }` supports the common query "filter by status, newest first".
- The URL rule only allows `http(s)://`. This also prevents a stored `javascript:` link from running when rendered as `<a href>`.

### `routes/applicationRoutes.js`
- `router.param('id', validateObjectId)` runs for every route with `:id`, rejecting malformed ids with 400 **before** hitting the database.
- `/stats` is declared **before** `/:id`; otherwise Express would treat `"stats"` as an id. This is a classic ordering bug.
- `requireJsonBody` runs only on POST/PATCH.

### `controllers/applicationController.js`
- Handlers are `async` and just `throw`. **Express 5** forwards rejected promises to the error handler automatically, so no `try/catch` or `asyncHandler` wrapper is needed. Express 4 needed one.
- **list**: builds a MongoDB filter object step by step.
  - `readQueryString` rejects `?status=a&status=b` (Express parses repeated params into an array).
  - Search: `new RegExp(escapeRegex(search), 'i')` across company/role/location with `$or`. Escaping means `C++` searches for the text "C++" instead of being an invalid or expensive regex.
  - Sort: `Object.hasOwn(SORT_OPTIONS, sort)`, not `SORT_OPTIONS[sort]`. With the plain lookup, `?sort=constructor` would find the inherited `Object.prototype.constructor`.
  - `_id` tie-breaker: documents created in the same millisecond have equal `createdAt`. ObjectIds increase over time, so they give a stable order.
- **stats**: an aggregation `$group` by status with `$sum: 1`, then the counts are merged into an object pre-filled with zeros, so the client always gets all five statuses.
- **create**: `pick(req.body, EDITABLE_FIELDS)` then `Application.create()`. Validation errors are thrown by Mongoose and handled centrally.
- **update** (PATCH): load → `doc.set(updates)` → `doc.save()`. This runs **full** document validation, the same as create. (`findByIdAndUpdate` only validates with `runValidators: true`, and even then with caveats.)
- **delete**: `findByIdAndDelete`; `null` means 404. A successful delete returns **204 No Content** (no body).

### `middleware/errorHandler.js`
| Error | Response |
|-------|----------|
| `AppError` (thrown on purpose) | its `statusCode` + message |
| `mongoose.Error.ValidationError` | 400 + `errors: { field: message }` (cast failures become "Invalid value for X") |
| `mongoose.Error.CastError` | 400 |
| `entity.parse.failed` (bad JSON) | 400 |
| `entity.too.large` | 413 |
| anything else | logged with `console.error`; client gets a generic 500 (no stack traces leaked) |

### `utils/`
- `AppError`: an `Error` subclass with a `statusCode`.
- `pick`: whitelist copy. It prevents **mass assignment** (a client setting `_id`, `createdAt`, or fields that don't exist).
- `escapeRegex`: escapes `. * + ? ^ $ { } ( ) | [ ] \`.

---

## 3. Frontend (`client/src`)

### Data flow
```
App (filter state, editing state)
 ├─ useApplications({ status, search, sort })  ← fetches list + stats, exposes create/update/remove
 ├─ StatsBar      → onSelectStatus  → setStatusFilter
 ├─ ApplicationForm (key = editing id) → onSubmit → create/update
 ├─ FilterBar     → setSearchInput / setStatusFilter / setSort
 └─ ApplicationList → ApplicationCard → onStatusChange / onEdit / onDelete
```
State lives in `App` and flows **down** as props. Events flow **up** as callbacks.

### `api/applications.js`
- The only file that calls `fetch`. Components never build URLs.
- `fetch` only rejects on network failure, so we check `response.ok` ourselves and throw an `ApiError` carrying the server's `message` and field `errors`.
- 204 → returns `null` (there's no body to parse).
- `response.json().catch(() => null)`: if the body isn't JSON (e.g. a proxy error page), we still show a useful message instead of crashing.
- `URLSearchParams` encodes query values (`C++ dev` → `C%2B%2B+dev`).

### `hooks/useApplications.js`
- `useEffect` re-fetches whenever `status`, `search`, `sort` or `reloadKey` changes.
- **Race-condition guard:** each effect run has a local `ignore` flag. The cleanup function sets it to `true` when the filters change, so a slow, outdated response can't overwrite a newer one.
- `Promise.all` fetches the list and stats in parallel.
- After create/update/remove, `reload()` increments `reloadKey`, which re-runs the effect. The UI always reflects the database.
- Mutations **re-throw** errors so the caller decides how to show them (the form shows field errors; the list shows an alert).

### `hooks/useDebouncedValue.js`
Returns the value only after it stops changing for 300 ms. Each keystroke clears the previous `setTimeout`.
Result: typing "northwind" sends one request instead of nine.

### `components/ApplicationForm.jsx`
- **Controlled inputs:** every input's `value` comes from state; `onChange` updates state.
- One `handleChange` for all fields, using `event.target.name`.
- `noValidate` turns off the browser's built-in popups so our own messages show consistently.
- Submit flow: `preventDefault` → client validation → `await onSubmit(payload)` → on error, show `err.errors` per field and `err.message` at the top.
- `key={editing?._id ?? 'new'}` in `App` makes React **remount** the form when switching between add and edit (or between two edits), so the state starts fresh from the new `application` prop. This avoids syncing props into state with an effect.
- Accessibility: `<label htmlFor>`, `aria-invalid`, `aria-describedby` → the error text, and `role="alert"` for the summary.

### `utils/formValues.js`
- `toFormValues`: API document → strings for inputs (`null` → `''`; ISO date → `YYYY-MM-DD` for `<input type="date">`).
- `toPayload`: trim text; empty date → `null`.
- `formatDate`: dates are stored as midnight **UTC**, so they're formatted with `timeZone: 'UTC'`. Formatting in local time would show the previous day for users west of UTC.

### `utils/validateApplication.js`
Mirrors the schema rules for instant feedback. The server still validates everything, because anyone can bypass the
UI with curl or Postman. **Client validation is for UX; server validation is for correctness.**

### Vite proxy (`vite.config.js`)
The browser only talks to `localhost:5173`. Vite forwards `/api/*` to `localhost:5050`. Same origin → no CORS needed in development.

---

## 4. Verify it yourself

### Run the tests
```powershell
npm test --prefix server
npm test --prefix client
```
To prove a test really checks something, break the code on purpose and run the tests again. For example:
- remove `trim: true` from `company` in the model → the "trims whitespace" test fails
- change `Object.hasOwn(SORT_OPTIONS, sort)` to `SORT_OPTIONS[sort]` → the invalid-sort test fails
- delete `if (!isEditing) setValues(EMPTY_FORM)` in the form → the "clears the form" test fails

Undo each change afterwards.

### Call the API by hand (PowerShell, with the server running)
```powershell
curl.exe http://localhost:5050/api/health
curl.exe "http://localhost:5050/api/applications?status=Applied&sort=company"
curl.exe http://localhost:5050/api/applications/stats
curl.exe http://localhost:5050/api/applications/not-an-id
Invoke-RestMethod -Method Post -Uri http://localhost:5050/api/applications -ContentType 'application/json' -Body '{"company":"Test Co","role":"Intern"}'
Invoke-RestMethod -Method Post -Uri http://localhost:5050/api/applications -ContentType 'application/json' -Body '{"location":"x"}'
```
Expected: 200 / filtered list / counts / 400 "Invalid application id" / the new document (201) / an error showing
`Validation failed` with `company` and `role` messages (400; PowerShell displays non-2xx responses as errors).

### Check the database
In Atlas: **Browse Collections → jobtrail → applications**. Create, edit and delete in the UI and watch the documents change
(including `createdAt` / `updatedAt`).

### UI checklist
- [ ] Submit an empty form → "Company is required", "Role is required"
- [ ] Job URL `example.com` → URL error
- [ ] Add an application → it appears at the top; "All" and its status counter increase
- [ ] Change status from the card's dropdown → badge and counters update
- [ ] Edit → form fills in, card is highlighted; Save → changes persist after page refresh
- [ ] Delete → confirm dialog; Cancel keeps it, OK removes it
- [ ] Search "remote", click a status counter, change sort
- [ ] Stop the API server and refresh → error message with "Try again"

---

## 5. Questions you may be asked

**Why MongoDB for this?** Each application is a self-contained document with no joins needed. The schema can grow
(e.g. adding interview rounds as an embedded array) without migrations.

**Where is validation done, and why twice?** The Mongoose schema is authoritative, so every write path is validated. The
React side repeats the rules for instant feedback. The server never trusts the client.

**What happens if someone sends `_id` or `isAdmin` in the body?** `pick()` drops anything not in `EDITABLE_FIELDS`. There's a test for it.

**Why PATCH and not PUT?** The UI often changes a single field (status). PATCH means "partial update"; PUT means "replace the whole resource".

**Why `findById` + `save()` instead of `findByIdAndUpdate`?** `save()` runs the full schema validation exactly like create.
Update queries skip validators unless `runValidators: true` is set, and even then `required` checks behave differently.

**How do errors in async handlers reach the error middleware?** Express 5 catches rejected promises from route handlers and calls `next(err)`.

**What's the difference between 400, 404 and 500 here?** 400: the client sent something invalid. 404: the thing doesn't exist. 500: our bug or infrastructure. It's logged, and details are hidden from the client.

**Why the `ignore` flag in `useApplications`?** It prevents a race condition: an older, slower request finishing after a newer one and showing stale results.

**Why `key` on the form?** Changing `key` remounts the component, giving it fresh state from the new props.

**Why debounce search?** It avoids sending a request per keystroke.

**How would you add user accounts?** A `User` model with a bcrypt-hashed password, `/api/auth/register` and `/login` returning
a JWT, an `auth` middleware that verifies the token and sets `req.user`, an `owner` field on `Application`, and every query
filtered by `owner: req.user.id`.

**How would you deploy it?** Atlas for the DB. The API on Render/Railway with `MONGODB_URI` set as an environment variable.
`npm run build` for the client and serve `client/dist` from Express (same origin) or from Netlify/Vercel with CORS enabled for that origin.

---

## 6. Ideas for genuine Code0 tasks

The assignment asks for 3–5 real development activities with Code0. These are useful changes that haven't been made yet,
so using Code0 on them is genuine work:

1. **Understand the code:** ask Code0 to explain `errorHandler.js` or the `ignore` flag in `useApplications.js`, then compare with this document.
2. **New feature end to end:** add a `followUpDate` field (schema → validation → form input → shown on the card, highlighted when overdue), with tests.
3. **More tests:** ask Code0 to write tests for `StatsBar` (clicking a counter calls `onSelectStatus`) or `useDebouncedValue` (using fake timers).
4. **API improvement:** add pagination (`?page=&limit=`) to `GET /api/applications`, with tests for the boundaries.
5. **Refactor or review:** ask Code0 to review `App.jsx` for improvements, and decide which suggestions to accept and why.

For each one, record what you asked, what Code0 produced, what you **checked or changed yourself** (ran the tests, read the
diff, fixed a mistake), and the result. Then fill in the table in the README.
