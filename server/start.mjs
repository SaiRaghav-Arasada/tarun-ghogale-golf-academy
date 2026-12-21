import { createServer } from 'node:http';
import { loadEnvFile } from 'node:process';
import { fileURLToPath } from 'node:url';
import { openDatabase } from './database.mjs';
import { createHandler } from './http.mjs';
import { createAccessSender, createEnquirySender, deliverCalendarNotices, startEnquiryEmail } from './enquiry-email.mjs';

import { sqliteRecords } from './records.mjs';
import { createStaffAuth, ownerEmail, readSettingsKey } from './staff-auth.mjs';
import { programDetails } from './catalog.mjs';
import { staffMailEnv } from './staff.mjs';

try {
  loadEnvFile(fileURLToPath(new URL('../.env', import.meta.url)));
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
}

const firestoreDatabase = process.env.ACADEMY_FIRESTORE_DATABASE;
if (process.env.K_SERVICE && !firestoreDatabase) {
  throw new Error('Set ACADEMY_FIRESTORE_DATABASE for durable enquiry storage on Cloud Run.');
}
const store = firestoreDatabase
  ? (await import('./firestore.mjs')).createFirestoreStore(firestoreDatabase)
  : null;
const db = store ? null : openDatabase();
const records = store?.records ?? sqliteRecords(db);
const key = readSettingsKey(process.env.ACADEMY_SETTINGS_KEY);
const auth = db && key ? createStaffAuth(records, key, false) : null;
const accessSender = auth ? await createAccessSender(process.env, records, ownerEmail) : null;
const localSender = db ? await createEnquirySender(await staffMailEnv(records, key)) : null;
const host = process.env.HOST || (process.env.K_SERVICE ? '0.0.0.0' : '127.0.0.1');
const port = Number(process.env.PORT || 4000);
const server = createServer(createHandler(db, undefined, store ?? undefined));
async function closeStore() {
  db?.close();
  await store?.close();
}
server.on('error', async error => {
  console.error(error.message);
  await closeStore();
  process.exitCode = 1;
});
let stopEmail;
let accessTimer;
let pendingAccess;
server.listen(port, host, () => {
  console.log('Academy running at http://' + host + ':' + server.address().port);
  if (db && (localSender || key)) stopEmail = startEnquiryEmail(db, async enquiry => {
    const sender = await createEnquirySender(await staffMailEnv(records, key));
    if (!sender) throw new Error('Enquiry email is not configured.');
    const program = (await programDetails(records)).find(item => item.id === enquiry.program_id);
    await sender({ ...enquiry, program: program?.name ?? enquiry.program });
  });
  else if (db) console.log('Enquiries are saved locally. Set SMTP credentials to enable email delivery.');
  if (accessSender) accessTimer = setInterval(() => {
    if (pendingAccess) return;
    pendingAccess = auth.deliverAccessMail(accessSender)
      .then(() => deliverCalendarNotices(records, accessSender))
      .catch(() => console.error('Unable to process the academy access email queue.'))
      .finally(() => { pendingAccess = undefined; });
  }, 3000);
});
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, async () => {
    const closed = new Promise(resolve => server.close(resolve));
    clearInterval(accessTimer);
    await Promise.all([closed, stopEmail?.(), pendingAccess]);
    await closeStore();
  });
}
