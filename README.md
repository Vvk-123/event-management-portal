# Event Management Portal

[![CI](https://github.com/Vvk-123/event-management-portal/actions/workflows/ci.yml/badge.svg)](https://github.com/Vvk-123/event-management-portal/actions/workflows/ci.yml)

A portal for scheduling events with photos. An event becomes public by itself at its
publish time, and every reader sees that time in their own timezone. Each user can be
logged in from one browser at a time.

**Stack:** Node.js, Express, PostgreSQL, Sequelize, Socket.io, React, Jest and ESLint.

- [Run it](#run-it)
- [What to try](#what-to-try)
- [How it works](#how-it-works)
- [API documentation](docs/API.md), with request and response examples
- [Postman collection](docs/postman_collection.json), to run every API

## Run it

You need Node.js 22.22 or newer and PostgreSQL 14 or newer.

1. Install the packages:

   ```
   npm ci
   ```

2. Copy `.env.example` to `.env` and set:
   - your PostgreSQL user, password and port in `DATABASE_URL` and `TEST_DATABASE_URL`
   - `JWT_SECRET`, a random value of 32 or more characters. To create one:

   ```
   node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
   ```

3. Create the databases, the tables and the demo data:

   ```
   npm run db:create
   npm run db:migrate
   npm run db:seed
   ```

4. Build the dashboard and start the server:

   ```
   npm run build
   npm start
   ```

5. Open http://localhost:4000 and log in. The passwords are in your `.env`.

   | Username | Password setting | Role |
   |---|---|---|
   | `admin` | `SEED_ADMIN_PASSWORD` | Admin |
   | `london.user` | `SEED_USER_PASSWORD` | User |

If something does not start:

| Message | Solution |
|---|---|
| `password authentication failed` | Check the password in `.env`. Symbols must be URL-encoded, for example `@` becomes `%40` |
| `DATABASE_URL: is required` | Copy `.env.example` to `.env` and fill it in |
| `relation "users" does not exist` | Run `npm run db:migrate` |
| `EADDRINUSE` | Another program uses port 4000. Change `PORT` in `.env` |
| The address shows `Route not found: GET /` | Run `npm run build` |

## What to try

1. **Single login.** Log in as `admin` in one browser, then in another one. The first
   browser returns to the login page at once and says why. It works in both directions.
2. **Publishing by time.** The demo event "Weekend DJ night" is scheduled 5 minutes
   after the seed runs. It is **Waiting** for the admin and missing from the public
   page. Refresh that page after the 5 minutes and the event is there.
3. **Timezones.** Change "Show times in" to another timezone. All times change.
4. **Delete and restore.** Delete an event temporarily and restore it from the
   **Deleted** tab, or delete it permanently, which also removes its photo files.
5. **Nested categories.** On the **Categories** page, add a subcategory inside any
   other category, at any depth.

## Commands

| Command | Purpose |
|---|---|
| `npm start` | Start the server |
| `npm run dev` | Start the server and restart it on changes |
| `npm run build` | Build the React dashboard into `dist` |
| `npm run dev:client` | Work on the dashboard at http://localhost:5173 with live reload |
| `npm test` | Run all tests on the test database, whose data is erased |
| `npm run lint` | Check code quality |
| `npm run db:create` | Create the databases if they are missing |
| `npm run db:migrate` | Create or update the tables |
| `npm run db:rollback` | Undo the last migration |
| `npm run db:seed` | Add the demo users, categories and events |

## Continuous integration

[GitHub Actions](.github/workflows/ci.yml) runs on every push and pull request to
`main`, on Node.js 22 and 24. It installs the packages with `npm ci`, runs ESLint and
all Jest tests against PostgreSQL, builds the dashboard, then starts the app and checks
that it answers. It does not deploy anything.

These repository secrets are used if they are set under **Settings > Secrets and
variables > Actions**. Without them, each run creates its own random values.

| Secret | Purpose |
|---|---|
| `JWT_SECRET` | Signs the login tokens |
| `SEED_ADMIN_PASSWORD` | Password of the demo admin |
| `SEED_USER_PASSWORD` | Password of the demo user |

## Project structure

```
client/src/       React dashboard
  components/     Forms, dialogs and shared parts
  context/        Login state and the live logout message
  lib/            API calls and helpers
  pages/          One file per page
docs/             API documentation and Postman collection
scripts/          Database commands, seed data and sample photos
src/              Backend
  config/         Settings, database connection, uploads
  controllers/    Read the request and send the answer
  middleware/     Login check, roles, validation, uploads, errors
  migrations/     Database tables and indexes
  models/         Sequelize models and their relationships
  realtime/       Socket.io messages
  routes/         API addresses
  services/       Business rules and database work
  utils/          Small shared helpers
  validators/     Zod schemas
tests/            Jest tests
```

## How it works

### Database

```
users 1 ──── * events * ──── 1 categories ──┐ parent_id
                 1                 └────────┘
                 │
                 * event_photos
```

| Table | Purpose |
|---|---|
| `users` | Login details, role, timezone and the ID of the current session |
| `categories` | Nested categories. `parent_id` points to the same table |
| `events` | Details, publish time in UTC, chosen timezone and temporary delete time |
| `event_photos` | File name, original name, type and size of each photo |

### Single login

Each login saves a new session ID on the user and puts the same ID in the JWT. Every
request compares the two, so an older token stops working as soon as someone logs in
again. The server also sends a Socket.io message to the older session, so that browser
shows the reason without a refresh. The user's row is locked while the ID is replaced,
so if several logins arrive together, exactly one stays valid.

### Publishing

There is no "published" column and no scheduled job. Each request compares the publish
time with the current time. The status shown to the admin is worked out the same way.

### Timezones

The publish time is entered as local time in a chosen IANA timezone, saved as UTC and
converted to the reader's timezone when it is shown. When clocks move forward, one
local hour does not exist, so a time in it is rejected. When clocks move back, one hour
happens twice, so the earlier time is used.

### Nested categories

All categories are read with one query and nested in memory, so the number of queries
does not grow with the depth. Names must be unique within the same parent.

### Photos

Only JPEG, PNG and WebP files are accepted, up to 10 photos of 5 MB each. The first
bytes of each file are checked too, because its name and type can be faked. Files get
random names, and they are removed again if the event cannot be saved.

### Security

- Passwords are hashed with bcrypt, and answers never include them.
- Failed logins are limited to 10 per IP address in 15 minutes.
- Roles are checked by the API on every request, not only hidden in the dashboard.
- Helmet sets the security headers, and unexpected errors are only written to the log.
- The dashboard keeps its token in `localStorage`. That avoids CSRF, but a script
  injected into the page could read it. The content security policy allows only the
  portal's own scripts, to lower that risk.
