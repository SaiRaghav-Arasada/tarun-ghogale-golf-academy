import { useEffect, useRef, useState } from 'react';
import { Icon } from './Icons.jsx';
import { academyRequest } from './api.js';
import { caddieTextLimit } from '../../shared/enquiry.js';
import { advanceDraft, contactKeys, formDraft } from './caddie-flow.js';
import './caddie.css';

const greeting = 'Hi, I’m the Caddie. New to golf or working on a particular shot? Tell me what you’d like to learn and I’ll suggest a lesson.';
const typedLimit = 8;

export function CaddieLauncher({ onOpen }) {
  return <button className="caddie-launcher" type="button" onClick={onOpen} aria-haspopup="dialog" aria-label="Ask the Caddie">
    <img src="/golf-cursor.svg" width="34" height="34" alt="" /><span className="caddie-launcher-label">Ask the Caddie</span><span className="caddie-launcher-short" aria-hidden="true">Caddie</span>
  </button>;
}

export function Caddie({ onReview, onClose }) {
  const [draft, setDraft] = useState({ contact: {}, preferences: {}, notes: [] });
  const [messages, setMessages] = useState([{ from: 'caddie', text: greeting }]);
  const [question, setQuestion] = useState(null);
  const [text, setText] = useState('');
  const [language, setLanguage] = useState('en');
  const [reviewLabel, setReviewLabel] = useState('Review enquiry');
  const [busy, setBusy] = useState(false);
  const transcript = useRef(null);
  const typedRequests = useRef(0);
  const ready = draft.preferences.experience && contactKeys.every(key => draft.contact[key]);

  useEffect(() => {
    transcript.current.scrollTop = transcript.current.scrollHeight;
  }, [messages, busy]);

  async function send(event) {
    event.preventDefault();
    const prompt = text.trim();
    if (!prompt || busy) return;
    setMessages(current => [...current, { from: 'visitor', text: prompt }]);
    setText('');
    setBusy(true);
    let result;
    if (typedRequests.current < typedLimit) {
      typedRequests.current++;
      try {
        result = await academyRequest('caddie', { text: prompt, question, language, goalAsked: draft.goalAsked, browsing: draft.browsing,
          preferences: draft.preferences,
          knownContact: contactKeys.filter(key => draft.contact[key]) });
      } catch { result = null; }
    }
    setBusy(false);
    if (!result?.preferences) {
      setMessages(current => [...current, { from: 'caddie',
        text: typedRequests.current >= typedLimit
          ? 'You can finish and send your enquiry using the form below.'
          : 'I couldn’t read that message just now. Try again or continue in the enquiry form.' }]);
      return;
    }
    if (result.language) {
      setLanguage(result.language);
      if (result.reviewLabel || result.language !== language) setReviewLabel(result.reviewLabel || 'Review enquiry');
    }
    const { next, followUp, reply } = advanceDraft(draft, result);
    setDraft(next);
    setQuestion(followUp);
    setMessages(current => [...current, { from: 'caddie', text: result.reply || reply, language: result.reply ? result.language : undefined }]);
  }

  return <section className="caddie">
    <header className="caddie-header">
      <span className="caddie-ball"><img src="/golf-cursor.svg" width="26" height="26" alt="" /></span>
      <h2 id="modal-title">Ask the Caddie</h2>
      <button className="close-dialog" type="button" aria-label="Close" onClick={onClose}><Icon name="close" /></button>
    </header>
    <div className="caddie-transcript" ref={transcript} tabIndex="0" role="log" aria-label="Caddie conversation">
      {messages.map(({ from, text: message, language: messageLanguage }, index) =>
        <div className={'caddie-turn caddie-' + from} key={index}>
          <p className="caddie-bubble" lang={messageLanguage} dir="auto"><span className="sr-only" dir="ltr">{from === 'visitor' ? 'You. ' : 'Caddie. '}</span>{message}</p>
        </div>)}
      {busy && <p className="caddie-thinking" role="status">Caddie is typing…</p>}
      {!busy && messages.length > 1 && <button className="caddie-review" type="button"
        lang={ready ? language : undefined} dir="auto" onClick={() => onReview(formDraft(draft))}>
        <Icon name="flag" />{ready ? reviewLabel : 'Continue in enquiry form'}
        <Icon name="next" />
      </button>}
    </div>
    <div className="caddie-controls">
      <form className="caddie-entry" onSubmit={send}>
        <div>
          <input aria-label="Message the Caddie" aria-describedby="caddie-privacy" type="text" dir="auto" maxLength={caddieTextLimit}
            value={text} onChange={event => setText(event.target.value)} placeholder="Type your message…" />
          <button className="btn btn-dark" type="submit" aria-label="Send message" disabled={!text.trim() || busy}><Icon name="send" /></button>
        </div>
        <small id="caddie-privacy"><a href="/privacy.html#caddie" target="_blank" rel="noopener">Privacy</a></small>
      </form>
    </div>
  </section>;
}
