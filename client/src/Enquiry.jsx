import { useRef, useState } from 'react';
import { Icon } from './Icons.jsx';

export function Enquiry({ programs, selected, onClose }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [reference, setReference] = useState('');
  const request = useRef({});
  const inFlight = useRef(false);

  async function submit(event) {
    event.preventDefault();
    if (inFlight.current) return;
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    const body = JSON.stringify({ ...fields, programId: fields.programId || null });
    if (request.current.body !== body) request.current = { body, key: crypto.randomUUID() };
    inFlight.current = true;
    setBusy(true);
    setError('');
    try {
      const response = await fetch('/api/enquiries', {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'Idempotency-Key': request.current.key },
        body, signal: AbortSignal.timeout(15000)
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Please check your details.');
      setReference(result.reference);
    } catch (reason) {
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
    {reference ? <div role="status"><h2 id="modal-title">Enquiry <em>received.</em></h2>
      <p>Your request has been saved for the academy to review. Lesson times are confirmed separately.</p>
      <p className="receipt">Your reference <strong>{reference}</strong></p>
      <button className="btn btn-dark" onClick={onClose}>Done</button></div> :
    <><h2 id="modal-title">Plan your <em>lesson.</em></h2><p>Share your playing experience and preferred time with the academy.</p>
      <form onSubmit={submit}><fieldset disabled={busy}>
        <label htmlFor="visitor-name">Your name</label><input name="name" id="visitor-name" autoComplete="name" required maxLength="80" placeholder="Full name" />
        <label htmlFor="visitor-email">Email address</label><input type="email" name="email" id="visitor-email" autoComplete="email" required maxLength="254" placeholder="you@example.com" />
        <label htmlFor="lesson-program">Program</label><div className="form-select">
          <select name="programId" id="lesson-program" defaultValue={selected || ''}><option value="">Help me choose</option>
            {programs.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select><Icon name="down" /></div>
        <label htmlFor="lesson-note">Anything to add? <span>(optional)</span></label><textarea name="message" id="lesson-note" rows="3" maxLength="700" placeholder="Your experience, group size or preferred day" />
        {error && <p className="form-error" role="alert">{error}</p>}
        <button type="submit" className="btn btn-dark"><Icon name="mail" />{busy ? 'Submitting…' : 'Send lesson enquiry'}</button>
      </fieldset></form></>}
    <p className="phone">Oxford Golf Resort reception <a href="tel:+912067921000">+91 20 6792 1000</a></p>
  </div>;
}
