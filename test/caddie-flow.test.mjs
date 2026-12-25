import test from 'node:test';
import assert from 'node:assert/strict';
import { advanceDraft, formDraft } from '../client/src/caddie-flow.js';

const empty = { contact: {}, preferences: {}, notes: [] };

test('Caddie explains a first lesson, asks about goals once and respects uncertainty', () => {
  const first = advanceDraft(empty, { preferences: { experience: 'new' } });
  assert.match(first.reply, /Golf Foundations/);
  assert.equal(first.followUp, 'goal');
  const second = advanceDraft(first.next, { preferences: {} });
  assert.equal(second.followUp, 'name');
  assert.doesNotMatch(second.reply, /Golf Foundations/);
  const third = advanceDraft(second.next, { preferences: {}, contact: { email: 'visitor@example.org' } });
  assert.doesNotMatch(third.reply, /email/);
  assert.match(third.reply, /name and phone number/);
  assert.equal(formDraft(third.next).id, 'foundations');
});

test('Caddie answers fee questions and respects browsing and review requests', () => {
  const info = advanceDraft(empty, { preferences: { experience: 'improver', goal: 'swing' }, intent: 'fees' });
  assert.match(info.reply, /fees/);
  assert.match(info.reply, /Private Coaching/);
  assert.match(formDraft(info.next).message, /fees/);
  for (const intent of ['browse', 'review']) {
    const turn = advanceDraft(info.next, { preferences: {}, intent });
    assert.equal(turn.followUp, null);
    assert.doesNotMatch(turn.reply, /email|phone|name/);
  }
});

test('Caddie preserves specific coaching details and updates a group recommendation on correction', () => {
  const pair = advanceDraft(empty, { preferences: { experience: 'beginner', party: 'pair', goal: 'short-game' }, note: 'Putting on Saturdays' });
  assert.equal(formDraft(pair.next).id, 'group');
  const solo = advanceDraft(pair.next, { preferences: { party: 'solo' }, note: 'Putting on Saturdays' });
  assert.equal(formDraft(solo.next).id, 'private');
  assert.equal(formDraft(solo.next).message, 'Putting on Saturdays');
  assert.match(solo.reply, /chipping and putting/);
});

test('Caddie accepts contact details in one turn and hands off an editable draft', () => {
  const contact = { name: 'Test Visitor', email: 'visitor@example.org', phone: '0000000000' };
  const turn = advanceDraft(empty, { preferences: { experience: 'new', program: 'private' }, contact, intent: 'join' });
  assert.equal(turn.followUp, null);
  assert.match(turn.reply, /ready/);
  assert.doesNotMatch(turn.reply, /0000000000|visitor@example.org/);
  assert.equal(formDraft(turn.next).id, 'private');
  assert.deepEqual(formDraft(turn.next).contact, contact);
});

test('Caddie retains browsing across messages and resumes on a request to join', () => {
  const first = advanceDraft(empty, { intent: 'browse', preferences: {} });
  const answer = advanceDraft(first.next, { intent: 'availability', preferences: { experience: 'new' } });
  assert.equal(answer.followUp, null);
  assert.doesNotMatch(answer.reply, /email|phone/);
  const proceed = advanceDraft(answer.next, { intent: 'join', preferences: {} });
  assert.equal(proceed.followUp, 'name');
  assert.equal(proceed.next.browsing, false);
});

test('Caddie keeps the party question in context for an own reply', () => {
  const start = advanceDraft(empty, { preferences: { experience: 'new', goal: 'start' }, advice: 'getting_started' });
  assert.equal(start.followUp, 'party');
  const own = advanceDraft(start.next, { preferences: { party: 'solo' } });
  assert.equal(own.followUp, 'name');
  assert.equal(formDraft(own.next).id, 'foundations');
});
