import { experiences, focuses, programChoices, parties, caddieTextLimit } from '../shared/enquiry.js';
import { json } from './responses.mjs';

const intents = ['fees', 'availability', 'options', 'browse', 'review', 'join'];
const options = {
  experience: experiences.map(([id]) => id),
  goal: focuses.map(([id]) => id),
  program: programChoices.map(([id]) => id),
  party: parties.map(([id]) => id)
};
const contactFields = ['name', 'email', 'phone'];
const questions = ['experience', 'goal', 'party', 'interest', ...contactFields];
const digitSets = ['٠١٢٣٤٥٦٧٨٩', '۰۱۲۳۴۵۶۷۸۹', '०१२३४५६७८९', '০১২৩৪৫৬৭৮৯', '੦੧੨੩੪੫੬੭੮੯',
  '૦૧૨૩૪૫૬૭૮૯', '୦୧୨୩୪୫୬୭୮୯', '௦௧௨௩௪௫௬௭௮௯', '౦౧౨౩౪౫౬౭౮౯', '೦೧೨೩೪೫೬೭೮೯',
  '൦൧൨൩൪൫൬൭൮൯', '๐๑๒๓๔๕๖๗๘๙'];
const digitValues = new Map(digitSets.flatMap(set => Array.from(set, (digit, value) => [digit, String(value)])));

function cleanPreferences(value) {
  return Object.fromEntries(Object.entries(options).filter(([key, allowed]) => allowed.includes(value?.[key]))
    .map(([key]) => [key, value[key]]));
}

function cleanLanguage(value, fallback = 'en') {
  if (typeof value !== 'string' || value.length > 32) return fallback;
  try { return new Intl.Locale(value).baseName; }
  catch { return fallback; }
}

function contactDetails(result, message) {
  const normalized = message.toLowerCase();
  const supplied = (value, max) => typeof value === 'string' && value.trim().length <= max &&
    normalized.includes(value.trim().toLowerCase()) ? value.trim() : '';
  const name = supplied(result.name, 80);
  const email = supplied(result.email, 254);
  const [username, domain, extra] = email.split('@');
  const validEmail = username && domain?.includes('.') && extra === undefined && !email.includes(' ');
  const compactPhone = value => Array.from(value.normalize('NFKC'))
    .filter(character => !' ().-'.includes(character))
    .map(character => digitValues.get(character) ?? character).join('');
  const phone = typeof result.phone === 'string' ? compactPhone(result.phone.trim()) : '';
  const digits = phone.startsWith('+') ? phone.slice(1) : phone;
  const validPhone = digits.length >= 7 && digits.length <= 15 &&
    Array.from(digits).every(character => character >= '0' && character <= '9') && compactPhone(message).includes(phone);
  return { ...(name ? { name } : {}), ...(validEmail ? { email } : {}), ...(validPhone ? { phone } : {}) };
}

export function createCaddie(records, { project = process.env.ACADEMY_CADDIE_PROJECT, classify, now = Date.now } = {}) {
  let runtime;
  const model = classify ?? (project ? (text, draftContext) => {
    runtime ??= import('./caddie-agent.mjs').then(({ createEnquiryAgent }) => createEnquiryAgent({ project, options: { ...options, intent: intents } }));
    return runtime.then(agent => agent(text, draftContext));
  } : null);

  return async function caddie(request) {
    if (request.method !== 'POST') return json({ error: 'Use POST for lesson chat.' }, 405, { Allow: 'POST' });
    if (!request.headers.get('content-type')?.startsWith('application/json') ||
        request.headers.get('x-academy-client') !== 'web') return json({ error: 'Send the golf request from the website.' }, 415);
    const input = await request.json().catch(() => null);
    const text = typeof input?.text === 'string' ? input.text.trim() : '';
    if (!text || text.length > caddieTextLimit) return json({ error: 'Enter a message within ' + caddieTextLimit + ' characters.' }, 400);
    if (!model) return json({ preferences: null });
    const draftContext = {
      question: questions.includes(input.question) ? input.question : null,
      preferences: cleanPreferences(input.preferences),
      ...(input.browsing === true ? { browsing: true } : {}),
      ...(input.goalAsked === true ? { goalAsked: true } : {}),
      language: cleanLanguage(input.language),
      knownContact: Array.isArray(input.knownContact) ? contactFields.filter(field => input.knownContact.includes(field)) : []
    };
    const time = now();
    const month = new Date(time).toISOString().slice(0, 7);
    const minute = Math.floor(time / 60000);
    try {
      const allowed = await records.change('caddie-usage', 'limit', previous => {
        const requests = previous?.month === month ? previous.requests : 0;
        const burst = previous?.minute === minute ? previous.burst : 0;
        if (requests >= 1500 || burst >= 10) return { result: false };
        return { value: { month, minute, requests: requests + 1, burst: burst + 1 }, result: true };
      });
      if (!allowed) return json({ preferences: null });
      const result = await model(text, draftContext);
      if (!result) return json({ preferences: null });
      const contact = contactDetails(result, text);
      const note = typeof result.note === 'string' ? result.note.trim().slice(0, 400) : '';
      const language = cleanLanguage(result.language, draftContext.language);
      const translated = new Intl.Locale(language).language !== 'en';
      const reply = translated && typeof result.reply === 'string' ? result.reply.trim().slice(0, 480) : '';
      const reviewLabel = translated && typeof result.reviewLabel === 'string' ? result.reviewLabel.trim().slice(0, 70) : '';
      return json({ preferences: cleanPreferences(result), language,
        ...(intents.includes(result.intent) ? { intent: result.intent } : {}),
        ...(reply ? { reply } : {}),
        ...(reviewLabel ? { reviewLabel } : {}),
        ...(Object.keys(contact).length ? { contact } : {}),
        ...(note ? { note } : {}),
        ...(result.advice === 'getting_started' ? { advice: result.advice } : {}) });
    } catch {
      console.warn('Caddie model unavailable.');
      return json({ preferences: null });
    }
  };
}
