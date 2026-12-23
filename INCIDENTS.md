# Incident Investigation Report

## Incident 1: Late-night leads missing from daily digest

### 1. Symptoms
Leads created late in the previous day (IST) were missing from the following morning's digest.

### 2. Root Cause
The digest window calculated its start boundary using a timezone-less JavaScript date string:

`new Date(`${ymd}T00:00:00`)`

JavaScript interpreted this using the runtime's local timezone. Production cannot safely rely on that timezone being IST. Under UTC, the start boundary was 00:00 UTC instead of 00:00 IST, excluding leads created during the first 5.5 hours of the previous IST day.

### 3. Fix
Made both digest boundaries explicitly use the IST offset (`+05:30`), removing dependence on the runtime's local timezone.

### 4. Regression Test
Added `test/digest.test.js` to verify:
- The digest date is calculated correctly.
- Start and end boundaries match the expected UTC timestamps for the IST day.
- A lead created at 11:45 PM IST is included in the digest window.

### 5. Verification
The regression test passes under both `TZ=UTC` and `TZ=Asia/Kolkata`.
The complete test suite passes.








## Incident 2: Dashboard counter resets to zero

### 1. Symptoms
The dashboard's daily lead counter sometimes displayed zero or inconsistent values in production.

### 2. Root Cause
The counter was maintained in process-local variables (`leadsToday` and `counterDay`). Production uses multiple AWS Lambda instances, so each instance maintained an independent counter. New or restarted instances initialized the counter to zero.

### 3. Fix
Removed the in-memory counter. The `/api/stats` endpoint now calculates the count directly from the shared leads database using an SQL COUNT query.

The query uses explicit IST calendar-day boundaries converted to UTC and an exclusive upper boundary.

### 4. Regression Test
Added `test/stats.test.js` to verify:
- Leads within the current IST day are counted.
- Leads immediately before the day and at the next day's start are excluded.
- The result is independent of the runtime timezone.

### 5. Verification
The regression test passes under `TZ=UTC` and `TZ=Asia/Kolkata`.

The complete test suite passes: 6 tests, 0 failures.








## Incident 3: Leads list is slow with hundreds of records

### 1. Symptoms
The leads list became slow as the number of leads increased, particularly in production where database queries have network latency.

### 2. Root Cause
The `/api/leads` endpoint used an N+1 query pattern. After fetching the leads, it executed separate database queries for each lead to retrieve the owner's name and count its notes.

For N leads, this resulted in up to 1 + 2N database queries. With 400 leads, that could mean up to 801 queries.

### 3. Fix
Replaced the per-lead queries with a single SQL query using LEFT JOINs and an aggregated notes subquery.

The query retrieves lead details, owner names, and note counts together. COALESCE ensures leads without notes return a count of zero.

### 4. Regression Test
Added a test in `test/leads.test.js` to verify:
- Owner names are returned correctly.
- Leads without an owner return null.
- Note counts are correct.
- Leads without notes return a count of zero.

### 5. Verification
The complete test suite passes: 7 tests, 0 failures.

`git diff --check` reports no whitespace errors.









## Incident 4: Managers can see leads from other teams

### 1. Symptoms
Sales managers could see leads belonging to the Accounts team, exposing data outside their team.

### 2. Root Cause
The `leadScope()` function treated both admins and managers as unrestricted users by returning `1 = 1`. This bypassed team-level filtering for managers.

### 3. Fix
Updated `server/lib/access.js`:
- Admins retain access to all leads.
- Managers can only access leads belonging to their own team.
- Members retain the existing rule: only their team's leads assigned to them or unassigned.

### 4. Regression Test
Added `test/access.test.js` to verify:
- Sales manager sees only Sales leads.
- Accounts manager sees only Accounts leads.
- Admin can still see leads from both teams.

### 5. Verification
Ran `node --test test/*.test.js`.

Result: 8 tests passed, 0 failed.












## Incident 5: Existing notes have empty content after migration

### 1. Symptoms
Existing notes appeared empty after the latest database migration.

### 2. Root Cause
Migration `003_notes_content.sql` added a new nullable `content` column, then attempted to copy existing notes using:

`UPDATE notes SET content = body WHERE content IS NOT NULL;`

Existing rows had `content = NULL`, so the condition matched no rows.

### 3. Fix
Added `004_backfill_note_content.sql`:

`UPDATE notes SET content = body WHERE content IS NULL;`

This safely restores historical notes without overwriting content that is already populated. Migration 003 was left unchanged.

### 4. Regression Test
Added `test/migrations.test.js`, which simulates the production upgrade sequence and verifies that an existing note's content is restored by migration 004.

### 5. Verification
Ran `node --test test/migrations.test.js` successfully Full test-suite verification is recorded after running all tests.
Ran `node --test test/*.test.js`: 9 tests passed, 0 failed.

## Incident 6: Duplicate leads and thank-you emails

### 1. Symptoms
Some users received duplicate thank-you emails, and duplicate lead records were created when they submitted the enquiry form more than once.

### 2. Root Cause
The enquiry endpoint did not enforce idempotency. Concurrent requests carrying the same submission ID could each insert a lead and send an email. Application-level checks alone would not safely prevent this across concurrent Lambda instances.

### 3. Fix
- Added migration `005_unique_submission_id.sql`.
- Existing duplicate submission IDs are handled by preserving the oldest lead and clearing duplicate keys without deleting historical leads.
- Added a partial unique index on `submission_id` for non-null values.
- Updated the enquiry endpoint to use SQLite's atomic `INSERT ... ON CONFLICT ... DO NOTHING RETURNING id`.
- Only the request that successfully creates a new lead sends the thank-you email. Duplicate requests receive the existing lead ID.

### 4. Regression Tests
- Added a concurrent duplicate-submission test verifying that two requests create one lead and one thank-you email.
- Extended `test/migrations.test.js` to verify historical duplicate cleanup and rejection of future duplicate IDs.

### 5. Verification
- Ran `node --test test/migrations.test.js` successfully.
- Ran `npm test`: 10 tests passed, 0 failed.