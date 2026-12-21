export function IconSet() {
  return (
<svg className="symbols" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <symbol id="i-calendar" viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7.5 3v4M16.5 3v4M3.5 10h17M8 14h2M14 14h2"/></symbol>
  <symbol id="i-pin" viewBox="0 0 24 24"><path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.7"/></symbol>
  <symbol id="i-flag" viewBox="0 0 24 24"><path d="M5 21V3c5-4 9 4 15 0v9c-6 4-10-4-15 0"/></symbol>
  <symbol id="i-layers" viewBox="0 0 24 24"><rect x="3.5" y="3.5" width="6" height="6" rx="1"/><rect x="14.5" y="3.5" width="6" height="6" rx="1"/><rect x="3.5" y="14.5" width="6" height="6" rx="1"/><rect x="14.5" y="14.5" width="6" height="6" rx="1"/></symbol>
  <symbol id="i-prev" viewBox="0 0 24 24"><path d="m14.5 5-7 7 7 7"/></symbol>
  <symbol id="i-next" viewBox="0 0 24 24"><path d="m9.5 5 7 7-7 7"/></symbol>
  <symbol id="i-send" viewBox="0 0 24 24"><path d="m3 11 18-8-8 18-2.1-7.9L3 11Zm7.9 2.1L21 3"/></symbol>
  <symbol id="i-play" viewBox="0 0 24 24"><path d="m9 5 10 7-10 7Z"/></symbol>
  <symbol id="i-pause" viewBox="0 0 24 24"><path d="M9 5v14m6-14v14"/></symbol>
  <symbol id="i-down" viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></symbol>
  <symbol id="i-plus" viewBox="0 0 24 24"><path d="M5 12h14M12 5v14"/></symbol>
  <symbol id="i-clock" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></symbol>
  <symbol id="i-close" viewBox="0 0 24 24"><path d="m6 6 12 12M18 6 6 18"/></symbol>
  <symbol id="i-menu" viewBox="0 0 24 24"><path d="M3 7h18M3 12h18M3 17h18"/></symbol>
  <symbol id="i-mail" viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3.5 6 8.5 7 8.5-7"/></symbol>
  <symbol id="i-users" viewBox="0 0 24 24"><circle cx="10" cy="8" r="3.4"/><path d="M3 20c0-4.6 2.8-7 7-7s7 2.4 7 7M16 5.5a3.3 3.3 0 0 1 0 6.4M19 14c1.6.8 2.5 2.6 2.5 5"/></symbol>
</svg>
  );
}

export function Icon({ name }) {
  return <svg className="icon" aria-hidden="true"><use href={"#i-" + name} /></svg>;
}
