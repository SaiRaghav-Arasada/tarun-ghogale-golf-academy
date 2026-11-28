import { useEffect, useRef, useState } from 'react';
import { Icon } from './Icons.jsx';

const sections = [['academy', 'Academy'], ['programs', 'Programs'], ['coach', 'The coach'], ['visit', 'Visit us']];
export function Brand() {
  return <a className="brand" href="#academy" aria-label="Tarun Ghogale Golf Academy home">
    <img src="/emblem.svg" width="51" height="48" alt="" /><span><b>Tarun Ghogale</b><small>Golf Academy</small></span>
  </a>;
}
export function Header({ onEnquire }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [active, setActive] = useState('academy');
  const menuButton = useRef(null);
  const header = useRef(null);
  useEffect(() => {
    function update() {
      const current = sections.filter(([id]) => (document.getElementById(id)?.getBoundingClientRect().top ?? Infinity) <= window.innerHeight * 0.35);
      setActive(current.at(-1)?.[0] ?? 'academy');
    }
    update();
    window.addEventListener('scroll', update, { passive: true });
    return () => window.removeEventListener('scroll', update);
  }, []);
  useEffect(() => {
    if (!menuOpen) return;
    function closeOutside(e) { if (!header.current.contains(e.target)) setMenuOpen(false); }
    function escape(e) { if (e.key === 'Escape') { setMenuOpen(false); menuButton.current.focus(); } }
    document.addEventListener('pointerdown', closeOutside);
    document.addEventListener('keydown', escape);
    return () => { document.removeEventListener('pointerdown', closeOutside); document.removeEventListener('keydown', escape); };
  }, [menuOpen]);
  return <header className="site-header" id="top" ref={header}><div className="wrap header-row">
    <Brand />
    <nav id="main-nav" className={'main-nav' + (menuOpen ? ' open' : '')} aria-label="Main navigation">
      {sections.map(([id, label]) => <a key={id} href={'#' + id} aria-current={id === active ? 'location' : undefined}
        onClick={() => setMenuOpen(false)}>{label}</a>)}
    </nav>
    <div className="header-actions"><button className="btn btn-dark header-enquiry" onClick={() => { setMenuOpen(false); onEnquire(); }}>
      <Icon name="calendar" />Lesson enquiry</button>
      <button className="menu-button" ref={menuButton} aria-label={menuOpen ? 'Close navigation' : 'Open navigation'}
        aria-expanded={menuOpen} aria-controls="main-nav" onClick={() => setMenuOpen(!menuOpen)}><Icon name={menuOpen ? 'close' : 'menu'} /></button>
    </div>
  </div></header>;
}
const photos = [
  ['hero', 'A golfer finishing a swing above a sunlit fairway'],
  ['green', 'A flag on a green against the hills'],
  ['foundations', 'An iron beside a ball on the practice tee']
];
export function Hero() {
  const [index, setIndex] = useState(0);
  const [file, alt] = photos[index];
  const step = amount => setIndex(i => (i + amount + photos.length) % photos.length);
  return <section id="academy" className="hero" aria-labelledby="hero-title">
    <img className="hero-image" src={'/assets/' + file + '.jpg'} alt={alt} fetchPriority="high" />
    <div className="hero-shade" /><div className="wrap hero-inner"><div className="hero-copy">
      <span className="eyebrow hero-eyebrow"><span className="eyeline" />Pune, India</span>
      <h1 id="hero-title">Your best game<br /><em>starts here.</em></h1>
      <p>From your first swing to your next breakthrough.<br className="wide" /> Learn with Indian golfer Tarun Ghogale.</p>
      <div className="hero-actions"><a className="btn btn-lime" href="#programs"><Icon name="flag" />Explore programs</a>
        <a className="text-link light" href="#coach">Meet the coach</a></div>
    </div><div className="hero-foot"><a href="#visit" className="hero-location"><Icon name="pin" />Oxford Golf Resort, Pune</a>
      <div className="photo-controls" role="group" aria-label="Course photographs">
        <span className="photo-count" aria-hidden="true"><strong>{String(index + 1).padStart(2, '0')}</strong><span>/</span>03</span>
        <button aria-label="Previous photograph" onClick={() => step(-1)}><Icon name="prev" /></button>
        <button aria-label="Next photograph" onClick={() => step(1)}><Icon name="next" /></button>
        <span className="sr-only" aria-live="polite">{alt}</span>
      </div>
    </div></div>
  </section>;
}
export function Coach({ onEnquire }) {
  return <section className="coach-section section" id="coach"><div className="wrap coach-grid">
    <div className="coach-figure"><img src="/assets/green.jpg" alt="A putting green in the hills" loading="lazy" /></div>
    <div className="coach-copy"><div className="coach-intro"><img className="coach-portrait" src="/assets/tarun-profile.jpg"
      width="72" height="72" alt="Tarun Ghogale’s Instagram profile photograph" loading="lazy" />
      <div><span className="eyebrow"><span className="eyeline" />Your head coach</span><h2>Tarun <em>Ghogale.</em></h2></div></div>
      <p className="large-copy">A former Indian national amateur team golfer, Tarun brings international playing experience to the practice tee in Pune.</p>
      <p>Tarun led the Indian team in Pakistan in 2008 and trained with Jim Suttie in the United States. He later led coaching clinics in Maharashtra.</p>
      <div className="coach-details"><div><span>Playing background</span><b>Indian national team</b></div>
        <div><span>Teaching qualification</span><b>PGTAA Master Class A</b></div></div>
      <div className="coach-actions"><button className="btn btn-dark" onClick={onEnquire}><Icon name="calendar" />Enquire about a lesson</button>
        <a className="text-link" href="https://www.instagram.com/tarun_gone_golfing/" target="_blank" rel="noreferrer">Coach profile</a></div>
    </div></div></section>;
}
const answers = [
  ['Do I need my own clubs?', 'Equipment is included in the beginner program. Wear comfortable clothes and trainers with good grip. If you already play, you can bring your clubs.'],
  ['Can a complete beginner join?', 'Yes. Golf Foundations covers setup, grip and your first swing. Small group lessons are another way to start with a friend.'],
  ['How long is a lesson?', 'Beginner coaching sessions run for 45 minutes. Ask about available times, range fees and packages when you enquire.'],
  ['How do I arrange a lesson?', 'Submit a lesson enquiry with your preferred program and contact details. Keep your reference while the academy reviews your request and confirms availability.']
];
export function Visit({ onEnquire }) {
  return <section className="section visit" id="visit"><div className="wrap visit-grid">
    <div className="visit-copy"><span className="eyebrow"><span className="eyeline" />Visit the academy</span>
      <h2>See you on <br />the <em>range.</em></h2><p className="venue-name"><Icon name="pin" />Oxford Golf Resort</p><p>Bavdhan, Pune, Maharashtra</p>
      <a className="text-link" href="https://www.google.com/maps/search/?api=1&query=Oxford+Golf+Resort+Bavdhan+Pune" target="_blank" rel="noreferrer">Get directions</a></div>
    <div className="questions"><h3>Before your first lesson</h3>{answers.map(([q, a], i) =>
      <details key={q} open={i === 0 ? true : undefined}><summary>{q}<Icon name="plus" /></summary><p>{a}</p>
      {i === answers.length - 1 && <button className="text-link" onClick={onEnquire}>Make a lesson enquiry</button>}</details>)}</div>
  </div></section>;
}
export function Footer() {
  return <footer><div className="wrap footer-row"><Brand /><span>Pune, Maharashtra, India</span><a href="#top">Back to top</a></div></footer>;
}
