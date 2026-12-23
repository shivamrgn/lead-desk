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



## Incident 1: Late-night leads missing from daily digest

### Root cause
The digest window constructed its start timestamp without an explicit timezone. JavaScript interpreted it using the runtime's local timezone. This produced an incorrect start boundary when the application ran in a UTC environment instead of IST.

### Fix
Constructed both digest boundaries with an explicit IST offset (+05:30), making the date range independent of the server's local timezone.

### Regression test
Added `test/digest.test.js` to verify the digest date and exact UTC boundaries when running under a UTC timezone.

### Verification
Tested under both UTC and Asia/Kolkata runtime timezones.






