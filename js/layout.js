// My Chess Mentor: windows around the board (Remy 2026-12-17: board in the centre, information on both sides, windows
// you can move, close and open again, like Chessmaster's Windows menu and ChessBase's panes).
// On wide screens (1280 px and more) every card of the open section becomes a window in the left or right dock, with a
// title bar: move to the other side, fold, close. Drag a title bar to the other dock or between windows. The Windows
// button in the page header lists the section's windows (show or hide) and the layouts. Saved per section and profile
// in localStorage mcm.layout.v1. The cards stay inside their section element, so every click handler keeps working.
const KEY = 'mcm.layout.v1';
const read = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { return {}; } };
const write = (s) => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* not saved */ } };
let L = read(), busy = false, MO = null;
const scrolls = {};   // dock scroll positions per section, kept across re-renders
const slug = (t) => t.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'panel';

function titleOf(card) {
  const t = card.dataset.winTitle || (card.querySelector('.p-micro') || card.querySelector('h2,h3') || {}).textContent || 'Panel';
  return t.split('·')[0].trim().replace(/\s+/g, ' ').slice(0, 48);
}
function conf(sec) { return (L[sec] ||= { w: {} }); }

// Re-arrange one section after it has rendered. Safe to call often.
export function arrange(section) {
  if (!section || busy) return; busy = true;
  try {
    const sec = section.id.replace(/^s-/, ''), C = conf(sec);
    const active = document.activeElement, selS = active && active.selectionStart, selE = active && active.selectionEnd;
    const old = [...section.querySelectorAll(':scope > .dock')];
    const items = old.length ? old.flatMap((d) => [...d.children]).concat([...section.children].filter((c) => !c.classList.contains('dock'))) : [...section.children];
    old.forEach((d) => d.remove());
    const dl = document.createElement('div'), dr = document.createElement('div');
    dl.className = 'dock dock-l'; dr.className = 'dock dock-r';
    const seen = {}; let n = 0;
    let prev = null; const lead = [];
    items.forEach((el) => {
      // content that is not a window travels with the window before it (or sits on top of the right dock)
      if (!el.classList || !el.classList.contains('card') || el.dataset.nowin != null) { if (el.classList && (el.classList.contains('p-tabs') || el.classList.contains('steps'))) lead.push(el); else if (prev) (prev._tail ||= []).push(el); else lead.push(el); return; }
      prev = el; el._tail = [];
      const t = titleOf(el), base = slug(t), k = seen[base] ? `${base}-${++seen[base]}` : ((seen[base] = 1), base);
      const w = C.w[k] || (C.w[k] = { side: n % 2 === 1 ? 'l' : 'r', closed: false, min: false, order: n });
      n++;
      el.dataset.win = k; el.classList.add('win'); el.classList.toggle('win-min', !!w.min); el.hidden = !!w.closed && innerWidth > 1060;
      const mic = el.querySelector(':scope > .p-micro'); if (mic) mic.classList.toggle('win-dup', mic.textContent.trim().toLowerCase() === t.toLowerCase());
      if (!el.querySelector(':scope > .win-h')) {
        const h = document.createElement('div'); h.className = 'win-h'; h.draggable = true;
        h.innerHTML = `<span class="win-t">${t.replace(/[<&]/g, '')}</span><span class="win-b"><button type="button" data-winop="side" title="Move to the ${w.side === 'l' ? 'right' : 'left'} side" aria-label="Move to the other side">${w.side === 'l' ? '&#x21E5;' : '&#x21E4;'}</button><button type="button" data-winop="min" title="${w.min ? 'Open' : 'Fold'}" aria-label="Fold or open">${w.min ? '&#x25BE;' : '&#x25B4;'}</button><button type="button" data-winop="close" title="Close (open again from Windows)" aria-label="Close">&#x2715;</button></span>`;
        el.prepend(h);
      }
      el._w = w;
    });
    const wins = items.filter((el) => el._w).sort((a, b) => a._w.order - b._w.order);
    lead.forEach((el) => dr.appendChild(el));
    wins.forEach((el) => { const d = el._w.side === 'l' ? dl : dr; d.appendChild(el); (el._tail || []).forEach((t) => { const hide = !!((el._w.closed && innerWidth > 1060) || el._w.min); if (hide) { if (!t.hidden) { t.hidden = true; t.dataset.wh = '1'; } } else if (t.dataset.wh) { t.hidden = false; delete t.dataset.wh; } d.appendChild(t); }); });
    section.append(dl, dr);
    const sc = scrolls[sec] || {}; dl.scrollTop = sc.l || 0; dr.scrollTop = sc.r || 0;
    dl.addEventListener('scroll', () => { (scrolls[sec] ||= {}).l = dl.scrollTop; }, { passive: true });
    dr.addEventListener('scroll', () => { (scrolls[sec] ||= {}).r = dr.scrollTop; }, { passive: true });
    dl.classList.toggle('empty', !dl.querySelector('.win:not([hidden])'));
    if (active && active !== document.activeElement && section.contains(active)) { active.focus({ preventScroll: true }); try { if (selS != null) active.setSelectionRange(selS, selE); } catch (e) { /* not a text field */ } }
    write(L); updateMenu(section);
  } finally { if (MO) MO.takeRecords(); busy = false; }
}

function relayout(section) { const s = section; s.querySelectorAll('.win').forEach((el) => { const h = el.querySelector(':scope > .win-h'); if (h) h.remove(); }); arrange(s); }

// ---------- the Windows menu in the page header ----------
let menuBtn = null, menu = null, current = null;
function updateMenu(section) {
  current = section; if (!menu || menu.hidden) return;
  const sec = section.id.replace(/^s-/, ''), C = conf(sec), wins = [...section.querySelectorAll('.win')];
  menu.innerHTML = `<div class="wm-h">Windows on this page</div>${wins.map((el) => { const w = C.w[el.dataset.win]; return `<label class="wm-r"><input type="checkbox" data-wmk="${el.dataset.win}" ${w.closed ? '' : 'checked'}><span>${el.querySelector('.win-t').textContent}</span><span class="wm-s">${w.side === 'l' ? 'left' : 'right'}</span></label>`; }).join('') || '<p class="small">No windows on this page.</p>'}
    <div class="wm-h">Layouts</div><div class="wm-l"><button data-wml="balanced">Balanced</button><button data-wml="right">All on the right</button><button data-wml="left">All on the left</button><button data-wml="focus">Board focus</button><button data-wml="reset">Reset this page</button></div>
    <p class="small">Drag a window's title bar to move it. Layouts are saved for each page.</p>`;
}
function layoutPreset(section, kind) {
  const sec = section.id.replace(/^s-/, ''); const wins = [...section.querySelectorAll('.win')];
  if (kind === 'reset') { delete L[sec]; return relayout(section); }
  const C = conf(sec);
  wins.forEach((el, i) => { const w = C.w[el.dataset.win]; w.order = i;
    if (kind === 'balanced') { w.side = i % 2 ? 'l' : 'r'; w.closed = false; w.min = false; }
    if (kind === 'right') { w.side = 'r'; w.closed = false; }
    if (kind === 'left') { w.side = 'l'; w.closed = false; }
    if (kind === 'focus') { w.side = 'r'; w.closed = i > 0; } });
  relayout(section);
}

export function initLayout(sections, headerRight) {
  // window title bar buttons
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-winop]'); if (!b) return; e.stopPropagation(); e.preventDefault();
    const card = b.closest('.win'), section = card.closest('.sec-view'), w = conf(section.id.replace(/^s-/, '')).w[card.dataset.win];
    if (b.dataset.winop === 'side') w.side = w.side === 'l' ? 'r' : 'l';
    if (b.dataset.winop === 'min') w.min = !w.min;
    if (b.dataset.winop === 'close') w.closed = true;
    relayout(section);
  }, true);
  // drag a title bar to the other dock or between windows
  let drag = null;
  document.addEventListener('dragstart', (e) => { const h = e.target.closest && e.target.closest('.win-h'); if (!h) return; drag = h.closest('.win'); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', drag.dataset.win); drag.classList.add('dragging'); });
  document.addEventListener('dragend', () => { if (drag) drag.classList.remove('dragging'); drag = null; document.querySelectorAll('.dock.over').forEach((d) => d.classList.remove('over')); });
  document.addEventListener('dragover', (e) => { const d = drag && e.target.closest && e.target.closest('.dock'); if (!d) return; e.preventDefault(); document.querySelectorAll('.dock.over').forEach((x) => x !== d && x.classList.remove('over')); d.classList.add('over'); });
  document.addEventListener('drop', (e) => {
    const d = drag && e.target.closest && e.target.closest('.dock'); if (!d) return; e.preventDefault();
    const section = d.closest('.sec-view'), C = conf(section.id.replace(/^s-/, '')), before = e.target.closest('.win');
    const side = d.classList.contains('dock-l') ? 'l' : 'r', list = [...section.querySelectorAll('.win')].filter((x) => x !== drag).sort((a, b) => C.w[a.dataset.win].order - C.w[b.dataset.win].order);
    const i = before && before !== drag ? list.indexOf(before) : list.length; list.splice(i, 0, drag);
    list.forEach((el, k) => { C.w[el.dataset.win].order = k; }); C.w[drag.dataset.win].side = side;
    relayout(section);
  });
  // re-arrange after every render
  const mo = MO = new MutationObserver((recs) => { if (busy) return; const s = new Set(); recs.forEach((r) => { const sec = r.target.closest ? r.target.closest('.sec-view') : null; if (sec && !sec.hidden) s.add(sec); }); s.forEach(arrange); });
  sections.forEach((s) => mo.observe(s, { childList: true }));
  // the Windows menu
  menuBtn = document.createElement('button'); menuBtn.className = 'p-btn ghost wm-btn'; menuBtn.type = 'button'; menuBtn.textContent = 'Windows'; menuBtn.setAttribute('aria-haspopup', 'true');
  menu = document.createElement('div'); menu.className = 'wm'; menu.hidden = true;
  headerRight.prepend(menuBtn); document.body.appendChild(menu);
  menuBtn.addEventListener('click', () => { menu.hidden = !menu.hidden; const r = menuBtn.getBoundingClientRect(); menu.style.top = (r.bottom + 6) + 'px'; menu.style.right = Math.max(8, innerWidth - r.right) + 'px'; const s = sections.find((x) => !x.hidden); if (s) updateMenu(s); });
  document.addEventListener('click', (e) => { if (!menu.hidden && !menu.contains(e.target) && e.target !== menuBtn) menu.hidden = true; });
  menu.addEventListener('change', (e) => { const k = e.target.dataset.wmk; if (!k || !current) return; conf(current.id.replace(/^s-/, '')).w[k].closed = !e.target.checked; relayout(current); });
  menu.addEventListener('click', (e) => { const b = e.target.closest('[data-wml]'); if (b && current) layoutPreset(current, b.dataset.wml); });
}
// The guide needs a window that was closed or folded: open it again.
export function reveal(el) {
  const card = el.closest('.win'); if (!card) return false; const s = card.closest('.sec-view'), w = conf(s.id.replace(/^s-/, '')).w[card.dataset.win]; if (!w || !(w.closed || w.min)) return false;
  w.closed = false; w.min = false; relayout(s); return true;
}
export function sectionShown(section) { arrange(section); }
// Profiles swap localStorage; read again after a switch.
export function reload() { L = read(); }
