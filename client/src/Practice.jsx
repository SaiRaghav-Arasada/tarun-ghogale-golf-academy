import { useState } from 'react';
import { Icon } from './Icons.jsx';
import { playPutt, puttingHoles } from './putting.js';

const experienceChoices = [
  ['new', 'New to golf'],
  ['beginner', 'Know the basics'],
  ['improver', 'Play regularly']
];
const lessonChoices = [
  ['start', 'Feel ready to play'],
  ['swing', 'Improve my swing'],
  ['short-game', 'Sharpen my short game'],
  ['friends', 'Learn with friends']
];
const firstPractice = {
  foundations: 'Grip, setup and clean contact on your first shots.',
  private: 'Pick a shot you want to improve and work on it one-to-one.',
  group: 'Practise grip, setup and ball contact together.'
};

export function LessonFinder({ programs, onMatch }) {
  const [experience, setExperience] = useState('');
  const [interest, setInterest] = useState('');
  const programId = interest === 'friends' ? 'group'
    : interest === 'start' && experience !== 'improver' ? 'foundations' : 'private';
  const goalLabel = lessonChoices.find(([id]) => id === interest)?.[1];
  const match = experience && interest && programs.find(program => program.id === programId);
  return <section className="lesson-finder section" id="lesson-finder" aria-labelledby="finder-title">
    <div className="wrap finder-layout">
      <div className="practice-intro">
        <h2 id="finder-title">Find your <em>lesson.</em></h2>
        <p>Tell us a little about your game and we’ll suggest a place to start.</p>
        <a className="text-link" href="#programs">See all programs</a>
      </div>
      <div className="finder-card">
        <fieldset className="finder-options">
          <legend>How much have you played?</legend>
          {experienceChoices.map(([id, label]) => <label key={id}>
            <input type="radio" name="finder-experience" value={id} checked={experience === id}
              onChange={() => setExperience(id)} />{label}
          </label>)}
        </fieldset>
        <fieldset className="finder-options">
          <legend>What would you like to do?</legend>
          {lessonChoices.map(([id, label]) => <label key={id}>
            <input type="radio" name="finder-interest" value={id} checked={interest === id}
              onChange={() => setInterest(id)} />{label}
          </label>)}
        </fieldset>
        <p className="sr-only" role="status">{match ? 'Recommended lesson: ' + match.name : ''}</p>
        {match && <div className="finder-result">
          <h3 className="scorecard-heading"><Icon name="flag" /> Your lesson scorecard</h3>
          <dl className="lesson-scorecard">
            <div><dt>Your goal</dt><dd>{goalLabel}</dd></div>
            <div><dt>Recommended lesson</dt><dd>{match.name}</dd></div>
            <div><dt>What you’ll practise first</dt><dd>{firstPractice[match.id]}</dd></div>
          </dl>
          <button type="button" className="btn btn-dark"
            onClick={() => onMatch({ id: match.id, experience, goal: interest === 'friends' ? '' : interest })}>
            Enquire about this lesson <Icon name="next" />
          </button>
        </div>}
      </div>
    </div>
  </section>;
}

const startAim = 0;
const startPace = 55;

export function PuttingChallenge() {
  const [holeIndex, setHoleIndex] = useState(0);
  const [aim, setAim] = useState(startAim);
  const [pace, setPace] = useState(startPace);
  const [shot, setShot] = useState(null);
  const [strokes, setStrokes] = useState(0);
  const hole = puttingHoles[holeIndex];
  const finished = shot?.holed && holeIndex === puttingHoles.length - 1;
  const direction = aim === 0 ? 'Straight' : `${Math.abs(aim)}° ${aim < 0 ? 'left' : 'right'}`;

  function takePutt() {
    setShot(playPutt(hole, aim, pace));
    setStrokes(count => count + 1);
  }

  function advance() {
    setHoleIndex(finished ? 0 : holeIndex + 1);
    if (finished) setStrokes(0);
    setShot(null);
    setAim(startAim);
    setPace(startPace);
  }

  return <section className="putting section" id="putting" aria-labelledby="putting-title">
    <div className="wrap practice-layout">
      <div className="practice-intro">
        <h2 id="putting-title">Read the <em>green.</em></h2>
        <p>Try three putts on the practice green. Read the slope, pick your line and find the right pace.</p>
        <a className="text-link" href="#lesson-finder">Find a lesson for your game</a>
      </div>
      <div className="putting-card">
        <div className="putting-score"><span>Hole {holeIndex + 1} of {puttingHoles.length} · {hole.name}</span><span>{strokes} {strokes === 1 ? 'putt' : 'putts'}</span></div>
        <div className="putting-green" aria-hidden="true">
          <div className="putting-contour" />
          <span className="putting-cup" style={{ left: hole.x + '%', top: hole.y + '%' }} />
          <span className="putting-ball" key={strokes} data-shot={Boolean(shot)} data-holed={Boolean(shot?.holed)}
            style={shot ? { '--shot-x': shot.x + '%', '--shot-y': shot.y + '%' } : undefined} />
        </div>
        <p className="putting-tip">{hole.tip}</p>
        <div className="putting-controls">
          <label htmlFor="putt-aim">Aim <span>{direction}</span>
            <input id="putt-aim" type="range" min="-25" max="25" value={aim} disabled={shot?.holed}
              aria-valuetext={direction} onChange={event => setAim(Number(event.target.value))} />
          </label>
          <label htmlFor="putt-pace">Pace <span>{pace}%</span>
            <input id="putt-pace" type="range" min="15" max="100" value={pace} disabled={shot?.holed}
              aria-valuetext={pace + '%'} onChange={event => setPace(Number(event.target.value))} />
          </label>
        </div>
        <div className="putting-actions">
          <button type="button" className="btn btn-dark" onClick={shot?.holed ? advance : takePutt}>
            {finished ? 'Play again' : shot?.holed ? 'Next hole' : 'Putt'}
          </button>
          <p role="status">{finished ? `Round complete in ${strokes} putts.` : shot?.feedback ?? 'Adjust aim and pace, then putt.'}</p>
        </div>
      </div>
    </div>
  </section>;
}
