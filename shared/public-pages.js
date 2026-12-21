export const publicPages = {
  home: {
    path: '/', file: 'index.html',
    title: 'Tarun Ghogale Golf Academy | Coaching in Pune',
    description: 'Explore golf coaching with Tarun Ghogale at Oxford Golf Resort in Pune.'
  },
  programs: {
    path: '/programs', file: 'programs.html', label: 'Programs',
    title: 'Coaching Programs | Tarun Ghogale Golf Academy',
    description: 'Explore golf lessons for beginners, private coaching and small groups in Pune.'
  },
  gallery: {
    path: '/gallery', file: 'gallery.html', label: 'Gallery',
    title: 'Gallery | Tarun Ghogale Golf Academy',
    description: 'Browse photos from golf lessons, group clinics and practice sessions.'
  },
  contact: {
    path: '/contact', file: 'contact.html', label: 'Contact Us',
    title: 'Contact Us | Tarun Ghogale Golf Academy',
    description: 'Ask about golf coaching and find directions to Oxford Golf Resort in Pune.'
  }
};

export function publicPageKey(path) {
  const normalized = path.endsWith('/') && path !== '/' ? path.slice(0, -1) : path;
  return Object.keys(publicPages).find(key => publicPages[key].path === normalized);
}
