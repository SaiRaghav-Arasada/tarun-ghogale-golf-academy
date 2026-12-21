import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { catalog } from './catalog.mjs';

const defaultPath = fileURLToPath(new URL('../data/academy.sqlite', import.meta.url));

export function openDatabase(filename = process.env.ACADEMY_DB || defaultPath) {
  if (filename !== ':memory:') mkdirSync(dirname(filename), { recursive: true });
  const db = new DatabaseSync(filename);
  try {
    db.exec('PRAGMA busy_timeout = 5000; PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL; BEGIN IMMEDIATE;');
    const { user_version: version } = db.prepare('PRAGMA user_version').get();
    if (version > 6) throw new Error('This database requires a newer application version.');
    if (version === 0) {
      db.exec(readFileSync(new URL('../database/schema.sql', import.meta.url), 'utf8'));
      const insert = db.prepare('INSERT INTO programs (id, name, position, detail) VALUES (?, ?, ?, ?)');
      catalog.forEach(({ id, name, ...detail }, position) => insert.run(id, name, position, JSON.stringify(detail)));
    }
    if (version < 2) {
      db.exec(readFileSync(new URL('../database/enquiry-email.sql', import.meta.url), 'utf8'));
    }
    if (version < 3) db.exec('ALTER TABLE enquiries ADD COLUMN phone TEXT;');
    if (version < 4) db.exec('ALTER TABLE enquiries ADD COLUMN experience TEXT; ALTER TABLE enquiries ADD COLUMN goal TEXT; PRAGMA user_version = 4;');
    if (version < 5) {
      db.exec(readFileSync(new URL('../database/staff.sql', import.meta.url), 'utf8'));
      db.exec('PRAGMA user_version = 5');
    }
    if (version < 6) db.exec('ALTER TABLE enquiries ADD COLUMN discussion_start INTEGER; ALTER TABLE enquiries ADD COLUMN discussion_end INTEGER; ALTER TABLE enquiries ADD COLUMN discussion_reference TEXT; PRAGMA user_version = 6;');
    db.exec('COMMIT');
    return db;
  } catch (error) {
    if (db.isTransaction) db.exec('ROLLBACK');
    db.close();
    throw error;
  }
}
