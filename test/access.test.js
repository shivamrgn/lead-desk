
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startTestServer, addUser } from './helpers.js';

test('managers can only see leads belonging to their own team', async () => {
  const t = await startTestServer();

  addUser(t.db, { id: 1, role: 'admin', team: 'sales' });
  addUser(t.db, { id: 2, role: 'manager', team: 'sales' });
  addUser(t.db, { id: 3, role: 'manager', team: 'accounts' });

  const insertLead = t.db.prepare(`
    INSERT INTO leads (name, email, message, team)
    VALUES (?, ?, ?, ?)
  `);

  insertLead.run('Sales Lead', 'sales@test.example', 'Sales enquiry', 'sales');
  insertLead.run('Accounts Lead', 'accounts@test.example', 'Accounts enquiry', 'accounts');

  const salesResponse = await t.request('/api/leads', { userId: 2 });
  const accountsResponse = await t.request('/api/leads', { userId: 3 });
  const adminResponse = await t.request('/api/leads', { userId: 1 });

  assert.deepEqual(
    [...new Set(salesResponse.body.map((lead) => lead.team))],
    ['sales'],
  );

  assert.deepEqual(
    [...new Set(accountsResponse.body.map((lead) => lead.team))],
    ['accounts'],
  );

  assert.equal(adminResponse.body.length, 2);

  await t.close();
});

