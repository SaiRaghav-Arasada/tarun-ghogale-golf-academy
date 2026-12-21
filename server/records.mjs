// Only the named application stores are used. Mutators return { value, result }.
export function sqliteRecords(db) {
  const read = db.prepare('SELECT detail FROM academy_records WHERE kind=? AND id=?');
  const list = db.prepare('SELECT id, detail FROM academy_records WHERE kind=? AND id>=? AND id<=? ORDER BY id LIMIT ?');
  const write = db.prepare(`INSERT INTO academy_records (kind,id,detail) VALUES (?,?,?)
    ON CONFLICT(kind,id) DO UPDATE SET detail=excluded.detail`);
  const remove = db.prepare('DELETE FROM academy_records WHERE kind=? AND id=?');
  const readEnquiries = db.prepare(`SELECT reference,name,email,phone,program_id,experience,goal,message,created_at,status,staff_note,discussion_start,discussion_end,discussion_reference
    FROM enquiries WHERE (? IS NULL OR (created_at,reference) < (?,?))
    ORDER BY created_at DESC, reference DESC LIMIT ?`);
  const getEnquiry = db.prepare('SELECT created_at,reference FROM enquiries WHERE reference=?');
  const setEnquiry = db.prepare('UPDATE enquiries SET status=?,staff_note=? WHERE reference=?');

  return {
    get: (kind, id) => JSON.parse(read.get(kind, id)?.detail ?? 'null'),
    list: (kind, { from = '', through = '\uffff', limit = 100 } = {}) =>
      list.all(kind, from, through, limit).map(row => ({ id: row.id, ...JSON.parse(row.detail) })),
    change(kind, id, mutate) {
      db.exec('BEGIN IMMEDIATE');
      try {
        const prior = JSON.parse(read.get(kind, id)?.detail ?? 'null');
        const { value, result } = mutate(prior);
        if (value === null) remove.run(kind, id);
        else if (value !== undefined) write.run(kind, id, JSON.stringify(value));
        db.exec('COMMIT');
        return result;
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
    },
    dueStaffMail(now) {
      return db.prepare(`SELECT id FROM academy_records WHERE kind='staff'
        AND json_extract(detail, '$.mailAt') <= ? ORDER BY json_extract(detail, '$.mailAt') LIMIT 8`).all(now);
    },
    enquiries(after, limit) {
      const prior = after ? getEnquiry.get(after) : null;
      return readEnquiries.all(prior?.created_at ?? null, prior?.created_at ?? '', prior?.reference ?? '', limit)
        .map(row => ({ id: row.reference, ...row }));
    },
    updateEnquiry: (id, status, note) => Boolean(setEnquiry.run(status, note, id).changes)
  };
}

export function firestoreRecords(firestore, FieldPath) {
  const collection = kind => firestore.collection('academy-' + kind);
  const doc = (kind, id) => collection(kind).doc(encodeURIComponent(id));
  return {
    async get(kind, id) { return (await doc(kind, id).get()).data() ?? null; },
    async list(kind, { from = '', through = '\uffff', limit = 100 } = {}) {
      let query = collection(kind).orderBy(FieldPath.documentId()).limit(limit);
      if (from) query = query.startAt(encodeURIComponent(from));
      if (through !== '\uffff') query = query.endAt(encodeURIComponent(through));
      return (await query.get()).docs.map(row => ({ id: decodeURIComponent(row.id), ...row.data() }));
    },
    change(kind, id, mutate) {
      const ref = doc(kind, id);
      return firestore.runTransaction(async transaction => {
        const { value, result } = mutate((await transaction.get(ref)).data() ?? null);
        if (value === null) transaction.delete(ref);
        else if (value !== undefined) transaction.set(ref, value);
        return result;
      });
    },
    async dueStaffMail(now) {
      const rows = await collection('staff').where('mailAt', '<=', now).orderBy('mailAt').limit(8).get();
      return rows.docs.map(row => ({ id: decodeURIComponent(row.id) }));
    },
    async enquiries(after, limit) {
      let query = collection('enquiries').orderBy('created_at', 'desc').limit(limit)
        .select('reference', 'name', 'email', 'phone', 'program_id', 'experience', 'goal', 'message', 'created_at', 'status', 'staff_note', 'sent_at', 'discussion_start', 'discussion_end', 'discussion_reference');
      if (after) {
        const cursor = await collection('enquiries').doc(after).get();
        if (!cursor.exists) return [];
        query = query.startAfter(cursor);
      }
      return (await query.get()).docs.map(row => ({ status: 'new', staff_note: '', ...row.data(), id: row.id }));
    },
    async updateEnquiry(id, status, note) {
      try {
        await collection('enquiries').doc(id).update({ status, staff_note: note });
        return true;
      } catch (error) {
        if (error.code === 5) return false;
        throw error;
      }
    }
  };
}
