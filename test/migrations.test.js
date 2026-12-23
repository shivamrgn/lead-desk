import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  mkdtempSync,
  mkdirSync,
  copyFileSync,
  rmSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { openDb, migrate } from '../server/db.js';

test('migrations 004 and 005 preserve historical data and prevent duplicate submissions', () => {
  const migrationsDir = fileURLToPath(
    new URL('../server/migrations/', import.meta.url),
  );

  const tempDir = mkdtempSync(join(tmpdir(), 'lead-desk-migrations-'));
  const db = openDb();

  const stages = [
    ['001_init.sql'],
    ['001_init.sql', '002_notes.sql'],
    ['001_init.sql', '002_notes.sql', '003_notes_content.sql'],
    [
      '001_init.sql',
      '002_notes.sql',
      '003_notes_content.sql',
      '004_backfill_note_content.sql',
    ],
    [
      '001_init.sql',
      '002_notes.sql',
      '003_notes_content.sql',
      '004_backfill_note_content.sql',
      '005_unique_submission_id.sql',
    ],
  ];

  try {
    for (let i = 0; i < stages.length; i++) {
      const stageDir = join(tempDir, `stage-${i + 1}`);
      mkdirSync(stageDir);

      for (const file of stages[i]) {
        copyFileSync(
          join(migrationsDir, file),
          join(stageDir, file),
        );
      }

      migrate(db, stageDir);

      // Create historical records before migration 003.
      if (i === 1) {
        db.prepare(`
          INSERT INTO users (id, name, email, role, team)
          VALUES (1, 'Admin', 'admin@test.example', 'admin', 'sales')
        `).run();

        db.prepare(`
          INSERT INTO leads (id, name, email, message)
          VALUES (1, 'Test Lead', 'lead@test.example', 'Test message')
        `).run();

        db.prepare(`
          INSERT INTO notes (lead_id, author_id, body)
          VALUES (1, 1, 'Original historical note')
        `).run();
      }

      // Create duplicate submission IDs before migration 005.
      if (i === 3) {
        const insertLead = db.prepare(`
          INSERT INTO leads (id, name, email, message, submission_id)
          VALUES (?, ?, ?, ?, ?)
        `);

        insertLead.run(2, 'Old Lead', 'old@test.example', 'Old message', 'duplicate-key');
        insertLead.run(3, 'New Lead', 'new@test.example', 'New message', 'duplicate-key');
      }
    }

    // Verify migration 004 restored historical note content.
    const note = db.prepare(
      'SELECT body, content FROM notes WHERE id = 1',
    ).get();

    assert.equal(note.body, 'Original historical note');
    assert.equal(note.content, 'Original historical note');

    // Verify migration 005 preserved the oldest lead's submission ID.
    const oldestLead = db.prepare(
      'SELECT submission_id FROM leads WHERE id = 2',
    ).get();

    assert.equal(oldestLead.submission_id, 'duplicate-key');

    // The newer duplicate must retain its lead record but lose its key.
    const newerLead = db.prepare(
      'SELECT submission_id FROM leads WHERE id = 3',
    ).get();

    assert.equal(newerLead.submission_id, null);

    // Future duplicate submission IDs must be rejected.
    assert.throws(() => {
      db.prepare(`
        INSERT INTO leads (name, email, message, submission_id)
        VALUES (?, ?, ?, ?)
      `).run('Another Lead', 'another@test.example', 'Message', 'duplicate-key');
    });
  } finally {
    db.close();
    rmSync(tempDir, { recursive: true, force: true });
  }
});
