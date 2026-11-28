import { useState } from 'react';
import { Icon } from './Icons.jsx';

export function Programs({ programs, state, retry, onDetails }) {
  const [level, setLevel] = useState('all');
  const visible = programs.filter(p => level === 'all' || p.levels.includes(level));
  return <section id="programs" className="section programs" aria-labelledby="program-title"><div className="wrap">
    <div className="section-heading"><div><span className="eyebrow"><span className="eyeline" />Train with us</span>
      <h2 id="program-title">Coaching <em>programs.</em></h2></div>
      <div className="filter-select"><Icon name="layers" /><select aria-label="Filter programs by playing level" value={level} onChange={e => setLevel(e.target.value)}>
        <option value="all">All levels</option><option value="beginner">Beginner</option><option value="improver">Improver</option>
      </select><span className="select-chevron"><Icon name="down" /></span></div></div>
    {state === 'loading' && <p role="status">Loading coaching programs…</p>}
    {state === 'error' && <p role="alert">The program list couldn’t load. <button className="text-link" onClick={retry}>Try again</button></p>}
    <div className="cards">{visible.map(p => <article key={p.id} className="card"><button className="card-hit" aria-label={'View ' + p.name + ' details'} onClick={() => onDetails(p)}>
      <span className="card-img"><img src={'/assets/' + p.id + '.jpg'} alt={p.photoAlt} /><span className="badge">{p.badge}</span></span>
      <span className="card-copy"><span className="card-title">{p.name}</span><span className="card-desc">{p.description}</span>
        <span className="card-bottom"><span><Icon name={p.icon} />{p.format}</span><span className="round-plus"><Icon name="plus" /></span></span></span>
    </button></article>)}</div>
    {state === 'ready' && <p className="sr-only" role="status">{visible.length} programs shown.</p>}
  </div></section>;
}
export function ProgramDetail({ program, onEnquire, onClose }) {
  return <><div className="detail-image"><img src={'/assets/' + program.id + '.jpg'} alt="" />
    <button className="close-dialog" aria-label="Close program details" onClick={onClose}><Icon name="close" /></button></div>
    <div className="dialog-body"><span className="eyebrow">{program.badge}</span><h2 id="modal-title">{program.name}</h2>
      <p>{program.introduction}</p><h3>What you’ll work on</h3><ul>{program.topics.map(t => <li key={t}>{t}</li>)}</ul>
      <button className="btn btn-dark" onClick={() => onEnquire(program.id)}><Icon name="calendar" />Enquire about this program</button></div></>;
}
