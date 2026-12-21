import { useEffect, useState } from 'react';

export function InstallApp() {
  const [installed, setInstalled] = useState(() =>
    matchMedia('(display-mode: standalone)').matches || navigator.standalone === true);
  const [prompt, setPrompt] = useState(null);

  useEffect(() => {
    function rememberPrompt(event) {
      event.preventDefault();
      setPrompt(event);
    }
    function appInstalled() {
      setPrompt(null);
      setInstalled(true);
    }
    window.addEventListener('beforeinstallprompt', rememberPrompt);
    window.addEventListener('appinstalled', appInstalled);
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/service-worker.js').catch(() => {});
    }
    return () => {
      window.removeEventListener('beforeinstallprompt', rememberPrompt);
      window.removeEventListener('appinstalled', appInstalled);
    };
  }, []);

  async function install() {
    setPrompt(null);
    try {
      const { outcome } = await prompt.prompt();
      if (outcome === 'accepted') setInstalled(true);
    } catch {
      // Keep the browser menu instructions available if the prompt expires.
    }
  }

  if (installed) return null;
  return <details className="install-app">
    <summary>Install web app</summary>
    <div className="install-app-help">
      {prompt && <button className="btn btn-dark" type="button" onClick={install}>Install Tarun Golf</button>}
      <p><strong>iPhone or iPad</strong> Open in Safari, tap Share, then Add to Home Screen. Enable Open as Web App if shown.</p>
      <p><strong>Android or desktop</strong> Use your browser’s Install app or Add to Home screen option. On a Mac, Safari offers File → Add to Dock.</p>
    </div>
  </details>;
}
