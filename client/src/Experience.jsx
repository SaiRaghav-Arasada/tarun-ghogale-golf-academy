import { useState } from 'react';
import { Icon } from './Icons.jsx';

export function LearningJourney({ onEnquire }) {
  return <section className="section journey" id="first-lesson" aria-labelledby="journey-title"><div className="wrap journey-grid">
    <div className="journey-intro">
      <h2 id="journey-title">How <em>coaching works.</em></h2>
      <p>Share your experience and goals when you enquire. Tarun can help you choose a starting point.</p>
      <button className="btn btn-lime" onClick={onEnquire}>Enquire about a lesson</button>
    </div>
    <div className="journey-steps">
      <article><h3>Choose a lesson</h3><p>Start with Golf Foundations, work on a specific shot in a private lesson, or learn with friends in a small group.</p></article>
      <article><h3>Practise with a purpose</h3><p>Build your grip, setup and contact, or work on your short game. Take a drill back to your next practice session.</p></article>
      <article><h3>Take it to the course</h3><p>Put your practice to use with club selection, course etiquette and the decisions you face during a round.</p></article>
    </div>
  </div></section>;
}
export function Album({ onPhoto, photos, albumStatus }) {
  const [category, setCategory] = useState('All moments');
  const visible = photos.filter(photo => category === 'All moments' || photo.category === category);
  return <section className="section album-section" id="album" tabIndex={-1} aria-labelledby="album-title"><div className="wrap">
    <div className="section-heading album-heading"><h1 className="page-title" id="album-title">Photo <em>gallery.</em></h1><p>Coaching sessions, group clinics and moments on the course.</p></div>
    <div className="album-filters" role="group" aria-label="Filter photo album">{['All moments', 'On the course', 'Coaching', 'Community'].map(label => <button key={label} className={'album-filter' + (category === label ? ' selected' : '')} aria-pressed={category === label} onClick={() => setCategory(label)}>{label}</button>)}<span role="status">{albumStatus === 'loading' ? 'Loading photos…' : albumStatus === 'error' ? 'Photos couldn’t load.' : visible.length + ' photographs'}</span></div>
    <div className="album-grid">
      {visible.map((photo, index) => (
        <figure key={photo.src} className="album-photo">
          <button className="album-open" onClick={() => onPhoto(visible, index)} aria-label={'Enlarge photo: ' + photo.title}>
            <img src={photo.src} style={photo.focusX == null ? undefined : { objectPosition: photo.focusX + '% ' + photo.focusY + '%' }} alt={photo.alt} loading="lazy" />
            <span className="album-enlarge" aria-hidden="true"><Icon name="plus" /></span>
          </button>
          <figcaption><h3>{photo.title}</h3>{photo.date && <span>{photo.date}</span>}</figcaption>
        </figure>
      ))}
    </div>
    <a className="text-link album-instagram" href="https://www.instagram.com/tarun_gone_golfing/" target="_blank" rel="noreferrer">Connect to see more moments on Instagram</a>
  </div></section>;
}
export function AlbumPhoto({ photos, index, onChange, onClose }) {
  const photo = photos[index];
  return (
    <div className="album-dialog" onKeyDown={event => {
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      if (event.key === 'ArrowLeft') onChange((index + photos.length - 1) % photos.length);
      if (event.key === 'ArrowRight') onChange((index + 1) % photos.length);
    }}>
      <button className="close-dialog" aria-label="Close photograph" onClick={onClose}><Icon name="close" /></button>
      <img className="album-full-photo" src={photo.src} alt={photo.alt} />
      <div className="dialog-body">
        {photo.date && <span className="eyebrow">{photo.date}</span>}
        <h2 id="modal-title" aria-live="polite">{photo.title}</h2>
        <p>{photo.description}</p>
        <div className="album-dialog-controls">
          <button className="text-link" onClick={() => onChange((index + photos.length - 1) % photos.length)}>Previous photo</button>
          {photo.post && <a className="text-link" href={'https://www.instagram.com/p/' + photo.post + '/'} target="_blank" rel="noreferrer">Original post</a>}
          <button className="text-link" onClick={() => onChange((index + 1) % photos.length)}>Next photo</button>
        </div>
      </div>
    </div>
  );
}
