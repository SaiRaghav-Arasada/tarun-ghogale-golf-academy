import { FieldPath, FieldValue, Firestore } from '@google-cloud/firestore';
import { catalog } from './catalog.mjs';

import { firestoreRecords } from './records.mjs';

const programs = new Map(catalog.map(program => [program.id, program]));
const retryDelay = 5 * 60 * 1000;

export function createFirestoreStore(databaseId) {
  const firestore = new Firestore({ databaseId });
  const enquiries = firestore.collection('academy-enquiries');

  return {
    records: firestoreRecords(firestore, FieldPath),
    programs: () => catalog,
    hasProgram: id => programs.has(id),
    save(key, reference, { name, email, phone, experience, goal, programId, message,
      discussionStart, discussionEnd, discussionReference }) {
      const doc = enquiries.doc(key);
      return firestore.runTransaction(async transaction => {
        const existing = await transaction.get(doc);
        if (existing.exists) return { created: false, enquiry: existing.data() };
        const enquiry = {
          reference, name, email, phone, experience, goal, program_id: programId, message,
          discussion_start: discussionStart, discussion_end: discussionEnd, discussion_reference: discussionReference,
          created_at: new Date().toISOString(), retry_after: 0
        };
        transaction.create(doc, enquiry);
        return { created: true, enquiry };
      });
    },
    async deliverPending(send, limit = 12) {
      const due = await enquiries.where('retry_after', '<=', Date.now()).orderBy('retry_after').limit(limit).get();
      let failed = 0;
      for (const entry of due.docs) {
        const enquiry = await firestore.runTransaction(async transaction => {
          const current = (await transaction.get(entry.ref)).data();
          if (!current || current.sent_at || current.retry_after > Date.now()) return null;
          transaction.update(entry.ref, { retry_after: Date.now() + retryDelay });
          return current;
        });
        if (!enquiry) continue;
        try {
          await send(enquiry);
          await entry.ref.update({ sent_at: new Date().toISOString(), retry_after: FieldValue.delete() });
        } catch {
          failed++;
        }
      }
      return failed;
    },
    close: () => firestore.terminate()
  };
}
