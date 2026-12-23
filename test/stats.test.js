import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startTestServer } from './helpers.js';

test('dashboard counts leads for the current IST day from the database', async () => {
  const t = await startTestServer({
    clock: () => new Date('2026-12-23T03:30:00.000Z'),
  });

  const insert = t.db.prepare(`
    INSERT INTO leads (name, email, message, created_at)
    VALUES (?, ?, ?, ?)
  `);

  insert.run('Start', 'start@test.example', 'Test', '2026-12-22T18:30:00.000Z');
  insert.run('Inside', 'inside@test.example', 'Test', '2026-12-23T10:00:00.000Z');
  insert.run('Before', 'before@test.example', 'Test', '2026-12-22T18:29:59.999Z');
  insert.run('Next day', 'next@test.example', 'Test', '2026-12-23T18:30:00.000Z');

  const res = await t.request('/api/stats');

  assert.equal(res.status, 200);
  assert.equal(res.body.leadsToday, 2);

  await t.close();
});
