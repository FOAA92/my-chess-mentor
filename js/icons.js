/* ==========================================================================
   DARK PRISM icon set, v2.0 (2026-12-07), LOCKED by Remy 2026-12-07: change only with his approval (v2.1 fix, v3.0 new look): 53 icons
   24 px grid, 1.6 stroke, rounded ends. Color comes from currentColor.
   Use: <svg class="i" viewBox="0 0 24 24" data-icon="search"></svg>  (filled on load)
     or uiIcon('search') in script. Add new icons here, in the same style.
   Groups: general from V1 (24), general new in V2 (15), FLOW (14).
   ========================================================================== */
(function () {
  const I = {
    search: '<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2"/>',
    home: '<path d="M4 11l8-6.5 8 6.5V20H4z"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M5.6 18.4l1.8-1.8M16.6 7.4l1.8-1.8"/>',
    info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5M12 8h.01"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>',
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    copy: '<rect x="8.5" y="8.5" width="11" height="11" rx="2"/><path d="M15.5 8.5V6a1.5 1.5 0 00-1.5-1.5H6A1.5 1.5 0 004.5 6v8A1.5 1.5 0 006 15.5h2.5"/>',
    link: '<path d="M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1 1M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1-1"/>',
    external: '<path d="M14 4.5h5.5V10M19.5 4.5L11 13M17 14v4.5a1 1 0 01-1 1H5.5a1 1 0 01-1-1V8a1 1 0 011-1H10"/>',
    lock: '<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V8a4 4 0 018 0v2.5"/>',
    expand: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
    grid: '<rect x="4" y="4" width="6.5" height="6.5" rx="1.2"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.2"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.2"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.2"/>',
    clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
    file: '<path d="M7 3.5h7l4.5 4.5v12a.5.5 0 01-.5.5H7a1 1 0 01-1-1v-15a1 1 0 011-1z"/><path d="M14 3.5V8h4.5"/>',
    folder: '<path d="M3.5 7.5a2 2 0 012-2h4l2 2.2h7a2 2 0 012 2v7.8a2 2 0 01-2 2h-13a2 2 0 01-2-2z"/>',
    inbox: '<path d="M4 13l2.5-7.5h11L20 13v5.5H4z"/><path d="M4 13h4.5l1.2 2.2h4.6l1.2-2.2H20"/>',
    eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>',
    play: '<path d="M8 5.5v13l10.5-6.5z"/>',
    flag: '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',
    bolt: '<path d="M13 3L5 13.5h6L10 21l8-10.5h-6z"/>',
    shield: '<path d="M12 3.5l7 3v5c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9v-5z"/><path d="M9 12l2 2 4-4"/>',
    wrench: '<path d="M14.5 6.5a4 4 0 015.2 5.2l-8.5 8.5a2 2 0 01-2.9-2.9z"/><path d="M14.5 6.5l2.5 2.5"/>',
    book: '<path d="M5 4.5h9.5a3 3 0 0 1 3 3V20H8a3 3 0 0 1-3-3z"/><path d="M5 17a3 3 0 0 1 3-3h9.5"/>',
    rocket: '<path d="M12 15l-3-3c1.5-4.5 4.5-7.5 10-8-.5 5.5-3.5 8.5-8 10z"/><path d="M9 12l-4 1 2-4h4M12 15l-1 4 4-2v-4"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    trash: '<path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13"/><path d="M10 11v5.5M14 11v5.5"/>',
    edit: '<path d="M4.5 19.5l1-4L16 5a2.1 2.1 0 013 3L8.5 18.5z"/><path d="M14 7l3 3"/>',
    chevron: '<path d="M9 5.5l6.5 6.5L9 18.5"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    more: '<circle cx="5.5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="18.5" cy="12" r="1"/>',
    bell: '<path d="M6 16.5V11a6 6 0 0112 0v5.5l1.5 2h-15z"/><path d="M10 20.5h4"/>',
    user: '<circle cx="12" cy="8.5" r="4"/><path d="M4.5 20.5c.8-4 3.8-6 7.5-6s6.7 2 7.5 6"/>',
    calendar: '<rect x="4" y="5.5" width="16" height="15" rx="2"/><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4"/>',
    download: '<path d="M12 4v11M7 10.5l5 5 5-5M5 20h14"/>',
    upload: '<path d="M12 16V5M7 9.5l5-5 5 5M5 20h14"/>',
    filter: '<path d="M4 5.5h16l-6 7.5v5.5l-4 2v-7.5z"/>',
    refresh: '<path d="M19.5 12a7.5 7.5 0 01-13.2 4.9M4.5 12a7.5 7.5 0 0113.2-4.9"/><path d="M18 3.5v4h-4M6 20.5v-4h4"/>',
    warn: '<path d="M12 4L21 19.5H3z"/><path d="M12 10v4.5M12 17h.01"/>',
    pillar: '<path d="M4 20h16M5 9.5h14M6.5 9.5V18M10 9.5V18M14 9.5V18M17.5 9.5V18M12 3.5L4.5 8h15z"/>',
    flask: '<path d="M9.5 3.5h5M10.5 3.5v5.2L5.3 18a1.5 1.5 0 001.3 2.2h10.8a1.5 1.5 0 001.3-2.2l-5.2-9.3V3.5"/><path d="M7.5 14h9"/>',
    box: '<path d="M3.5 7.5L12 3.5l8.5 4v9L12 20.5l-8.5-4z"/><path d="M3.5 7.5L12 11.5l8.5-4M12 11.5v9"/>',
    spark: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5L18 18M6 18l2.5-2.5M15.5 8.5L18 6"/>',
    kindling: '<path d="M5 19l14-6M5 13l14 6M12 4c1 2 3 3 3 5.5a3 3 0 01-6 0C9 7.5 11 6 12 4z"/>',
    ember: '<circle cx="12" cy="13" r="4"/><path d="M12 3v3M5.5 6.5l2 2M18.5 6.5l-2 2"/>',
    flame: '<path d="M12 3c1 3.5 5 5.5 5 10a5 5 0 01-10 0c0-2.2 1-3.6 2.2-4.8.3 1.6 1.2 2.6 2.3 2.8C11 8.8 11 6 12 3z"/>',
    cinder: '<path d="M4 18h16M7 18c0-3 2-4 5-4s5 1 5 4M9 10.5h.01M14 8.5h.01M12 6h.01"/>',
    anvil: '<path d="M4 8h12a4 4 0 01-4 4H9v3h6v4H6v-4h3v-3H6a2 2 0 01-2-2z"/>',
    snow: '<path d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9M9.5 4.5L12 7l2.5-2.5M9.5 19.5L12 17l2.5 2.5"/>',
    wave: '<path d="M3 12c2-3 4-3 6 0s4 3 6 0 4-3 6 0M3 17c2-3 4-3 6 0s4 3 6 0 4-3 6 0M3 7c2-3 4-3 6 0s4 3 6 0 4-3 6 0"/>',
    hex: '<path d="M12 2.5l8.2 4.75v9.5L12 21.5l-8.2-4.75v-9.5z"/><path d="M12 7.5l4 2.3v4.4l-4 2.3-4-2.3V9.8z"/>',
    gem: '<path d="M9 3.5l7 2.5 3 7-4.5 7.5h-6L5 14l2-7z"/><path d="M9 3.5L11 12l-6 2M11 12l5.5 8.5M11 12l5-6"/>',
    columns: '<path d="M4 20h16M5 9h14M12 4l8 5H4zM7 9v8M12 9v8M17 9v8"/>',
  };
  window.UI_ICONS = I;
  window.uiIcon = (name, cls = 'i') => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true">${I[name] || I.file}</svg>`;
  const fill = root => (root || document).querySelectorAll('svg[data-icon]').forEach(s => { s.innerHTML = I[s.dataset.icon] || I.file; });
  window.uiIconsFill = fill;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => fill()); else fill();
})();
