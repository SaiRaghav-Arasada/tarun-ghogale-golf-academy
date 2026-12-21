import { openDatabase } from '../server/database.mjs';
const [command = 'list', reference, status] = process.argv.slice(2);
const db = openDatabase();
try {
  if (command === 'list' && !reference) {
    const rows = db.prepare('SELECT reference, created_at, name, email, status FROM enquiries ORDER BY created_at DESC').all();
    if (rows.length) console.table(rows); else console.log('No enquiries yet.');
  } else if (command === 'show' && reference && !status) {
    const row = db.prepare(`SELECT e.reference, e.created_at, e.status, e.name, e.email, e.phone,
      CASE e.experience WHEN 'new' THEN 'New to golf' WHEN 'beginner' THEN 'Knows the basics' WHEN 'improver' THEN 'Plays regularly' END AS experience,
      e.goal, p.name AS program, e.message
      FROM enquiries e LEFT JOIN programs p ON p.id=e.program_id WHERE reference=?`).get(reference);
    if (!row) throw new Error('Enquiry not found.');
    console.log(JSON.stringify(row, null, 2));
  } else if (command === 'set' && reference && ['new','contacted','closed'].includes(status)) {
    if (!db.prepare('UPDATE enquiries SET status=? WHERE reference=?').run(status, reference).changes) throw new Error('Enquiry not found.');
    console.log(reference, status);
  } else throw new Error('Usage: npm run enquiries -- [list | show REF | set REF new|contacted|closed]');
} catch (error) { console.error(error.message); process.exitCode = 1; } finally { db.close(); }
