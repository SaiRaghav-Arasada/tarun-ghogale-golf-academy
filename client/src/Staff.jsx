import { useEffect, useRef, useState } from 'react';
import { indiaDay, slotDate, slotTime } from './calendar-ui.js';
import { academyRequest } from './api.js';

const experienceLabels = { new: 'New to golf', beginner: 'Knows the basics', improver: 'Plays regularly' };
const goalLabels = { start: 'Getting started', swing: 'Full swing', 'short-game': 'Short game and putting', course: 'Course play', consistency: 'Consistency and scoring' };
const sections = [['calendar', 'Calendar'], ['enquiries', 'Enquiries'], ['photos', 'Photos'], ['programs', 'Programs'], ['email', 'Email settings'], ['accounts', 'Staff access']];
const fieldsOf = event => Object.fromEntries(new FormData(event.currentTarget));

function Feedback({ status }) {
  return status && <p className={status.error ? 'staff-error' : 'staff-feedback'} role={status.error ? 'alert' : 'status'}>{status.text}</p>;
}

function AccessForm({ onSignIn }) {
  const [view, setView] = useState('sign-in');
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState(null);
  const [busy, setBusy] = useState(false);
  const name = view === 'sign-in' ? 'Staff sign in' : view === 'apply' ? 'Request staff access' : 'Verify your email';

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    const values = fieldsOf(event);
    setBusy(true);
    setStatus(null);
    try {
      const result = await academyRequest('staff/' + view, { ...values, email });
      if (view === 'sign-in') await onSignIn();
      if (view === 'apply') setView('verify');
      if (view === 'verify') setView('sign-in');
      if (result.message) setStatus({ text: result.message });
    } catch (error) { setStatus({ text: error.message, error: true }); }
    finally { setBusy(false); }
  }

  return <section className="staff-card staff-auth">
    <h1>{name}</h1>
    {view === 'apply' && <p>Verify your email before an admin reviews your request. Select this option for first-time owner setup as well.</p>}
    <form onSubmit={submit} key={view} className="staff-form">
      <label>Email<input type="email" name="email" value={email} autoComplete="username" maxLength="254" required onChange={event => setEmail(event.target.value)} /></label>
      {view === 'apply' && <>
        <label>Your name<input name="name" required maxLength="100" autoComplete="name" /></label>
        <label>Reason for requesting access<textarea name="reason" rows="3" required maxLength="500" /></label>
      </>}
      {view === 'verify' && <label>Email verification code<input name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{8}" required /></label>}
      {view !== 'apply' && <label>{view === 'verify' ? 'Choose a password' : 'Password'}<input name="password" type="password" autoComplete={view === 'verify' ? 'new-password' : 'current-password'} minLength="15" maxLength="128" required /></label>}
      {view === 'verify' && <p>Use at least 15 characters. A password manager can generate and save it.</p>}
      <button type="submit" className="btn btn-dark" disabled={busy}>{busy ? 'Please wait…' : view === 'apply' ? 'Email me a verification code' : name}</button>
    </form>
    <Feedback status={status} />
    <div className="staff-inline">
      {view !== 'sign-in' && <button type="button" className="text-link" onClick={() => { setView('sign-in'); setStatus(null); }}>Back to sign in</button>}
      {view !== 'apply' && <button type="button" className="text-link" onClick={() => { setView('apply'); setStatus(null); }}>Request staff access</button>}
      {view === 'sign-in' && <button type="button" className="text-link" onClick={() => { setView('verify'); setStatus(null); }}>I have a verification code</button>}
    </div>
  </section>;
}

function CalendarPanel({ data, save, load, actor, route, loading, loadError }) {
  const byDay = new Map();
  for (const slot of data.availability ?? []) {
    if (!byDay.has(slot.date)) byDay.set(slot.date, []);
    byDay.get(slot.date).push(slot);
  };
  const range = new URLSearchParams(route.split('?')[1]);
  const today = indiaDay(Date.now());
  return <>
    <GoogleCalendarPanel status={data.googleCalendar ?? {}} save={save} actor={actor} />
    {!data.googleCalendar?.connected && <form className="staff-card staff-form" onSubmit={event => {
      event.preventDefault();
      const values = fieldsOf(event);
      save('staff/slots', { ...values, action: 'publish', duration: Number(values.duration) }, 'Discussion slot published.',
        () => load('staff/slots?' + new URLSearchParams({ from: values.date, through: values.date })));
    }}>
      <h2>Publish a one-off time</h2>
      <p>Use this only for an exception. Routine availability belongs in the connected Google Calendar schedule.</p>
      <div className="staff-fields">
        <label>Date<input name="date" type="date" defaultValue={today} min={today} required /></label>
        <label>Start time<input name="time" type="time" min="09:00" max="17:00" required /></label>
        <label>Minutes<input name="duration" type="number" min="10" max="120" defaultValue="30" required /></label>
      </div>
      <button className="btn btn-dark" type="submit">Publish time</button>
    </form>}
    {data.googleCalendar?.connected && <p className="staff-card">New bookings sync directly to Google Calendar. Add a busy event there to block time. Cancel a booking here to remove its Google event and notify the golfer.</p>}
    <form key={route} onInput={event => event.currentTarget.elements.through.setCustomValidity('')} className="staff-form staff-card" onSubmit={event => {
      event.preventDefault();
      const values = fieldsOf(event);
      const through = event.currentTarget.elements.through;
      if (values.from > values.through || Date.parse(values.through) - Date.parse(values.from) > 91 * 86400000) {
        through.setCustomValidity('Choose an end date from the start date through 91 days later.');
        through.reportValidity();
        return;
      }
      load('staff/slots?' + new URLSearchParams(values));
    }}>
      <h2>Find slots by date</h2>
      <div className="staff-fields">
        <label>From<input name="from" type="date" defaultValue={range.get('from')} required /></label>
        <label>Through<input name="through" type="date" defaultValue={range.get('through')} required /></label>
      </div>
      <button className="btn btn-dark" type="submit" disabled={loading}>{loading ? 'Checking times…' : 'Show slots'}</button>
      <div role="status" aria-live="polite">
        {loading ? 'Loading slots…' : loadError || <strong>{range.get('from')} – {range.get('through')} · IST · {data.slots.length} saved slots</strong>}
      </div>
    </form>
    {!loading && !loadError && <>
      {data.availabilityError && <p className="staff-error" role="alert">{data.availabilityError}</p>}
      {data.availability && <section className="staff-card">
        <h2>Available to visitors ({data.availability.length})</h2>
        {!byDay.size && <p>No free times in this range.</p>}
        {Array.from(byDay, ([date, times], index) => <details key={date} open={index === 0}>
          <summary>{slotDate(times[0])} · {times.length} times</summary>
          <ul>{times.map(time => <li key={time.id}>{slotTime(time)}</li>)}</ul>
        </details>)}
      </section>}
      {data.slots.length === 0 && <p className="staff-card">No saved slots in this date range.</p>}
    {data.slots?.map(slot => <form key={slot.id} className="staff-card staff-form" onSubmit={event => {
      event.preventDefault();
      const action = event.nativeEvent.submitter?.value;
      if (!action || action === 'cancel' && slot.state === 'booked' &&
          !window.confirm('Cancel this booked discussion? The appointment will be removed from the academy calendar.')) return;
      save('staff/slots', { date: slot.date, id: slot.id, reason: fieldsOf(event).reason, action }, 'Calendar updated.');
    }}>
      <div className="staff-item-heading"><h3>{slotDate(slot)} · {slotTime(slot)}</h3><span className="staff-state">{slot.state}</span></div>
      {slot.booking && <p>{slot.booking.name} · <a href={'mailto:' + slot.booking.email}>{slot.booking.email}</a> · {slot.booking.phone} · {slot.booking.reference}</p>}
      <label>Private calendar note<input name="reason" maxLength="200" defaultValue={slot.reason ?? ''} /></label>
      <div className="staff-inline">
        {slot.state === 'available' && <button className="btn btn-dark" value="block">Block</button>}
        {['blocked', 'cancelled'].includes(slot.state) && slot.start > Date.now() && <button className="btn btn-dark" value="reopen">Reopen</button>}
        {slot.state === 'booked' && <button className="btn btn-dark" value="complete">Mark complete</button>}
        {['booked', 'available', 'blocked'].includes(slot.state) && <button type="submit" className="staff-secondary" value="cancel">Cancel slot</button>}
      </div>
    </form>)}
    </>}
  </>;
}

function GoogleCalendarPanel({ status, save }) {
  const [connecting, setConnecting] = useState(false);
  const [feedback, setFeedback] = useState(null);

  async function connect() {
    if (connecting) return;
    if (status.connected && !window.confirm('Switch the academy calendar? Check with the other Power Admins first. Existing appointments stay on their original calendar.')) return;
    setConnecting(true);
    setFeedback(null);
    try {
      const result = await academyRequest('staff/google-calendar/connect', { confirmed: status.connected });
      window.location.assign(result.url);
    } catch (error) { setFeedback({ text: error.message, error: true }); setConnecting(false); }
  }

  return <section className="staff-card staff-form" aria-label="Google Calendar">
    {status.notice?.email && <p role="status">{status.notice.email} {status.notice.action}. Check with the other Power Admins before removing old Google access. Existing appointments stay on their original calendar.</p>}
    {status.connected && <p>Bookings calendar: <strong>{status.connectedEmail}</strong></p>}
    <button type="button" className="btn btn-dark" onClick={connect} disabled={connecting}>
      {connecting ? 'Opening Google…' : status.connected ? 'Change Google Calendar' : 'Connect Google Calendar'}
    </button>
    {!status.configured && <p>Set up the Google app below before connecting a calendar.</p>}
    {status.pendingClient && <p>New Google app settings will take effect after you connect and allow access.</p>}
    <details className="staff-google-setup">
      <summary>Google app settings</summary>
      <p>Coordinate changes with the other Power Admins. Keep old Google access until its appointments have been handled.</p>
      {status.redirectUri && <p>Authorized redirect URI <code>{status.redirectUri}</code></p>}
      <form className="staff-form" onSubmit={async event => {
        event.preventDefault();
        const form = event.currentTarget;
        if (await save('staff/google-calendar', fieldsOf(event), 'Google app settings saved. Connect the calendar to use them.')) form.reset();
      }}>
        <label>Google OAuth client ID<input name="clientId" required autoComplete="off" /></label>
        <label>Google OAuth client secret<input name="clientSecret" type="password" required maxLength={256} autoComplete="new-password" /></label>
        <button type="submit" className="staff-secondary">Save for next connection</button>
      </form>
      {status.pendingClient && <button type="button" className="staff-secondary" onClick={() =>
        save('staff/google-calendar', { discardPending: true }, 'Pending Google app settings discarded.')}>Discard pending settings</button>}
      {status.connected && <button type="button" className="staff-secondary" onClick={() => {
        if (window.confirm('Disconnect the academy calendar? Existing appointments stay on their original calendar.')) {
          save('staff/google-calendar/disconnect', { confirmed: true }, 'Calendar disconnected.');
        }
      }}>Disconnect calendar</button>}
    </details>
    <Feedback status={feedback} />
  </section>;
}

function EnquiriesPanel({ data, save, expired, busy }) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [rows, setRows] = useState(data.enquiries ?? []);
  const [next, setNext] = useState(data.next);
  const [paging, setPaging] = useState(false);
  const [pageError, setPageError] = useState(null);
  const visible = rows.filter(row => (filter === 'all' || row.status === filter) && (!query ||
    [row.reference, row.name, row.email, row.phone].some(value => String(value ?? '').toLowerCase().includes(query))));

  return <>
    <form className="staff-card staff-form" onSubmit={event => {
      event.preventDefault();
      setQuery(search.trim().toLowerCase());
    }}>
      <div className="staff-fields">
        <label>Search by name, reference, email or phone<input type="search" value={search} onChange={event => setSearch(event.target.value)} /></label>
        <label>Status<select value={filter} onChange={event => setFilter(event.target.value)}>
          <option value="all">All statuses</option><option value="new">New</option><option value="contacted">Contacted</option><option value="closed">Closed</option>
        </select></label>
      </div>
      <button type="submit" className="btn btn-dark">Search loaded enquiries</button>
    </form>
    {visible.length === 0 && <p className="staff-card">No matching enquiries on this page.</p>}
    {visible.map(row => <details className="staff-card" key={row.id}>
      <summary><strong>{row.name}</strong> · {row.reference} · <span className="staff-state">{row.status}</span></summary>
      <div className="staff-enquiry">
        <p><a href={'mailto:' + row.email}>{row.email}</a> · {row.phone || 'No phone provided'}</p>
        <p>{slotDate({ start: Date.parse(row.created_at) })} · {experienceLabels[row.experience] ?? 'No experience selected'} · {goalLabels[row.goal] ?? 'No focus selected'}</p>
        <p>Program {row.program_id ?? 'Help me choose'}</p>
        {row.discussion_start && <p className="staff-booking-note"><strong>Discussion booked:</strong> {slotDate({ start: row.discussion_start })} · {slotTime({ start: row.discussion_start, end: row.discussion_end })} IST · {row.discussion_reference}</p>}
        {row.message && <p className="staff-message">{row.message}</p>}
        <form className="staff-form" onSubmit={event => { event.preventDefault();
          const values = fieldsOf(event);
          save('staff/enquiries', { id: row.id, ...values }, 'Enquiry updated.', () => {
            setRows(current => current.map(item => item.id === row.id
              ? { ...item, status: values.status, staff_note: values.note } : item));
          }); }}>
          <label>Status<select name="status" defaultValue={row.status}>
            <option value="new">New</option><option value="contacted">Contacted</option><option value="closed">Closed</option>
          </select></label>
          <label>Private follow-up note<textarea name="note" defaultValue={row.staff_note ?? ''} rows="3" maxLength="3000" /></label>
          <button type="submit" className="btn btn-dark" disabled={busy}>Save enquiry</button>
        </form>
      </div>
    </details>)}
    <Feedback status={pageError} />
    {next && <button type="button" className="btn btn-dark" disabled={busy || paging} onClick={async () => {
      setPaging(true);
      setPageError(null);
      try {
        const page = await academyRequest('staff/enquiries?after=' + encodeURIComponent(next));
        setRows(current => [...current, ...page.enquiries]);
        setNext(page.next);
      } catch (error) {
        if (error.status === 401) expired();
        else setPageError({ text: error.message, error: true });
      } finally { setPaging(false); }
    }}>Load older enquiries</button>}
  </>;
}

async function jpegData(file) {
  if (!file || file.size > 20_000_000) throw new Error('Choose an image under 20 MB.');
  const image = await createImageBitmap(file);
  try {
    const scale = Math.min(1, 1500 / Math.max(image.width, image.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    const context = canvas.getContext('2d', { alpha: false });
    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    for (const quality of [.86, .73, .58, .42]) {
      const data = canvas.toDataURL('image/jpeg', quality).split(',')[1];
      if (data?.length <= 800_000) return data;
    }
    throw new Error('This photo is too large after resizing. Try a smaller image.');
  } finally { image.close(); }
}

function previewSource(photo) {
  return photo.src.startsWith('/api/photos/') ? '/api/staff/photos/' + photo.id : photo.src;
}

function CropEditor({ src, photo }) {
  const [point, setPoint] = useState({ x: photo?.focusX ?? 50, y: photo?.focusY ?? 50 });
  const position = { objectPosition: point.x + '% ' + point.y + '%' };
  return <div className="crop-editor">
    <h3>Choose the focus</h3>
    <p>Tap the person or detail to keep in view, or adjust the sliders. The full photo stays available in the gallery.</p>
    <div className="crop-source" onClick={event => {
      const bounds = event.currentTarget.getBoundingClientRect();
      setPoint({ x: Math.round(100 * (event.clientX - bounds.left) / bounds.width),
        y: Math.round(100 * (event.clientY - bounds.top) / bounds.height) });
    }}>
      <img src={src} alt="Full photo for selecting the focus" />
      <span style={{ left: point.x + '%', top: point.y + '%' }} />
    </div>
    <div className="staff-fields">
      <label>Horizontal focus ({point.x}%)<input type="range" name="focusX" value={point.x} onChange={e => setPoint({ ...point, x: Number(e.target.value) })} /></label>
      <label>Vertical focus ({point.y}%)<input type="range" name="focusY" value={point.y} onChange={e => setPoint({ ...point, y: Number(e.target.value) })} /></label>
    </div>
    <div className="crop-samples">
      {['Gallery', 'Desktop', 'Phone'].map(label => <figure key={label}><img src={src} style={position} alt="" /><figcaption>{label}</figcaption></figure>)}
    </div>
    <button className="staff-secondary" type="button" onClick={() => setPoint({ x: 50, y: 50 })}>Centre focus</button>
  </div>;
}

function focusFields(fields) {
  return fields.focusX === undefined ? {} : { focusX: Number(fields.focusX), focusY: Number(fields.focusY) };
}

function PhotoFields({ photo = {} }) {
  return <>
    <label>Photo title<input name="title" defaultValue={photo.title ?? ''} required maxLength="100" /></label>
    <label>Image description for screen readers<input name="alt" defaultValue={photo.alt ?? ''} required maxLength="180" /></label>
    <label>Caption<textarea name="description" rows="2" maxLength="400" defaultValue={photo.description ?? ''} /></label>
    <div className="staff-fields">
      <label>Category<select name="category" defaultValue={photo.category ?? 'On the course'}><option>On the course</option><option>Coaching</option><option>Community</option></select></label>
      <label>Display order<input type="number" name="order" defaultValue={photo.order ?? 10} min="-9999" max="9999" required /></label>
    </div>
    <label className="staff-check"><input type="checkbox" name="hidden" defaultChecked={photo.hidden} /> Hide from the public album</label>
  </>;
}

function PhotoPreview({ photo }) {
  const [failed, setFailed] = useState(false);
  const src = previewSource(photo);
  return failed ? <small>Preview unavailable</small> :
    <img className="staff-photo-thumb" src={src} alt={photo.alt} loading="lazy" onError={() => setFailed(true)} />;
}

function PhotoCard({ photo, hidden, save }) {
  const [opened, setOpened] = useState(false);
  return <details className="staff-card" hidden={hidden} onToggle={event => { if (event.currentTarget.open) setOpened(true); }}>
      <summary className="staff-photo-summary">
        <PhotoPreview photo={photo} />
        <span><strong>{photo.title}</strong><br /><span className="staff-state">{photo.hidden ? 'Hidden' : 'Published'}</span></span>
      </summary>
      <form className="staff-form staff-enquiry" onSubmit={event => {
        event.preventDefault();
        const values = fieldsOf(event);
        save('staff/photos', { ...values, ...focusFields(values), id: photo.id, order: Number(values.order), hidden: values.hidden === 'on' }, 'Photo details saved.');
      }}>
        {opened && <CropEditor src={previewSource(photo)} photo={photo} />}
        <PhotoFields photo={photo} /><button className="btn btn-dark" type="submit">Save photo</button>
      </form>
    </details>;
}

function PhotosPanel({ data, save }) {
  const [source, setSource] = useState('');
  useEffect(() => () => { if (source) URL.revokeObjectURL(source); }, [source]);
  const [visibility, setVisibility] = useState('all');
  const photos = data.photos ?? [];
  const hidden = photos.filter(photo => photo.hidden).length;
  const matches = photo => visibility === 'all' || Boolean(photo.hidden) === (visibility === 'hidden');
  const [uploading, setUploading] = useState(false);
  const [status, setStatus] = useState(null);
  return <>
    <form className="staff-card staff-form" onSubmit={async event => {
      event.preventDefault();
      const form = event.currentTarget;
      if (uploading) return;
      const fields = fieldsOf(event);
      setUploading(true);
      setStatus(null);
      try {
        const image = await jpegData(fields.file);
        const succeeded = await save('staff/photos', {
          title: fields.title, alt: fields.alt, description: fields.description, category: fields.category,
          order: Number(fields.order), hidden: fields.hidden === 'on', ...focusFields(fields), image
        }, 'Photo uploaded.');
        if (succeeded) {
          form.reset();
          setSource('');
          setVisibility(fields.hidden === 'on' ? 'hidden' : 'published');
        }
      } catch (error) { setStatus({ text: error.message, error: true }); }
      finally { setUploading(false); }
    }}>
      <h2>Upload a photo</h2>
      <label>Photo file<input type="file" accept="image/*" name="file" required onChange={event => {
        const file = event.target.files[0];
        setSource(file ? URL.createObjectURL(file) : '');
      }} /></label>
      {source && <CropEditor key={source} src={source} />}
      <PhotoFields />
      <button type="submit" className="btn btn-dark" disabled={uploading}>{uploading ? 'Preparing photo…' : 'Upload'}</button>
      <Feedback status={status} />
    </form>
    <div className="staff-card staff-form">
      <label>Photo visibility<select value={visibility} onChange={event => setVisibility(event.target.value)}>
        <option value="all">All photos ({photos.length})</option>
        <option value="hidden">Hidden ({hidden})</option>
        <option value="published">Published ({photos.length - hidden})</option>
      </select></label>
      <p>To publish a hidden photo, open it, clear “Hide from the public album” and save.</p>
      {!photos.some(matches) && <p role="status">No photos match this filter.</p>}
    </div>
    {photos.map(photo => <PhotoCard key={photo.id} photo={photo} hidden={!matches(photo)} save={save} />)}
  </>;
}

function ProgramsPanel({ data, save }) {
  return data.programs?.map(program => <form key={program.id} className="staff-form staff-card" onSubmit={event => {
    event.preventDefault();
    save('staff/programs', { ...fieldsOf(event), id: program.id }, 'Program updated.');
  }}>
    <h2>{program.name}</h2>
    <label>Program name<input name="name" maxLength="75" defaultValue={program.name} required /></label>
    <label>Short description<textarea name="description" maxLength="260" rows="2" defaultValue={program.description} required /></label>
    <label>Lesson introduction<textarea name="introduction" maxLength="600" rows="3" defaultValue={program.introduction} required /></label>
    <label>Lesson duration in minutes (optional)<input type="number" name="duration" defaultValue={program.duration ?? (program.id === 'foundations' ? 45 : '')} min="10" max="180" /></label>
    <button className="btn btn-dark" type="submit">Save program</button>
  </form>);
}

function EmailPanel({ data, save }) {
  return <form className="staff-card staff-form" onSubmit={async event => {
    event.preventDefault();
    const values = fieldsOf(event);
    const form = event.currentTarget;
    if (await save('staff/mail', values, 'Enquiry mail settings saved.')) {
      form.elements.sender.value = '';
      form.elements.password.value = '';
    }
  }}>
    <h2>Enquiry notifications</h2>
    <label>Recipients<textarea name="recipients" rows="3" defaultValue={data.recipients?.join('\n') ?? ''} required /></label>
    <p>Enter one email per line. Use a Google account with an app password to change the sending account.</p>
    <label>New Gmail sending account<input name="sender" type="email" placeholder={data.sender || 'account@gmail.com'} autoComplete="off" /></label>
    <label>Gmail app password<input name="password" type="password" maxLength="128" autoComplete="new-password" /></label>
    <p>Leave these two fields blank to keep the current sender. {data.hasCustomSender ? 'A custom sender is saved.' : 'The deployment sender is in use.'}</p>
    <button className="btn btn-dark" type="submit">Save email settings</button>
  </form>;
}

function AccountsPanel({ data, actor, save }) {
  if (!data.accounts?.length) return <p className="staff-card">No verified access requests are waiting.</p>;
  return data.accounts.map(account => <form key={account.email} className="staff-card staff-form" onSubmit={event => {
    event.preventDefault();
    const action = event.nativeEvent.submitter?.value;
    if (!action) return;
    save('staff/accounts', { email: account.email, action }, action === 'reset' ? 'A password reset code is queued for delivery.' : 'Staff access updated.');
  }}>
    <div className="staff-item-heading">
      <h2>{account.name}</h2>
      <span className="staff-state">{account.status !== 'active' ? account.status : account.owner ? 'Owner' : account.power ? 'Power Admin' : 'Admin'}</span>
    </div>
    <p>{account.email}</p><p>{account.reason}</p>
    {account.decidedBy && <p>Last changed by {account.decidedBy}.</p>}
    {account.resetPending && <p>Password reset pending. This account is signed out until the reset is completed.</p>}
    <div className="staff-inline">
      {account.status === 'pending' && <><button className="btn btn-dark" value="approve">Approve</button><button className="staff-secondary" value="decline">Decline</button></>}
      {!account.owner && account.status === 'active' && actor.owner && <>
        <button className="btn btn-dark" value={account.power ? 'demote' : 'promote'}>{account.power ? 'Remove Power Admin role' : 'Make Power Admin'}</button>
        <button className="staff-secondary" value="reset">Send password reset</button>
      </>}
      {!account.owner && account.status === 'active' && (actor.owner || (actor.power && !account.power)) && <button className="staff-secondary" value="revoke">Suspend</button>}
      {account.status === 'revoked' && actor.owner && <button className="btn btn-dark" value="restore">Restore access</button>}
    </div>
  </form>);
}

const calendarRoute = () => 'staff/slots?' + new URLSearchParams({
  from: indiaDay(Date.now()), through: indiaDay(Date.now() + 7 * 86400000)
});
const routes = { enquiries: 'staff/enquiries', photos: 'staff/photos', programs: 'programs', email: 'staff/mail', accounts: 'staff/accounts' };
const panels = { calendar: CalendarPanel, enquiries: EnquiriesPanel, photos: PhotosPanel, programs: ProgramsPanel, email: EmailPanel, accounts: AccountsPanel };

function StaffWorkspace({ actor, signOut, expired }) {
  const [panel, setPanel] = useState(actor.power ? 'calendar' : 'enquiries');
  const [detail, setDetail] = useState(null);
  const [status, setStatus] = useState(null);
  const [busy, setBusy] = useState(false);
  const [routeOverride, setRouteOverride] = useState('');
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState('');
  const loadVersion = useRef(0);
  const saving = useRef(false);
  const defaultRoute = panel === 'calendar' ? calendarRoute() : routes[panel];
  const route = routeOverride || defaultRoute;

  async function load(path = route) {
    const version = ++loadVersion.current;
    setLoading(true);
    setStatus(null);
    setLoadError('');
    setRouteOverride(path === defaultRoute ? '' : path);
    try {
      const data = await academyRequest(path);
      if (version === loadVersion.current) setDetail({ panel, data });
      return true;
    } catch (error) {
      if (error.status === 401) expired();
      else if (version === loadVersion.current) setLoadError(error.message);
      return false;
    } finally {
      if (version === loadVersion.current) setLoading(false);
    }
  }

  useEffect(() => {
    void load(defaultRoute);
    return () => { loadVersion.current++; };
  }, [panel]);

  async function save(path, values, message, onSaved) {
    if (saving.current) return false;
    saving.current = true;
    setBusy(true);
    try {
      await academyRequest(path, values);
      if (onSaved) await onSaved();
      else await load();
      setStatus({ text: message });
      return true;
    } catch (error) {
      if (error.status === 401) expired();
      else setStatus({ text: error.message, error: true });
      return false;
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }

  const Panel = panels[panel];
  return <>
    <header className="staff-heading"><div><p>Tarun Ghogale Golf Academy</p><h1>Staff dashboard</h1><p>{actor.email} · {actor.owner ? 'Owner' : actor.power ? 'Power Admin' : 'Admin'}</p></div>
      <button type="button" className="staff-secondary" onClick={signOut}>Sign out</button></header>
    <nav className="staff-tabs" aria-label="Staff dashboard">
      {sections.filter(([id]) => actor.power || ['enquiries', 'photos', 'programs'].includes(id)).map(([id, label]) => <button type="button" key={id} aria-current={panel === id ? 'page' : undefined}
        disabled={busy} onClick={() => { if (id === panel) return; setRouteOverride(''); setStatus(null); setPanel(id); }}>{label}</button>)}
    </nav>
    <Feedback status={status} />
    {loadError && <div className="staff-error"><p role="alert">{loadError}</p>
      <button type="button" className="text-link" onClick={() => load()}>Retry loading this panel</button></div>}
    <div className="staff-panels">
      {detail?.panel === panel ? <Panel key={panel} data={detail.data} actor={actor} save={save} busy={busy}
        load={load} route={route} loading={loading} loadError={loadError} expired={expired} />
        : !loadError && <p role="status">Loading dashboard…</p>}
    </div>
  </>;
}

export function Staff() {
  const [actor, setActor] = useState(undefined);
  const [status, setStatus] = useState(null);
  async function session() {
    try {
      setActor(await academyRequest('staff/session'));
      setStatus(null);
    } catch (error) {
      setActor(null);
      if (error.status !== 401) setStatus({ text: error.message, error: true });
    }
  }
  useEffect(() => {
    const result = new URLSearchParams(location.search).get('calendar');
    session().then(() => {
      if (!result) return;
      setStatus(result === 'connected'
        ? { text: 'Google Calendar is connected. Visitors can now select discussion times while sending an enquiry.' }
        : { text: 'Google Calendar connection did not complete. Check the OAuth client and redirect URI, then try again.', error: true });
      history.replaceState(null, '', '/admin');
    });
  }, []);
  return <main className="staff-page"><div className="wrap staff-wrap">
    <a className="text-link" href="/">Back to the academy</a>
    <Feedback status={status} />
    {actor === undefined ? <p role="status">Checking your session…</p>
      : actor ? <StaffWorkspace actor={actor} expired={() => {
        setActor(null);
        setStatus({ text: 'Session expired. Sign in again.', error: true });
      }} signOut={async () => {
        try { await academyRequest('staff/sign-out', {}); setActor(null); }
        catch (error) { if (error.status === 401) setActor(null); else setStatus({ text: error.message, error: true }); }
      }} /> : <AccessForm onSignIn={session} />}
  </div></main>;
}
