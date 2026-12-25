import { parties, programChoices } from '../../shared/enquiry.js';

export const contactKeys = ['name', 'email', 'phone'];
const contactLabels = { name: 'name', email: 'email address', phone: 'phone number' };
const coaching = {
  start: 'getting comfortable with your first swings',
  swing: 'working on your full swing',
  'short-game': 'practising chipping and putting',
  course: 'working on your on-course play',
  consistency: 'building a more consistent game'
};

function lesson({ program, party, experience, goal }) {
  if (program) return program;
  if (party === 'pair' || party === 'trio') return 'group';
  if (party === 'group') return;
  if (experience === 'new' || goal === 'start') return 'foundations';
  if (goal || experience === 'improver') return 'private';
}

export function formDraft(draft) {
  const { experience, goal, party } = draft.preferences;
  const players = party && party !== 'solo' ? parties.find(([id]) => id === party)?.[1] : '';
  return { id: lesson(draft.preferences), experience, goal, contact: draft.contact,
    message: [players, ...draft.notes].filter(Boolean).join('\n').slice(0, 700) };
}

function recommendation(preferences) {
  const id = lesson(preferences);
  if (id === 'group') return 'Small Group Lessons let two or three golfers practise together and learn from each other’s shots.';
  if (id === 'foundations') return 'Golf Foundations starts with how to hold the club, set up and make solid contact.';
  if (id === 'private') return 'Private Coaching gives you one-to-one time for ' + (coaching[preferences.goal] || 'the shots you want to improve') + '.';
  return '';
}

const answers = {
  fees: 'The academy can confirm current fees for your preferred lesson. I’ll include your pricing question in the draft.',
  availability: 'The academy can check times after you send an enquiry. I can include your preferred day in the draft.',
  options: 'Golf Foundations covers your first swings. Private Coaching focuses on your own game. Small Group Lessons are for two or three golfers.',
  browse: 'You can explore the options here and decide later whether to send an enquiry.'
};

export function advanceDraft(draft, result) {
  const preferences = { ...draft.preferences, ...result.preferences };
  if (result.preferences.party && !result.preferences.program &&
      (preferences.party === 'solo') === (preferences.program === 'group')) {
    delete preferences.program;
  }
  const contact = { ...draft.contact, ...result.contact };
  const notes = [...draft.notes];
  if (result.note && !notes.includes(result.note)) notes.push(result.note);
  if (result.intent === 'fees' && !result.note && !notes.includes('Please confirm coaching fees.')) {
    notes.push('Please confirm coaching fees.');
  }
  const browsing = result.intent === 'browse' || Boolean(draft.browsing && !result.contact && result.intent !== 'join');
  const next = { preferences, contact, notes, browsing, goalAsked: draft.goalAsked || false };
  const missing = contactKeys.filter(key => !contact[key]);
  const noContact = missing.length === contactKeys.length;
  const review = result.intent === 'review';
  const information = ['fees', 'availability', 'options'].includes(result.intent);
  const parts = [];
  if (answers[result.intent]) parts.push(answers[result.intent]);
  if (result.advice === 'getting_started') parts.push('Try a relaxed grip, balanced posture and a few short putts.');
  const suggestion = recommendation(preferences);
  if (suggestion && result.intent !== 'options' && (suggestion !== recommendation(draft.preferences) || review)) {
    parts.push(suggestion);
  }
  let followUp = null;
  if (review) {
    parts.push('You can check and finish your details in the form before sending.');
  } else if (!browsing && !preferences.experience) {
    followUp = 'experience';
    parts.push(preferences.goal && preferences.goal !== 'start'
      ? 'To tailor the lesson to your game, how much golf have you played so far?'
      : 'How much golf have you played so far?');
  } else if (!browsing && result.advice === 'getting_started' && !preferences.party && !preferences.program &&
             noContact && result.intent !== 'join') {
    followUp = 'party';
    parts.push('Would you like to learn on your own or with someone else?');
  } else if (!browsing && !preferences.goal && !preferences.program && !next.goalAsked &&
             noContact && result.intent !== 'join' && !['pair', 'trio'].includes(preferences.party)) {
    followUp = 'goal';
    next.goalAsked = true;
    parts.push('What would you most like to work on? It’s fine to say you’re unsure.');
  } else if (!browsing && information && noContact) {
    followUp = 'interest';
    parts.push('Would you like to prepare an enquiry for the academy?');
  } else if (!browsing && missing.length) {
    followUp = missing[0];
    const fields = new Intl.ListFormat('en').format(missing.map(key => contactLabels[key]));
    parts.push('So the academy can follow up, could you share your ' + fields + '?' +
      (missing.length > 1 ? ' Send them together or one at a time.' : ''));
  } else if (!browsing) {
    const name = programChoices.find(([id]) => id === lesson(preferences))?.[1];
    parts.push('Your enquiry' + (name ? ' for ' + name : '') + ' is ready. Review and edit it before sending.');
  }
  if (!parts.length) parts.push('You can ask about lessons here or continue in the form whenever you’re ready.');
  return { next, followUp, reply: parts.join(' ') };
}
