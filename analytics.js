// Optional GitHub Pages analytics. Never forward document titles, URLs or application data.
(() => {
  'use strict';
  const website = 'f7c81587-9633-408d-a0c0-af7abefc1767';
  const hostname = 'northwoodscode.github.io';
  const base = '/resume/';
  const tag = 'resume';
  if (!website || location.origin !== 'https://' + hostname || !location.pathname.startsWith(base)) return;
  if (navigator.webdriver || navigator.globalPrivacyControl || navigator.doNotTrack === '1') return;
  if (window.umami || document.getElementById('northwoods-umami')) return;
  const page = location.pathname.slice(base.length);
  if (new URLSearchParams(location.search).get('plain') === '1') return;
  const titles = new Map([
    ['', 'Résumé'], ['index.html', 'Résumé'], ['proof-hub.html', 'Proof Hub'],
    ['resume-atlas.html', 'Atlas'], ['resume-signal.html', 'Signal'],
    ['resume-switchboard.html', 'Switchboard'], ['now.html', 'Now'],
  ]);
  if (!titles.has(page)) return;
  const title = titles.get(page);
  const url = page === 'index.html' ? base : location.pathname;
  function enabled() {
    try {
      return navigator.onLine && !localStorage.getItem('umami.disabled');
    } catch {
      return false;
    }
  }
  if (!enabled()) return;

  // Use explicit events, independent of router activity, page text and form contents.
  const script = document.createElement('script');
  script.id = 'northwoods-umami';
  script.src = base + 'umami/script.js';
  script.async = true;
  script.dataset.websiteId = website;
  script.dataset.autoTrack = 'false';
  script.dataset.excludeSearch = 'true';
  script.dataset.excludeHash = 'true';
  script.dataset.tag = tag;
  script.onload = () => {
    if (!window.umami) return;
    function send(name) {
      if (!enabled()) return;
      const fields = { website, hostname, url, title, tag, language: navigator.language,
        screen: screen.width + 'x' + screen.height };
      if (name) fields.name = name;
      // A blocked collector or storage failure must never affect the user action.
      Promise.resolve().then(() => window.umami.track(fields)).catch(() => {});
    }
    send();
    document.addEventListener('click', (event) => {
      const link = event.target instanceof Element && event.target.closest('a[href]');
      if (link && link.origin === location.origin && link.pathname === base + 'proof-hub.html') {
        send('proof-open');
      }
    }, true);
  };
  document.head.append(script);
})();
