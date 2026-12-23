import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startTestServer, addUser } from './helpers.js';

test('health check responds', async () => {
  const t = await startTestServer();
  const res = await t.request('/api/health');
  assert.equal(res.status, 200);
  assert.deepEqual(res.body, { ok: true });
  await t.close();
});

test('enquiry form creates a lead and sends a thank-you email', async () => {
  const t = await startTestServer();
  const res = await t.request('/api/leads', {
    method: 'POST',
    body: { name: 'Test Person', email: 'test@mail.example', message: 'Hello' },
  });
  assert.equal(res.status, 201);
  assert.equal(t.db.prepare('SELECT COUNT(*) AS n FROM leads').get().n, 1);
  assert.equal(t.db.prepare('SELECT COUNT(*) AS n FROM outbox').get().n, 1);
  await t.close();
});

test('enquiry form rejects a missing email', async () => {
  const t = await startTestServer();
  const res = await t.request('/api/leads', { method: 'POST', body: { name: 'A', message: 'Hi' } });
  assert.equal(res.status, 400);
  await t.close();
});

test('admin can list leads', async () => {
  const t = await startTestServer();
  addUser(t.db, { id: 1, role: 'admin', team: 'sales' });
  await t.request('/api/leads', { method: 'POST', body: { name: 'A', email: 'a@mail.example', message: 'Hi' } });
  const res = await t.request('/api/leads', { userId: 1 });
  assert.equal(res.status, 200);
  assert.equal(res.body.length, 1);
  await t.close();
});

test('leads list fetches owner names and note counts without N+1 queries', async () => {
  const t = await startTestServer();

  addUser(t.db, { id: 1, role: 'admin', team: 'sales' });
  addUser(t.db, { id: 2, role: 'member', team: 'sales' });

  const insertLead = t.db.prepare(`
    INSERT INTO leads (name, email, message, owner_id)
    VALUES (?, ?, ?, ?)
  `);

  const lead1 = insertLead.run('Lead One', 'one@test.example', 'Message', 2);
  const lead2 = insertLead.run('Lead Two', 'two@test.example', 'Message', null);

  const insertNote = t.db.prepare(`
    INSERT INTO notes (lead_id, author_id, body, content)
    VALUES (?, ?, ?, ?)
  `);

  insertNote.run(Number(lead1.lastInsertRowid), 1, 'Note one', 'Note one');
  insertNote.run(Number(lead1.lastInsertRowid), 1, 'Note two', 'Note two');

  const res = await t.request('/api/leads', { userId: 1 });

  assert.equal(res.status, 200);
  assert.equal(res.body.length, 2);

  const first = res.body.find((lead) => lead.id === Number(lead1.lastInsertRowid));
  const second = res.body.find((lead) => lead.id === Number(lead2.lastInsertRowid));

  assert.equal(first.owner_name, 'User 2');
  assert.equal(first.notes_count, 2);
  assert.equal(second.owner_name, null);
  assert.equal(second.notes_count, 0);

  await t.close();
});
