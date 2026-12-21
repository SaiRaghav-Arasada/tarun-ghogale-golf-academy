import { createServer } from 'node:http';
import { createFirestoreStore } from './firestore.mjs';
import { createAccessSender, createEnquirySender, deliverCalendarNotices } from './enquiry-email.mjs';

import { createStaffAuth, ownerEmail, readSettingsKey } from './staff-auth.mjs';
import { programDetails } from './catalog.mjs';
import { staffMailEnv } from './staff.mjs';

const databaseId = process.env.ACADEMY_FIRESTORE_DATABASE;
if (!databaseId) throw new Error('Cloud email needs Firestore settings.');
const store = createFirestoreStore(databaseId);
const key = readSettingsKey(process.env.ACADEMY_SETTINGS_KEY);
const auth = key ? createStaffAuth(store.records, key, true) : null;
const accessSender = auth ? await createAccessSender(process.env, store.records, ownerEmail) : null;

// Cloud Run IAM restricts this service to the scheduler's identity.
const server = createServer(async (req, res) => {
  if (req.method !== 'POST' || req.url !== '/deliver') {
    res.writeHead(404).end();
    return;
  }
  try {
    if (auth && accessSender) await auth.deliverAccessMail(accessSender);
    const send = await createEnquirySender(await staffMailEnv(store.records, key));
    if (!send) throw new Error('Enquiry email is not configured.');
    const catalog = new Map((await programDetails(store.records)).map(program => [program.id, program.name]));
    const failed = await store.deliverPending(enquiry => send({ ...enquiry, program: catalog.get(enquiry.program_id) }));
    if (failed) console.error(`${failed} enquiry notifications will be retried.`);
    if (accessSender) await deliverCalendarNotices(store.records, accessSender);
    res.writeHead(204).end();
  } catch {
    console.error('Unable to process the enquiry email queue.');
    res.writeHead(503).end();
  }
});
server.listen(Number(process.env.PORT || 8080), '0.0.0.0');

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, () => server.close(() => void store.close()));
}
