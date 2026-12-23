
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { digestWindow } from '../server/lib/digest.js';

test('digest window uses IST boundaries regardless of runtime timezone', () => {
  const now = new Date('2026-12-23T03:30:00.000Z');
  const { ymd, start, end } = digestWindow(now);

  assert.equal(ymd, '2026-12-22');
  assert.equal(start.toISOString(), '2026-12-21T18:30:00.000Z');
  assert.equal(end.toISOString(), '2026-12-22T18:29:59.999Z');

  // A lead created at 11:45 PM IST must be included.
  const lateNightLead = new Date('2026-12-22T23:45:00+05:30');

  assert.ok(lateNightLead >= start);
  assert.ok(lateNightLead <= end);
});
