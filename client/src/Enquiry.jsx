import { useEffect, useRef, useState } from 'react';
import { Icon } from './Icons.jsx';
import { indiaDay, slotDate, slotTime } from './calendar-ui.js';
import { academyRequest } from './api.js';

export function Enquiry({ programs, selected, experience, goal = '', message = '', contact, fromCaddie = false, onClose }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [invalidPhone, setInvalidPhone] = useState(false);
  const [invalidExperience, setInvalidExperience] = useState(false);
  const [reference, setReference] = useState('');
  const [receipt, setReceipt] = useState(null);
  const [availability, setAvailability] = useState({ loading: false, error: '', connected: false });
  const [slots, setSlots] = useState([]);
  const [slotDay, setSlotDay] = useState('');
  const [selectedSlot, setSelectedSlot] = useState(null);
  const [wantDiscussion, setWantDiscussion] = useState(false);
  const [bookedDiscussion, setBookedDiscussion] = useState(null);
  const request = useRef({});
  const inFlight = useRef(false);
  const phoneInput = useRef(null);
  const receiptTitle = useRef(null);
  const experienceInput = useRef(null);
  const nameInput = useRef(null);
  const dateInput = useRef(null);
  const availabilityRequest = useRef(0);

  useEffect(() => {
    if (busy) return;
    if (invalidPhone) phoneInput.current?.focus();
    if (invalidExperience) experienceInput.current?.focus();
  }, [busy, invalidPhone, invalidExperience]);
  useEffect(() => { if (reference) receiptTitle.current?.focus(); }, [reference]);
  useEffect(() => () => { availabilityRequest.current++; }, []);

  async function refreshSlots() {
    const requestId = ++availabilityRequest.current;
    setAvailability({ loading: true, error: '', connected: false });
    setSlots([]);
    setSelectedSlot(null);
    try {
      const from = indiaDay(Date.now());
      const through = indiaDay(Date.now() + 30 * 86_400_000);
      const result = await academyRequest(`slots?from=${from}&through=${through}`);
      if (requestId !== availabilityRequest.current) return;
      const available = (result.slots ?? []).filter(slot => slot.state === 'available' && slot.start > Date.now());
      setSlots(available);
      setSlotDay(current => available.some(slot => slot.date === current) ? current : available[0]?.date ?? '');
      setAvailability({ loading: false, error: '', connected: result.calendarConnected === true });
    } catch {
      if (requestId !== availabilityRequest.current) return;
      setAvailability({ loading: false, error: 'Available times couldn’t load.', connected: false });
    }
  }
  const days = [...new Set(slots.map(slot => slot.date))];

  async function submit(event) {
    event.preventDefault();
    if (inFlight.current) return;
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    fields.name = fields.name.trim();
    fields.email = fields.email.trim();
    if (!fields.name) {
      setError('Enter your name.');
      nameInput.current?.focus();
      return;
    }
    const phone = fields.phone.trim().replace(/[ ().-]/g, '');
    if (!/^\+?\d{7,15}$/.test(phone)) {
      setInvalidPhone(true);
      setError('Enter a phone number using 7 to 15 digits.');
      phoneInput.current?.focus();
      return;
    }
    fields.phone = phone;
    if (wantDiscussion && !bookedDiscussion && !selectedSlot && days.length) {
      setError('Choose an available time, or turn off discussion booking.');
      dateInput.current?.focus();
      return;
    }
    const signature = JSON.stringify({ ...fields, programId: fields.programId || null, selectedSlot: selectedSlot?.id ?? null });
    if (request.current.body !== signature) request.current = { body: signature, key: crypto.randomUUID() };
    inFlight.current = true;
    setBusy(true);
    setError('');
    setInvalidPhone(false);
    setInvalidExperience(false);
    try {
      let booking = bookedDiscussion;
      if (wantDiscussion && !booking) {
        if (selectedSlot) {
          booking = await academyRequest('bookings', { name: fields.name, email: fields.email, phone: fields.phone,
            date: selectedSlot.date, id: selectedSlot.id, requestId: request.current.key });
          booking = { ...booking, slot: selectedSlot, requestId: request.current.key, googleCalendar: availability.connected };
          setBookedDiscussion(booking);
        }
      }
      const payload = { ...fields, programId: fields.programId || null,
        discussion: booking ? { date: booking.slot.date, id: booking.slot.id, requestId: booking.requestId } : null };
      const response = await fetch('/api/enquiries', {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'Idempotency-Key': request.current.key },
        body: JSON.stringify(payload), signal: AbortSignal.timeout(15000)
      });
      const result = await response.json();
      if (!response.ok) {
        setInvalidPhone(result.field === 'phone');
        setInvalidExperience(result.field === 'experience');
        throw new Error(result.error || 'Please check your details.');
      }
      setReference(result.reference);
      setReceipt({ enquiryReference: result.reference, booking: booking ?? null });
    } catch (reason) {
      if (reason.status === 409 && wantDiscussion && !bookedDiscussion) void refreshSlots();
      setError(reason instanceof TypeError || reason.name === 'TimeoutError' || reason.name === 'SyntaxError'
        ? 'The server could not confirm your enquiry. Your details are still here. Please try again.'
        : reason.message);
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }
  return <div className="dialog-body enquiry-body">
    <button className="close-dialog" aria-label="Close lesson enquiry" onClick={onClose}><Icon name="close" /></button>
    <span className="eyebrow"><span className="eyeline" />Lesson enquiry</span>
    {reference ? <div className="enquiry-confirmation">
      <div className={'receipt-mark' + (receipt?.booking ? ' receipt-mark-booked' : '')} aria-hidden="true">
        <Icon name="flag" />
        {receipt?.booking && <><span className="receipt-cup" /><span className="receipt-ball" /></>}
      </div>
      <h2 id="modal-title" tabIndex="-1" ref={receiptTitle}>{receipt?.booking ? <>Discussion <em>booked.</em></> : <>Enquiry <em>received.</em></>}</h2>
      <p role="status">The academy has your lesson preferences and contact details.</p>
      <p className="receipt">Enquiry reference <strong>{receipt?.enquiryReference ?? reference}</strong></p>
      {receipt?.booking && <p className="booking-setup-note">{slotDate(receipt.booking.slot)} · {slotTime(receipt.booking.slot)} IST · Booking reference {receipt.booking.reference}. {receipt.booking.googleCalendar ? 'A Google Calendar invitation is on its way.' : 'The academy will confirm this time with you directly.'}</p>}
      <button className="btn btn-dark" onClick={onClose}>Done</button></div> :
    <><h2 id="modal-title">{fromCaddie ? <>Review your <em>enquiry.</em></> : <>Plan your <em>lesson.</em></>}</h2>
      <p>{fromCaddie ? 'Check your details and send them to the academy when you’re ready.' : 'Tell us about your game and how to reach you.'}</p>
      <form onSubmit={submit}><fieldset disabled={busy}>
        <label htmlFor="visitor-name">Your name</label><input name="name" id="visitor-name" ref={nameInput} defaultValue={contact?.name} onChange={() => { if (error === 'Enter your name.') setError(''); }} autoComplete="name" required maxLength="80" placeholder="Full name" readOnly={Boolean(bookedDiscussion)} />
        <div className="contact-fields">
          <div><label htmlFor="visitor-email">Email address</label><input type="email" name="email" id="visitor-email" defaultValue={contact?.email} autoComplete="email" required maxLength="254" placeholder="you@example.com" readOnly={Boolean(bookedDiscussion)} /></div>
          <div><label htmlFor="visitor-phone">Phone number</label><input type="tel" name="phone" id="visitor-phone" defaultValue={contact?.phone} ref={phoneInput} autoComplete="tel" required maxLength="32" readOnly={Boolean(bookedDiscussion)}
            placeholder="+91 00000 00000" aria-invalid={invalidPhone || undefined} aria-describedby={invalidPhone ? 'enquiry-phone-error' : undefined}
            onChange={() => { if (invalidPhone) { setInvalidPhone(false); setError(''); } }} />
            {invalidPhone && <p className="form-error" id="enquiry-phone-error" role="alert">{error}</p>}</div>
        </div>
        <fieldset className="experience-fieldset">
          <legend>How would you describe your golf experience?</legend>
          {[
            ['new', 'I’m new to golf', 'I’m yet to play or just getting started'],
            ['beginner', 'I know the basics', 'I’ve had a few lessons or rounds'],
            ['improver', 'I play regularly', 'I’d like to improve consistency or scoring']
          ].map(([value, title, detail], index) => (
            <label className="experience-option" key={value}>
              <input ref={index === 0 ? experienceInput : undefined} type="radio" name="experience" value={value}
                defaultChecked={experience === value} required={index === 0} aria-invalid={invalidExperience || undefined}
                aria-describedby={invalidExperience && index === 0 ? 'enquiry-experience-error' : undefined}
                onChange={() => { if (invalidExperience) { setInvalidExperience(false); setError(''); } }} />
              <span><strong>{title}</strong><small>{detail}</small></span>
            </label>
          ))}
          {invalidExperience && <p className="form-error" id="enquiry-experience-error" role="alert">{error}</p>}
        </fieldset>
      {!fromCaddie && <fieldset className="discussion-fieldset">
          <legend>Would you like to book a free discussion?</legend>
          <label className="discussion-toggle"><input type="checkbox" name="requestDiscussion" checked={wantDiscussion}
            disabled={Boolean(bookedDiscussion)} onChange={event => {
              setWantDiscussion(event.target.checked);
              setError('');
              if (event.target.checked) void refreshSlots();
              else { availabilityRequest.current++; setSelectedSlot(null); }
            }} />
            <span>Show me available times <small className="optional-tag">Optional</small><small>30 minutes · 9 AM–5 PM IST</small></span></label>
          {wantDiscussion && <div className="discussion-availability">
            {availability.loading && <p role="status">Checking the academy calendar…</p>}
            {availability.error && <p role="alert" className="form-error">{availability.error} You can still send your enquiry.</p>}
            {availability.error && <button className="text-link" type="button" onClick={() => refreshSlots()}>Retry available times</button>}
            {!availability.loading && !availability.error && !slots.length && <p>{availability.connected
              ? 'No times are available in the next 30 days. Send the enquiry and the academy will follow up.'
              : 'Online calendar booking is not connected yet. Send the enquiry and the academy will arrange a time.'}</p>}
            {days.length > 0 && <>
              <label htmlFor="discussion-date">Available date</label>
              <select id="discussion-date" ref={dateInput} value={slotDay} disabled={Boolean(bookedDiscussion)} onChange={event => { setSlotDay(event.target.value); setSelectedSlot(null); setError(''); }}>
                {days.map(date => <option key={date} value={date}>{slotDate(slots.find(slot => slot.date === date))}</option>)}
              </select>
              <div className="discussion-times" role="group" aria-label="Available discussion times">
                {slots.filter(slot => slot.date === slotDay).map(slot => <button key={slot.id} type="button"
                  className={selectedSlot?.id === slot.id ? 'selected' : ''} aria-pressed={selectedSlot?.id === slot.id}
                  disabled={Boolean(bookedDiscussion)} onClick={() => { setSelectedSlot(slot); setError(''); }}>{slotTime(slot)}</button>)}
              </div>
              <p className="calendar-privacy">{availability.connected
                ? 'When you book, Google receives your name and email to create a private calendar event and send the invitation. Event titles and details are not read.'
                : 'This time is recorded with your enquiry. The academy will confirm it with you directly.'}</p>
            </>}
          </div>}
        </fieldset>}
        <label htmlFor="lesson-goal">What would you most like help with? <span>(optional)</span></label>
        <div className="form-select"><select name="goal" id="lesson-goal" defaultValue={goal}>
          <option value="">Choose a focus</option>
          <option value="start">Getting started</option>
          <option value="swing">Full swing</option>
          <option value="short-game">Short game and putting</option>
          <option value="course">Playing on the course</option>
          <option value="consistency">Consistency and scoring</option>
        </select><Icon name="down" /></div>
        <label htmlFor="lesson-program">Program</label><div className="form-select">
          <select name="programId" id="lesson-program" defaultValue={selected || ''}><option value="">Help me choose</option>
            {programs.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select><Icon name="down" /></div>
        <label htmlFor="lesson-note">Anything to add? <span>(optional)</span></label><textarea name="message" id="lesson-note" rows="3" maxLength="700" placeholder="Your experience, group size or preferred day" defaultValue={message} />
        {error && !invalidPhone && !invalidExperience && <p className="form-error" role="alert">{error}</p>}
        {bookedDiscussion && <p className="form-hint">Your discussion time is reserved. Keep these contact details unchanged while the enquiry is sent.</p>}
        <button type="submit" className="btn btn-dark" disabled={wantDiscussion && availability.loading}><Icon name={bookedDiscussion || (wantDiscussion && selectedSlot) ? 'calendar' : 'mail'} />{busy ? (bookedDiscussion ? 'Saving enquiry…' : 'Submitting…') : bookedDiscussion ? 'Confirm enquiry' : wantDiscussion && selectedSlot ? 'Book time and send enquiry' : 'Send lesson enquiry'}</button>
      </fieldset></form></>}
    <p className="phone">Oxford Golf Resort reception <a href="tel:+912067921000">+91 20 6792 1000</a></p>
  </div>;
}
