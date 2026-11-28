import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const defaultPath = fileURLToPath(new URL('../data/academy.sqlite', import.meta.url));

export function openDatabase(filename = process.env.ACADEMY_DB || defaultPath) {
  if (filename !== ':memory:') mkdirSync(dirname(filename), { recursive: true });
  const db = new DatabaseSync(filename);
  try {
    db.exec('PRAGMA busy_timeout = 5000; PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL; BEGIN IMMEDIATE;');
    const { user_version: version } = db.prepare('PRAGMA user_version').get();
    if (version > 1) throw new Error('This database requires a newer application version.');
    if (version === 0) {
      db.exec(readFileSync(new URL('../database/schema.sql', import.meta.url), 'utf8'));
      const catalog = JSON.parse(readFileSync(new URL('../database/programs.json', import.meta.url), 'utf8'));
      const insert = db.prepare('INSERT INTO programs (id, name, position, detail) VALUES (?, ?, ?, ?)');
      catalog.forEach(({ id, name, ...detail }, position) => insert.run(id, name, position, JSON.stringify(detail)));
      db.exec('PRAGMA user_version = 1');
    }
    db.exec('COMMIT');
    return db;
  } catch (error) {
    if (db.isTransaction) db.exec('ROLLBACK');
    db.close();
    throw error;
  }
}
