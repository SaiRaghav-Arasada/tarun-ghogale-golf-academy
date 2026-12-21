const emailAddress = /^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/;
const experienceLabels = new Map([
  ['new', 'New to golf'], ['beginner', 'Knows the basics'], ['improver', 'Plays regularly']
]);
const goalLabels = new Map([
  ['start', 'Getting started'], ['swing', 'Full swing'], ['short-game', 'Short game and putting'],
  ['course', 'Playing on the course'], ['consistency', 'Consistency and scoring']
]);
const htmlEntities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, character => htmlEntities[character]);
}

export function formatEnquiryEmail(enquiry) {
  const { reference, name, email, phone, experience, goal, program, message, created_at } = enquiry;
  const time = new Date(created_at);
  const received = Number.isNaN(time.valueOf()) ? 'Unavailable'
    : new Intl.DateTimeFormat('en-IN', {
      dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata'
    }).format(time) + ' IST';
  const contact = [['Name', name], ['Email', email], ['Phone', phone || 'Not provided']];
  const preferences = [
    ['Golf experience', experienceLabels.get(experience) ?? 'Not provided'],
    ['Lesson focus', goalLabels.get(goal) ?? 'Not selected'],
    ['Program', program || 'Help me choose']
  ];
  const discussion = enquiry.discussion_start ? new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'full', timeStyle: 'short', timeZone: 'Asia/Kolkata'
  }).format(new Date(enquiry.discussion_start)) + '–' + new Intl.DateTimeFormat('en-IN', {
    timeStyle: 'short', timeZone: 'Asia/Kolkata'
  }).format(new Date(enquiry.discussion_end)) + ' IST · ' + enquiry.discussion_reference : null;
  const note = message || 'No message provided.';
  const subject = `New golf lesson enquiry · ${reference}`;
  const text = [
    'A new lesson enquiry was submitted on the academy website.',
    '', `Reference: ${reference}`, `Received: ${received}`, '',
    ...[...contact, ...preferences, ...(discussion ? [['Discussion booking', discussion]] : [])].map(([label, value]) => `${label}: ${value}`),
    '', 'Message', note, '', 'Reply to this email to contact the golfer.'
  ].join('\n');
  const sections = [['Contact details', contact], ['Lesson preferences', preferences], ...(discussion ? [['Discussion booking', [['Time', discussion]]]] : [])];
  const details = sections.map(([heading, rows]) => `
    <h2 style="font-size:18px;margin:20px 0 8px;color:#17332a">${heading}</h2>
    <dl style="margin:0;padding:0">${rows.map(([label, value]) => `
      <dt style="font-size:12px;font-weight:bold;color:#53665b;margin:10px 0 2px">${label}</dt>
      <dd style="margin:0;overflow-wrap:anywhere">${escapeHtml(value)}</dd>`).join('')}
    </dl>`).join('');
  const html = `<!doctype html>
<html lang="en"><body style="margin:0;background:#eef2e8;color:#263f34;font-family:Arial,sans-serif;line-height:1.55">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#eef2e8"><tr>
    <td align="center" style="padding:20px 10px">
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background:#fff;border:1px solid #d6ded2">
        <tr><td style="background:#17332a;color:#fff;padding:22px 24px">
          <p style="margin:0;color:#e1efb2;font-size:13px">Tarun Ghogale Golf Academy</p>
          <h1 style="font:normal 28px Georgia,serif;margin:7px 0 0">New lesson enquiry</h1>
        </td></tr>
        <tr><td style="padding:16px 24px 22px;font-size:15px">
          <p style="margin:0;color:#53665b;font-size:13px"><strong>${escapeHtml(reference)}</strong> · ${escapeHtml(received)}</p>
          ${details}
          <h2 style="font-size:18px;margin:22px 0 8px;color:#17332a">Message</h2>
          <p style="margin:0;padding:12px 14px;background:#f2f5ec;overflow-wrap:anywhere">${escapeHtml(note).replace(/\r\n|\r|\n/g, '<br>')}</p>
        </td></tr>
        <tr><td style="background:#f2f5ec;padding:14px 24px;font-size:13px;color:#53665b">Reply to this email to contact the golfer.</td></tr>
      </table>
    </td>
  </tr></table>
</body></html>`;
  return { subject, text, html };
}

async function mailTransport(env) {
  const {
    ENQUIRY_EMAIL_TO: to,
    SMTP_HOST: host,
    SMTP_PORT: portSetting = '587',
    SMTP_USER: user,
    SMTP_PASSWORD: pass,
    SMTP_FROM: from = user
  } = env;
  if (!to || !host || !user || !pass) return null;

  const port = Number(portSetting);
  const recipients = to.split(',').map(address => address.trim());
  if (!recipients.every(address => emailAddress.test(address)) || !emailAddress.test(from) || !Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('Check the enquiry sender and recipient addresses and SMTP port.');
  }

  const { default: nodemailer } = await import('nodemailer');
  const transport = nodemailer.createTransport({
    host, port, secure: port === 465, requireTLS: port !== 465,
    auth: { user, pass },
    dnsTimeout: 10000, connectionTimeout: 10000, greetingTimeout: 10000, socketTimeout: 20000
  });

  return { transport, recipients, from };
}

export async function createEnquirySender(env = process.env) {
  const mail = await mailTransport(env);
  if (!mail) return null;
  const { transport, recipients, from } = mail;
  return async function send(enquiry) {
    const { reference, email } = enquiry;
    await transport.sendMail({
      from: { name: 'Tarun Ghogale Golf Academy', address: from },
      to: recipients.length === 1 ? recipients[0] : undefined,
      bcc: recipients.length > 1 ? recipients : undefined,
      replyTo: { name: '', address: email },
      messageId: `<${reference}@${from.split('@')[1]}>`,
      ...formatEnquiryEmail(enquiry)
    });
  };
}

export async function createAccessSender(env, records, ownerEmail) {
  const mail = await mailTransport({ ...env, ENQUIRY_EMAIL_TO: ownerEmail });
  if (!mail) return null;
  return async (email, code, type) => {
    if (type === 'calendar-change') {
      const admins = await records.list('staff', { limit: 1000 });
      const recipients = admins.filter(row => row.enabled && (row.power || row.id === ownerEmail) && row.id !== email)
        .map(row => row.id);
      if (!recipients.length) return;
      const message = 'Please coordinate with the other Power Admins before removing old Google Calendar or app access. Existing appointments stay on their original calendar.';
      await mail.transport.sendMail({
        from: { name: 'Tarun Ghogale Golf Academy', address: mail.from }, bcc: recipients,
        subject: 'Academy calendar settings updated',
        text: email + ' ' + code + '. ' + message,
        html: '<p>' + escapeHtml(email + ' ' + code) + '.</p><p>' + escapeHtml(message) + '</p>'
      });
      return;
    }
    if (type !== 'review') {
      await mail.transport.sendMail({
        from: { name: 'Tarun Ghogale Golf Academy', address: mail.from }, to: email,
        subject: type === 'reset' ? 'Academy password reset code' : 'Verify your academy account email',
        text: 'Your academy code is ' + code + '. It expires after 12 minutes. Use the verification-code option on the staff sign-in page.',
        html: '<p>Your academy code is <strong>' + escapeHtml(code) + '</strong>.</p><p>It expires after 12 minutes. Use the verification-code option on the staff sign-in page.</p>'
      });
      return;
    }
    const active = (await records.list('staff', { limit: 1000 })).filter(row => row.enabled).map(row => row.id);
    await mail.transport.sendMail({
      from: { name: 'Tarun Ghogale Golf Academy', address: mail.from }, bcc: [...new Set([ownerEmail, ...active])],
      subject: 'Academy staff access request',
      text: email + ' verified their email and requested staff access. Sign in to the academy staff dashboard to review.',
      html: '<p><strong>' + escapeHtml(email) + '</strong> verified their email and requested staff access.</p><p>Sign in to the academy staff dashboard to review.</p>'
    });
  };
}

export async function deliverCalendarNotices(records, send) {
  for (let count = 0; count < 8; count++) {
    const item = await records.change('settings', 'google-calendar', stored => {
      const pending = stored?.noticesToSend ?? [];
      const now = Date.now();
      const next = pending.find(row => !row.retryAt || row.retryAt <= now);
      if (!next) return {};
      return { value: { ...stored, noticesToSend: pending.map(row =>
        row.id === next.id ? { ...row, retryAt: now + 300_000 } : row) }, result: next };
    });
    if (!item) return;
    if (item.email) await send(item.email, item.action, 'calendar-change');
    await records.change('settings', 'google-calendar', stored => ({
      value: { ...stored, noticesToSend: (stored?.noticesToSend ?? []).filter(row => row.id !== item.id) }
    }));
  }
}

export function startEnquiryEmail(db, send) {
  const claim = db.prepare(`
    UPDATE enquiry_email SET retry_after = unixepoch() + 300
    WHERE reference = (
      SELECT reference FROM enquiry_email
      WHERE sent_at IS NULL AND retry_after <= unixepoch()
      ORDER BY retry_after, rowid LIMIT 1
    )
    RETURNING reference
  `);
  const getEnquiry = db.prepare(`
    SELECT e.reference, e.name, e.email, e.phone, e.experience, e.goal, e.program_id, e.message, e.created_at, e.discussion_start, e.discussion_end, e.discussion_reference, p.name AS program
    FROM enquiries e LEFT JOIN programs p ON p.id = e.program_id WHERE e.reference = ?
  `);
  const markSent = db.prepare("UPDATE enquiry_email SET sent_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE reference = ?");
  let stopping = false;
  let timer;
  let pending;

  async function deliver() {
    let item;
    try {
      item = claim.get();
      if (!item) return;
      await send(getEnquiry.get(item.reference));
      markSent.run(item.reference);
    } catch {
      console.error('Enquiry email delivery failed. The notification will be retried.');
    } finally {
      if (!stopping) timer = setTimeout(poll, item ? 1000 : 3000);
    }
  }

  function poll() {
    pending = deliver();
  }

  poll();
  return async function stop() {
    stopping = true;
    clearTimeout(timer);
    await pending;
  };
}
