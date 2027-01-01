# Event Management Portal

Backend and admin dashboard for managing events with scheduled publishing,
timezone support and nested categories.

## Requirements

- Node.js 22.13 or newer
- npm
- PostgreSQL 14 or newer

## Run locally

1. Install the packages: `npm install`
2. Copy `.env.example` to `.env`
3. In `.env`, set your PostgreSQL user, password and port in both database URLs
4. Create the databases: `npm run db:create`
5. Create the tables: `npm run db:migrate`
6. Start the server: `npm run dev`
7. Open http://localhost:4000/api/health

## Commands

| Command | Purpose |
|---|---|
| `npm start` | Start the server |
| `npm run dev` | Start and restart on file changes |
| `npm run lint` | Check code quality |
| `npm test` | Run the automated tests on the test database |
| `npm run db:create` | Create the databases if they are missing |
| `npm run db:migrate` | Create or update the tables |
| `npm run db:rollback` | Undo the last migration |

## Database

| Table | Purpose |
|---|---|
| `users` | Login details, role, timezone and the current session |
| `categories` | Nested categories, linked to their parent by `parent_id` |
| `events` | Event details, publish time in UTC and soft delete time |
| `event_photos` | Details of the photos uploaded for each event |
