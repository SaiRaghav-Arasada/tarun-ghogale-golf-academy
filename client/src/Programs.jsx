import { useState } from 'react';
import { Icon } from './Icons.jsx';

const lessonGoals = {
  foundations: 'Build a consistent swing',
  private: 'Work on a specific shot',
  group: 'Learn with friends'
};

const programPhotos = {
  foundations: { src: '/assets/academy-foundations.webp', alt: 'Two golfers practise their setup side by side at a covered practice bay' },
  private: { src: '/assets/academy-private.webp', alt: 'A coach crouches beside the ball as a golfer sets up on the practice mat' },
  group: { src: '/assets/academy-group.webp', alt: 'A group watches an instructor demonstrate a shot on the practice green' }
};

function ProgramPhoto({ program, loading }) {
  const photo = programPhotos[program.id] ?? { src: '/assets/' + program.id + '.jpg', alt: program.photoAlt };
  return <img src={photo.src} alt={photo.alt} loading={loading} />;
}

export function Programs({ programs, state, retry, onDetails }) {
  const [level, setLevel] = useState('all');
  const visible = programs.filter(p => level === 'all' || p.levels.includes(level));
  return <section id="programs" tabIndex={-1} className="section programs" aria-labelledby="program-title"><div className="wrap">
    <div className="section-heading program-heading">
      <div><h1 className="page-title" id="program-title">Coaching <em>programs.</em></h1></div>
      <label className="filter-label">Playing level
        <span className="filter-select"><Icon name="layers" /><select value={level} onChange={e => setLevel(e.target.value)}>
          <option value="all">All levels</option><option value="beginner">Beginner</option><option value="improver">Improver</option>
        </select><span className="select-chevron"><Icon name="down" /></span></span>
      </label>
    </div>
    {state === 'loading' && <p role="status">Loading coaching programs…</p>}
    {state === 'error' && <p role="alert">The program list couldn’t load. <button className="text-link" onClick={retry}>Try again</button></p>}
    <div className="cards">{visible.map(p => <article key={p.id} className="card"><button className="card-hit" aria-label={'View ' + p.name + ' details'} onClick={() => onDetails(p)}>
      <span className="card-img"><ProgramPhoto program={p} loading="lazy" /><span className="badge">{p.badge}</span></span>
      <span className="card-copy">
        {lessonGoals[p.id] && <span className="lesson-goal">{lessonGoals[p.id]}</span>}
        <span className="card-title">{p.name}</span>
        <span className="card-desc">{p.description}</span>
        <span className="card-bottom"><span><Icon name={p.icon} />{p.format}{p.duration ? ' · ' + p.duration + ' min' : ''}</span><span className="card-details-label">Lesson details</span></span>
      </span>
    </button></article>)}</div>
    {state === 'ready' && <p className="sr-only" role="status">{visible.length} programs shown.</p>}
  </div></section>;
}
export function ProgramDetail({ program, onEnquire, onClose }) {
  return <><div className="detail-image"><ProgramPhoto program={program} />
    <button className="close-dialog" aria-label="Close program details" onClick={onClose}><Icon name="close" /></button></div>
    <div className="dialog-body"><span className="eyebrow">{program.badge}</span><h2 id="modal-title">{program.name}</h2>
      <p>{program.introduction}</p>{program.duration && <p>Duration {program.duration} minutes</p>}<h3>What you’ll work on</h3><ul>{program.topics.map(t => <li key={t}>{t}</li>)}</ul>
      <button className="btn btn-dark" onClick={() => onEnquire(program.id)}><Icon name="calendar" />Enquire about this program</button></div></>;
}
