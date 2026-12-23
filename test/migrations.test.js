
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  mkdtempSync,
  mkdirSync,
  copyFileSync,
  rmSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

import { openDb, migrate } from '../server/db.js';

test('migration 004 restores existing notes into the content column', () => {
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

      // Insert a historical note after migration 002,
      // before migration 003 adds the content column.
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
    }

    const note = db.prepare(
      'SELECT body, content FROM notes WHERE id = 1',
    ).get();

    assert.equal(note.body, 'Original historical note');
    assert.equal(note.content, 'Original historical note');
  } finally {
    db.close();
    rmSync(tempDir, { recursive: true, force: true });
  }
});
