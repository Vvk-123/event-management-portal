# Event Management Portal

Backend and admin dashboard for managing events with scheduled publishing,
timezone support and nested categories.

## Requirements

- Node.js 22.22 or newer
- npm
- PostgreSQL 14 or newer

## Run locally

1. Install the packages: `npm install`
2. Copy `.env.example` to `.env`
3. In `.env`, set your PostgreSQL user, password and port in both database URLs,
   and set `JWT_SECRET` to a random value
4. Create the databases: `npm run db:create`
5. Create the tables: `npm run db:migrate`
6. Add the demo users and categories: `npm run db:seed`
7. Build the dashboard: `npm run build`
8. Start the server: `npm run dev`
9. Open http://localhost:4000 and log in with a demo user

## Commands

| Command | Purpose |
|---|---|
| `npm start` | Start the server |
| `npm run dev` | Start and restart on file changes |
| `npm run build` | Build the React dashboard into `dist` |
| `npm run dev:client` | Work on the dashboard at http://localhost:5173 with live reload |
| `npm run lint` | Check code quality |
| `npm test` | Run the automated tests on the test database |
| `npm run db:create` | Create the databases if they are missing |
| `npm run db:migrate` | Create or update the tables |
| `npm run db:seed` | Add the demo users and categories |
| `npm run db:rollback` | Undo the last migration |

## Database

| Table | Purpose |
|---|---|
| `users` | Login details, role, timezone and the current session |
| `categories` | Nested categories, linked to their parent by `parent_id` |
| `events` | Event details, publish time in UTC and soft delete time |
| `event_photos` | Details of the photos uploaded for each event |

## Login and single login

| API | Purpose |
|---|---|
| `POST /api/auth/login` | Log in with `username` and `password`, returns a token |
| `POST /api/auth/logout` | End the current login |
| `GET /api/auth/me` | Details of the logged-in user |

Send the token as `Authorization: Bearer <token>`. The demo usernames are `admin`
and `london.user`, with the passwords set in `.env`.

A user can be logged in from one browser at a time. Each login saves a new session
ID on the user and puts the same ID in the token. When the user logs in from a
second browser, the first one gets a live `session:ended` message over Socket.io,
and its token is rejected with the code `SESSION_REPLACED`.

## Categories

| API | Access | Purpose |
|---|---|---|
| `GET /api/categories` | Any logged-in user | All categories as a nested tree |
| `POST /api/categories` | Admin | Add a category: `{ "name": "DJ Night", "parentId": 2 }` |

Leave out `parentId` for a top-level category. Categories can be nested to any
depth. Names must be unique within the same parent, ignoring upper and lower case.

## Creating events

`POST /api/events` needs a login and `multipart/form-data` with these fields:

| Field | Rules |
|---|---|
| `title` | 3 to 150 characters |
| `description` | 10 to 5000 characters |
| `categoryId` | ID of an existing category |
| `publishAt` | Local date and time in the chosen timezone, for example `2027-01-02T18:00` |
| `timeZone` | IANA timezone name, for example `Asia/Kolkata` |
| `photos` | 1 to 10 JPEG, PNG or WebP files, up to 5 MB each |

Photos are saved in the `uploads` folder under random names, and their details are
saved in `event_photos`. If any check fails, the uploaded files are removed.

## Timezones

The publish time is entered as local time in a chosen timezone, saved in PostgreSQL
as UTC, and converted to the reader's timezone when it is shown. For example,
6:00 PM in `Asia/Kolkata` is saved as 12:30 UTC and shown as 12:30 PM in London in
winter and 1:30 PM in summer.

When clocks move forward, one local hour does not exist, so a time in it is rejected.
When clocks move back, one hour happens twice, so the earlier time is used.

## Public event list

`GET /api/events/public?timeZone=Europe/London&page=1&limit=10` needs no login. It
returns events whose publish time has passed, newest first, with their photos and the
publish time in the requested timezone. The timezone is UTC if it is left out, and
`limit` can be up to 50.

There is no "published" column and no scheduled job. Each request compares the
publish time with the current time, so an event appears by itself when it is due.

## Deleting events

| API | Access | Purpose |
|---|---|---|
| `DELETE /api/events/:id` | Creator or admin | Temporary delete: hides the event and keeps its data |
| `POST /api/events/:id/restore` | Admin | Bring back a temporarily deleted event |
| `DELETE /api/events/:id/permanent` | Admin | Remove the event, its photo records and its photo files |

## Admin event list

`GET /api/events?status=waiting&timeZone=Asia/Kolkata&page=1&limit=10` is for admins.
`status` can be `all`, `published`, `waiting` or `deleted`. Each event includes its
creator, photo details and status, and the response has the number of events in every
status. The status is worked out from the publish time and is never stored.

## Dashboard

The React code is in `client`, and Express serves the built pages from `dist`.

| Page | Access | Purpose |
|---|---|---|
| `/` | Everyone | Published events in the chosen timezone |
| `/login` | Everyone | Login, and the reason if the user was logged out |
| `/admin/events` | Admin | Filter, view, add, delete and restore events |
| `/admin/categories` | Admin | View the category tree and add categories at any level |

To see single login, log in as the same user in two browsers. The first one returns to
the login page at once, with the reason.

## Errors

Every error has the same shape. `code` is there when the client may need to react to
a special case, and `errors` lists one message for each invalid field.

```json
{
  "success": false,
  "message": "Validation failed",
  "errors": [{ "field": "title", "message": "Title is required" }]
}
```

| Status | Meaning |
|---|---|
| 400 | Invalid input |
| 401 | Not logged in, or the login was replaced, ended or expired |
| 403 | Logged in, but not allowed |
| 404 | Not found |
| 409 | Conflict, for example a repeated category name |
| 413, 415 | Request or photo too large, or not a supported format |
| 429 | Too many failed logins |
| 500 | Unexpected problem. Details are only in the server log |
| 503 | The database is not available |
