import { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { IconSet } from './Icons.jsx';
import { Header, Hero, Coach, Visit, Footer } from './Layout.jsx';
import { Programs, ProgramDetail } from './Programs.jsx';
import { LearningJourney, Album, AlbumPhoto } from './Experience.jsx';
import { Enquiry } from './Enquiry.jsx';
import { Caddie, CaddieLauncher } from './Caddie.jsx';
import { LessonFinder, PuttingChallenge } from './Practice.jsx';
import { academyRequest } from './api.js';
import { publicPageKey, publicPages } from '../../shared/public-pages.js';
import './styles.css';

function Modal({ onClose, children, view }) {
  const element = useRef(null);
  useEffect(() => {
    const dialog = element.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  useEffect(() => { element.current.scrollTop = 0; element.current.querySelector('button')?.focus(); }, [view]);
  const dialogClass = { album: 'photo-viewer', enquiry: 'enquiry-dialog', caddie: 'caddie-dialog' }[view];
  return <dialog className={dialogClass} aria-labelledby="modal-title" ref={element} onCancel={e => { e.preventDefault(); onClose(); }}
    onClick={e => {
      if (e.target !== element.current) return;
      const box = element.current.getBoundingClientRect();
      if (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom) onClose();
    }}>{children}</dialog>;
}
const previousSections = {
  '#programs': '/programs',
  '#lesson-finder': '/programs#lesson-finder',
  '#first-lesson': '/programs#first-lesson',
  '#why-golf': '/programs',
  '#putting': '/programs#putting',
  '#album': '/gallery',
  '#visit': '/contact'
};

function Academy({ page }) {
  const [programs, setPrograms] = useState([]);
  const [loadState, setLoadState] = useState('loading');
  const [attempt, setAttempt] = useState(0);
  const [album, setAlbum] = useState({ photos: [], status: 'loading' });
  const [modal, setModal] = useState(null);
  const launcher = useRef(null);
  const initialHash = useRef(location.hash);
  useEffect(() => {
    if (page !== 'home' && page !== 'gallery') return;
    let active = true;
    academyRequest('album').then(({ photos }) => {
      if (active) setAlbum({ photos, status: 'ready' });
    }).catch(() => {
      if (active) setAlbum({ photos: [], status: 'error' });
    });
    return () => { active = false; };
  }, [page]);
  useEffect(() => {
    const abort = new AbortController();
    setLoadState('loading');
    async function load() {
      try {
        const signal = AbortSignal.any([abort.signal, AbortSignal.timeout(10000)]);
        const r = await fetch('/api/programs', { signal });
        if (!r.ok) throw new Error();
        setPrograms((await r.json()).programs);
        setLoadState('ready');
      } catch { if (!abort.signal.aborted) setLoadState('error'); }
    }
    load();
    return () => abort.abort();
  }, [attempt]);
  useEffect(() => {
    if (loadState === 'loading' || !initialHash.current) return;
    const hash = initialHash.current;
    initialHash.current = '';
    if (location.hash === hash) {
      document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: 'instant' });
    }
  }, [loadState]);
  function open(next, returnFocus) { if (!modal) launcher.current = returnFocus ?? document.activeElement; setModal(next); }
  function close() { setModal(null); requestAnimationFrame(() => launcher.current?.focus({ preventScroll: true })); }
  const enquiry = target => open({ view: 'enquiry' }, target instanceof HTMLElement ? target : undefined);
  return <><IconSet /><a className="skip" href="#main-content">Skip to main content</a>
    <Header onEnquire={enquiry} page={page} />
    <main className="academy-main" id="main-content" tabIndex={-1}>
      {page === 'home' && <>
        <Hero onEnquire={enquiry} albumPhotos={album.photos} blocked={Boolean(modal)} />
        <Coach />
      </>}
      {page === 'programs' && <>
        <Programs programs={programs} state={loadState} retry={() => setAttempt(n => n + 1)}
          onDetails={program => open({ view: 'program', program })} />
        <LessonFinder programs={programs} onMatch={answers => open({ view: 'enquiry', ...answers })} />
        <LearningJourney onEnquire={enquiry} /><PuttingChallenge />
      </>}
      {page === 'gallery' && <Album photos={album.photos} albumStatus={album.status}
        onPhoto={(photos, index) => open({ view: 'album', photos, index })} />}
      {page === 'contact' && <Visit onEnquire={enquiry} />}
    </main>
    <Footer />
    <CaddieLauncher onOpen={event => open({ view: 'caddie' }, event.currentTarget)} />
    {modal && <Modal onClose={close} view={modal.view}>{modal.view === 'album' ? <AlbumPhoto photos={modal.photos} index={modal.index} onChange={index => open({ ...modal, index })} onClose={close} /> : modal.view === 'program'
      ? <ProgramDetail program={modal.program} onEnquire={id => open({ view:'enquiry', id })} onClose={close} />
      : modal.view === 'caddie' ? <Caddie onReview={answers => open({ view: 'enquiry', ...answers, fromCaddie: true })} onClose={close} />
      : <Enquiry programs={programs} selected={modal.id} experience={modal.experience} goal={modal.goal}
        message={modal.message} contact={modal.contact} fromCaddie={modal.fromCaddie} onClose={close} />}</Modal>}
  </>;
}
const isHome = location.pathname === '/' || location.pathname === '/index.html';
const previousPage = isHome && previousSections[location.hash];
const page = publicPageKey(location.pathname) ?? 'home';
if (previousPage) {
  const destination = new URL(previousPage, location.origin);
  destination.search = location.search;
  location.replace(destination.href);
} else {
  document.title = publicPages[page].title;
  createRoot(document.getElementById('root')).render(<Academy page={page} />);
}
