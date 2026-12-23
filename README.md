# Lead Desk

Lead Desk collects enquiries from contact forms embedded on client websites, manages leads for sales and accounts teams, and generates a daily summary of the previous day's leads.

## Requirements

- Node.js 22.13 or later (uses the built-in `node:sqlite` module).
- npm.

No accounts, API keys, or paid services are required.

## Setup

Install dependencies and seed the database:

```bash
npm install
npm run seed
```

This creates `data/lead-desk.db` with sample users and leads.

Run the API and web application in separate terminals:

**Terminal 1 — API**

```bash
npm run server
```

API: http://localhost:4000

**Terminal 2 — Web application**

```bash
npm run web
```

Web app: http://localhost:5173

## Running Tests

Run the complete test suite:

```bash
npm test
```

The test suite uses Node.js's built-in test runner (`node:test`).

## Using the App

There is no login screen. Select a user from the **Signed in as** menu at the top. The web app sends that user's ID in the `x-user-id` request header.

| User | Role | Team |
|---|---|---|
| Asha Rao | admin | sales |
| Ravi Menon | manager | sales |
| Meera Shah | manager | accounts |
| Kabir Singh | member | sales |
| Neha Iyer | member | accounts |

The **Enquiry form** page represents the form embedded on client websites.

Emails are not actually sent. They are written to the `outbox` table and can be inspected using an SQLite viewer or this command:

```bash
node -e "const {DatabaseSync}=require('node:sqlite');console.table(new DatabaseSync('data/lead-desk.db').prepare('SELECT * FROM outbox ORDER BY id DESC LIMIT 10').all())"
```

## Incident Fixes and Improvements

This assignment involved investigating and resolving six reported issues.

| Incident | Root cause and resolution |
|---|---|
| Missing leads in daily digest | Fixed timezone-dependent date calculations using explicit IST boundaries. |
| Dashboard counter resetting | Replaced process-local counter state with a database-backed count for the current IST day. |
| Slow leads list | Replaced repeated per-lead queries with SQL joins and aggregation to eliminate the N+1 query problem. |
| Incorrect team access | Enforced team-based lead visibility for managers and members, while retaining admin access. |
| Missing note content | Added a corrective migration to backfill existing note content without modifying an already-applied migration. |
| Duplicate leads and emails | Added submission idempotency using an atomic insert, a partial unique index, and duplicate-request handling. |

Detailed investigation, root causes, fixes, and regression tests are documented in [`INCIDENTS.md`](./INCIDENTS.md).

## Database Migrations

Add new numbered SQL files to `server/migrations/`.

The migration runner records applied files in `schema_migrations` and does not execute them again.

**Important:** Never edit a migration that has already been applied in production. Create a new numbered migration for subsequent database changes.

Migrations can be applied using:

```bash
npm run migrate
```

Migrations `001` to `003` were already applied in the original production environment. This solution adds corrective migrations `004` and `005`.

## Production Environment and Constraints

The original application runs under the following production conditions:

- API hosted on AWS Lambda in the Mumbai region (`ap-south-1`).
- Multiple concurrent Lambda instances handle requests independently.
- Idle Lambda instances can be frozen or shut down.
- Database is a hosted SQLite service, with approximately 10 ms per query round trip.
- A scheduler calls `POST /api/internal/digest` daily at 9:00 AM IST.
- The enquiry form is embedded on client websites, where users on slow mobile connections may submit more than once.
- Production migrations `001` to `003` were already applied before this assignment.

## Project Structure

```text
server/
  app.js                  API routes
  db.js                   Database connection and migration runner
  migrate.js              Applies pending migrations
  seed.js                 Sample data
  lib/
    access.js             Lead access and authorization
    digest.js             Daily lead summary
    ist-day.js            IST date boundaries
    mailer.js             Email outbox handling
  migrations/             Numbered SQL migrations

web/
  src/                    React application

test/
  access.test.js          Team access tests
  digest.test.js          Digest timezone tests
  leads.test.js           Lead API and duplicate submission tests
  migrations.test.js      Database migration tests
  stats.test.js           Dashboard statistics tests

INCIDENTS.md               Incident investigation and resolution report
TRANSCRIPT.md              AI conversation transcript reference
```

## Assignment Repository

GitHub: https://github.com/shivamrgn/lead-desk# Lead Desk

Lead Desk collects enquiries from the contact forms on client websites, lists them for the sales and accounts teams, and emails the sales head a summary of the previous day's leads every morning.

## Requirements

- Node.js 22.13 or later (the app uses the built-in `node:sqlite` module)
- npm

No accounts, API keys or paid services are needed.

## Setup

```bash
npm install
npm run seed      # creates data/lead-desk.db with sample users and leads
```

Run the API and the web app in two terminals:

```bash
npm run server    # API on http://localhost:4000
npm run web       # web app on http://localhost:5173
```

Run the tests:

```bash
npm test
```

## Using the app

There is no login screen. Pick a user from the "Signed in as" menu at the top; the web app sends that user's id in the `x-user-id` header.

| User | Role | Team |
|---|---|---|
| Asha Rao | admin | sales |
| Ravi Menon | manager | sales |
| Meera Shah | manager | accounts |
| Kabir Singh | member | sales |
| Neha Iyer | member | accounts |

The "Enquiry form" page is the same form that is embedded on client websites.

Emails are not really sent. They are written to the `outbox` table, so you can see them with any SQLite viewer or with:

```bash
node -e "const {DatabaseSync}=require('node:sqlite');console.table(new DatabaseSync('data/lead-desk.db').prepare('select * from outbox order by id desc limit 10').all())"
```

## Project layout

```
server/
  app.js              routes
  db.js               database connection and migration runner
  migrate.js          applies pending migrations (npm run migrate)
  seed.js             sample data
  lib/access.js       who can see which leads
  lib/digest.js       daily lead summary
  lib/mailer.js       email sending
  migrations/         SQL migrations, applied in name order
web/src/              React app
test/                 tests (node:test)
```

## Database changes

Add a new numbered file to `server/migrations/`. The runner records each applied file in `schema_migrations` and never runs it again, so a migration that has already run in production must not be edited.

## Production

- The API runs on AWS Lambda in the Mumbai region (ap-south-1), so the server clock is in IST.
- Lambda runs several copies of the API at the same time and routes each request to any of them. Copies that sit idle are frozen and later shut down.
- The database is a hosted SQLite service. Every query is a network round trip of about 10 ms.
- A scheduler calls `POST /api/internal/digest` every day at 9:00 AM IST.
- The enquiry form is embedded on several client websites. Mobile users on slow connections often tap Send more than once.
- Migrations `001` to `003` have all been applied in production.
