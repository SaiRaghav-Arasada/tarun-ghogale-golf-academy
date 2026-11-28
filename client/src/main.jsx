import { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { IconSet } from './Icons.jsx';
import { Header, Hero, Coach, Visit, Footer } from './Layout.jsx';
import { Programs, ProgramDetail } from './Programs.jsx';
import { Enquiry } from './Enquiry.jsx';
import './styles.css';

function Modal({ onClose, children, view }) {
  const element = useRef(null);
  useEffect(() => {
    const dialog = element.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  useEffect(() => { element.current.scrollTop = 0; element.current.querySelector('button')?.focus(); }, [view]);
  return <dialog aria-labelledby="modal-title" ref={element} onCancel={e => { e.preventDefault(); onClose(); }}
    onClick={e => {
      if (e.target !== element.current) return;
      const box = element.current.getBoundingClientRect();
      if (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom) onClose();
    }}>{children}</dialog>;
}
function Academy() {
  const [programs, setPrograms] = useState([]);
  const [loadState, setLoadState] = useState('loading');
  const [attempt, setAttempt] = useState(0);
  const [modal, setModal] = useState(null);
  const launcher = useRef(null);
  useEffect(() => {
    const abort = new AbortController();
    setLoadState('loading');
    async function load() {
      try {
        const r = await fetch('/api/programs', { signal: abort.signal });
        if (!r.ok) throw new Error();
        setPrograms((await r.json()).programs);
        setLoadState('ready');
      } catch { if (!abort.signal.aborted) setLoadState('error'); }
    }
    load();
    return () => abort.abort();
  }, [attempt]);
  function open(next) { if (!modal) launcher.current = document.activeElement; setModal(next); }
  function close() { setModal(null); requestAnimationFrame(() => launcher.current?.focus({ preventScroll: true })); }
  const enquiry = () => open({ view: 'enquiry' });
  return <><IconSet /><a className="skip" href="#programs">Skip to programs</a><Header onEnquire={enquiry} />
    <main><Hero /><Programs programs={programs} state={loadState} retry={() => setAttempt(n => n + 1)}
      onDetails={program => open({ view: 'program', program })} />
      <Coach onEnquire={enquiry} /><Visit onEnquire={enquiry} /></main><Footer />
    {modal && <Modal onClose={close} view={modal.view}>{modal.view === 'program'
      ? <ProgramDetail program={modal.program} onEnquire={id => open({ view:'enquiry', id })} onClose={close} />
      : <Enquiry programs={programs} selected={modal.id} onClose={close} />}</Modal>}
  </>;
}
createRoot(document.getElementById('root')).render(<Academy />);
