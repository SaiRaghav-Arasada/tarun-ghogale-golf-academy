import { useEffect, useRef, useState } from 'react';
import { Icon } from './Icons.jsx';
import { InstallApp } from './InstallApp.jsx';
import { publicPages } from '../../shared/public-pages.js';

const sections = [
  { path: '/#coach', label: 'About Me', icon: 'users' },
  { label: 'Book a Session', icon: 'calendar' },
  { ...publicPages.programs, icon: 'flag' },
  { ...publicPages.gallery, icon: 'layers' },
  { ...publicPages.contact, icon: 'mail' }
];

function Brand() {
  return <a className="brand" href="/" aria-label="Tarun Ghogale Golf Academy home">
    <img src="/emblem.svg" width="51" height="48" alt="" /><span><b>Tarun Ghogale</b><small>Golf Academy</small></span>
  </a>;
}
export function Header({ onEnquire, page }) {
  const [expanded, setExpanded] = useState(false);
  const toggle = useRef(null);
  useEffect(() => {
    if (!expanded) return;
    const desktop = window.matchMedia('(min-width: 841px)');
    const collapse = () => setExpanded(false);
    function handleEscape(event) {
      if (event.key === 'Escape') dismiss();
    }
    desktop.addEventListener('change', collapse);
    document.addEventListener('keydown', handleEscape);
    return () => {
      desktop.removeEventListener('change', collapse);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [expanded]);
  function dismiss() {
    setExpanded(false);
    toggle.current?.focus({ preventScroll: true });
  }
  return <header className="site-header" id="top"
    onBlur={event => { if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setExpanded(false); }}>
    <div className="wrap header-row">
      <button className="menu-toggle" type="button" ref={toggle} aria-expanded={expanded}
        aria-controls="main-nav" onClick={() => setExpanded(!expanded)}>
        <Icon name={expanded ? 'close' : 'menu'} />Menu
      </button>
      <Brand />
      {expanded && <div className="menu-shade" aria-hidden="true" onClick={dismiss} />}
      <nav id="main-nav" className="main-nav" aria-label="Main navigation">
        {sections.map(({ path, label, icon }) => {
          const content = <><Icon name={icon} /><span className="nav-label">{label}</span></>;
          return !path
            ? <button key={label} type="button" aria-label={label} onClick={event => {
                setExpanded(false);
                onEnquire(expanded ? toggle.current : event.currentTarget);
              }}>{content}</button>
            : <a key={path} href={path} aria-label={label} onClick={() => setExpanded(false)}
              aria-current={path === '/#coach' && page === 'home' ? 'location' : publicPages[page].path === path ? 'page' : undefined}>{content}</a>;
        })}
      </nav>
  </div></header>;
}
const heroPhotos = [
  { src: '/assets/hero.webp', alt: 'A golfer finishing a swing above a sunlit fairway' },
  { src: '/assets/academy-range.webp', alt: 'A practice mat and tripod overlooking the driving range and hills' }
];
const photoInterval = 6500;

function HeroPhoto({ photo, background, fade }) {
  const [loaded, setLoaded] = useState(false);
  const style = fade ? (loaded ? ' hero-image-reveal' : ' hero-image-loading') : '';
  return <img className={'hero-image' + style} src={photo.src} style={photo.focusX == null ? undefined : { objectPosition: photo.focusX + '% ' + photo.focusY + '%' }}
    alt={background ? '' : photo.alt} aria-hidden={background}
    fetchPriority={background || fade ? 'auto' : 'high'} onLoad={() => setLoaded(true)} />;
}

function HeroCarousel({ albumPhotos, blocked }) {
  const featured = albumPhotos.find(photo => photo.src === '/assets/academy-clinic.webp');
  const photos = [...new Map([heroPhotos[0], featured, heroPhotos[1], ...albumPhotos]
    .filter(Boolean).map(photo => [photo.src, photo])).values()];
  const [slide, setSlide] = useState({ index: 0, previous: null });
  const [playing, setPlaying] = useState(() => !matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [hovered, setHovered] = useState(false);
  const [onScreen, setOnScreen] = useState(false);
  const [tabVisible, setTabVisible] = useState(() => !document.hidden);
  const media = useRef(null);
  const photo = photos[slide.index];
  const previous = photos[slide.previous];
  const rotating = playing && !hovered && onScreen && tabVisible && !blocked;

  useEffect(() => {
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    function updateMotion(event) { if (event.matches) setPlaying(false); }
    function updateVisibility() { setTabVisible(!document.hidden); }
    const observer = new IntersectionObserver(([entry]) => setOnScreen(entry.intersectionRatio >= 0.25), { threshold: 0.25 });
    observer.observe(media.current);
    motion.addEventListener('change', updateMotion);
    document.addEventListener('visibilitychange', updateVisibility);
    return () => {
      observer.disconnect();
      motion.removeEventListener('change', updateMotion);
      document.removeEventListener('visibilitychange', updateVisibility);
    };
  }, []);

  useEffect(() => {
    if (!rotating) return;
    const timer = setTimeout(() => setSlide(current => ({
      index: (current.index + 1) % photos.length,
      previous: current.index
    })), photoInterval);
    return () => clearTimeout(timer);
  }, [rotating, slide.index, photos.length]);

  function step(amount) {
    setPlaying(false);
    setSlide(current => ({
      index: (current.index + amount + photos.length) % photos.length,
      previous: current.index
    }));
  }

  return <div className="hero-media" ref={media}
    onPointerEnter={event => { if (event.pointerType === 'mouse') setHovered(true); }}
    onPointerLeave={() => setHovered(false)}>
    {previous && <HeroPhoto key={previous.src} photo={previous} background />}
    <HeroPhoto key={photo.src} photo={photo} fade={Boolean(previous)} />
    <div className="photo-controls" role="group" aria-label="Academy photographs"
      onFocus={event => { if (event.target.matches(':focus-visible')) setPlaying(false); }}>
      <button type="button" aria-label={playing ? 'Pause slideshow' : 'Play slideshow'} onClick={() => setPlaying(value => !value)}>
        <Icon name={playing ? 'pause' : 'play'} />
      </button>
      <button type="button" aria-label="Previous photograph" onClick={() => step(-1)}><Icon name="prev" /></button>
      <button type="button" aria-label="Next photograph" onClick={() => step(1)}><Icon name="next" /></button>
      <span className="sr-only" aria-live={playing ? 'off' : 'polite'}>{photo.alt}</span>
    </div>
  </div>;
}

export function Hero({ onEnquire, albumPhotos, blocked }) {
  return (
    <section id="academy" className="hero" aria-labelledby="hero-title">
      <div className="wrap hero-inner">
        <div className="hero-copy">
          <h1 id="hero-title">Golf coaching<br />in <em>Pune.</em></h1>
          <p>Learn with Tarun Ghogale at Oxford Golf Resort. Coaching for first-time and returning golfers.</p>
          <button className="btn btn-lime hero-book" type="button" onClick={onEnquire}>Book a Session</button>
        </div>
        <HeroCarousel albumPhotos={albumPhotos} blocked={blocked} />
      </div>
    </section>
  );
}
export function Coach() {
  return <section className="coach-section section" id="coach" tabIndex={-1}><div className="wrap coach-grid">
    <div className="coach-figure"><img src="/assets/academy-coach.webp" alt="A coach demonstrates club position while a golfer sets up to hit a ball" loading="lazy" /></div>
    <div className="coach-copy"><div className="coach-intro"><span className="coach-portrait"><img src="/assets/tarun-profile.jpg"
      width="66" height="66" alt="Portrait of Tarun Ghogale" loading="lazy" /></span>
      <div><span className="eyebrow"><span className="eyeline" />About Me</span><h2>Tarun <em>Ghogale.</em></h2></div></div>
      <p>Tarun’s journey spans competitive amateur golf, international training and introducing new players to the sport. A former top-five ranked Indian amateur, he represented India abroad and led the Indian team in Pakistan in 2008.</p>
      <p>He trained with Dr. Jim Suttie in the United States and worked with Kel Llewellyn in Australia and Mark Gregson-Walters in Dubai. That background brings a broad perspective to the game, from the practice tee to decisions on the course.</p>
      <div className="coach-details"><div><span>Competitive background</span><b>Represented India internationally</b></div>
        <div><span>Coaching &amp; community</span><b>Led corporate golf clinics</b></div></div>
      <p>Beyond playing, Tarun’s career includes a Director of Golf appointment at Kharghar Valley Golf Club in 2021. In 2023, he led the coaching staff at a corporate clinic for around 80 golfers at Sunshine Acres, Kolhapur.</p>
      <div className="career-sources"><a href="https://www.ipi-india.com/pdf/newsletter/IPI-Magazine-August-2021-Golf.pdf" target="_blank" rel="noreferrer">Playing background · IPI, 2021</a><a href="https://www.ipi-india.com/pdf/newsletter/IPI-Magazine-May-2023-Golf.pdf" target="_blank" rel="noreferrer">Coaching feature · IPI, 2023</a></div>
      <div className="coach-actions">
        <a className="text-link" href="https://www.instagram.com/tarun_gone_golfing/" target="_blank" rel="noreferrer">Instagram</a>
        <a className="text-link" href="https://www.linkedin.com/in/tarun-ghogale-78874857/" target="_blank" rel="noreferrer">Connect on LinkedIn</a>
      </div>
    </div></div></section>;
}
const answers = [
  ['Do I need my own clubs?', 'Equipment is included in the beginner program. Wear comfortable clothes and trainers with good grip. If you already play, you can bring your clubs.'],
  ['Can a complete beginner join?', 'Yes. Golf Foundations covers setup, grip and your first swing. Small group lessons are another way to start with a friend.'],
  ['How long is a lesson?', 'Check the Programs page for lesson lengths. Ask about timings, range fees and packages when you enquire.'],
  ['How do I arrange a lesson?', 'Submit a lesson enquiry with your preferred program and contact details. Keep your reference while the academy reviews your request and confirms availability.']
];
export function Visit({ onEnquire }) {
  return <section className="section visit" id="visit" tabIndex={-1}><div className="wrap visit-grid">
    <div className="visit-copy">
      <h1 className="page-title">Contact <em>us.</em></h1><p className="venue-name"><Icon name="pin" />Oxford Golf Resort</p><p>Bavdhan, Pune, Maharashtra</p>
      <div className="contact-actions">
        <button className="text-link" type="button" onClick={onEnquire}>Send a coaching enquiry</button>
        <a className="text-link" href="https://www.google.com/maps/search/?api=1&query=Oxford+Golf+Resort+Bavdhan+Pune" target="_blank" rel="noreferrer">Get directions</a>
      </div></div>
    <div className="questions"><h3>Before your first lesson</h3>{answers.map(([q, a], i) =>
      <details key={q} open={i === 0 ? true : undefined}><summary>{q}<Icon name="plus" /></summary><p>{a}</p>
      </details>)}</div>
  </div></section>;
}
export function Footer() {
  return <footer><div className="wrap footer-row"><Brand /><span>Pune, Maharashtra, India</span><a href="/privacy">Privacy policy</a><a href="/admin">Staff sign in</a><InstallApp /><a href="#top">Back to top</a></div></footer>;
}
