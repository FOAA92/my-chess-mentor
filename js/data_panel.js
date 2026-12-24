// My Chess Mentor: profiles and your data. The app files hold only shared content (lessons, puzzles, opening sets,
// the opponent model). Everything personal lives in this browser: settings and progress in localStorage, downloaded
// games in IndexedDB. Each profile has its own copy of the personal settings and progress; switching swaps them.
// Backup writes one file you keep; restore reads it back; reset wipes a profile or the whole app on this device.
import * as Arch from './archive.js';
import * as Offline from './offline.js';
import * as Data from './patterns_data.js';
import { replaceAll, freeze, isFull } from './storage_guard.js';

const META = 'mcm.profiles.v1', BUNDLE = 'mcm.bundle.';
const personal = (k) => (k.startsWith('mcm.') && k !== META && k !== 'mcm.packs.v1' && !k.startsWith(BUNDLE)) || k === 'ui-appearance';
const keys = () => Object.keys(localStorage).filter(personal);
const GROUPS = [['mcm.v1', 'Your games and reviews, chess.com username'], ['mcm.analysis.v1', 'Analysis board and saved boards'], ['mcm.puzzles.v1', 'Puzzle rating and history'], ['mcm.academy.v1', 'Academy progress'],
  ['mcm.openings.v1', 'Opening line progress'], ['mcm.openings.user.v1', 'Your imported opening sets'], ['mcm.drills.v1', 'Mistakes deck'], ['mcm.ahead.v1', 'See ahead and Guess the move'], ['mcm.climb.v1', 'The ladder of opponents'], ['mcm.endgames.v1', 'Endgame drills'], ['mcm.daily.v1', 'Daily sessions'], ['mcm.personas.v1', 'Personalities and player simulations'],
  ['mcm.opponent.v1', 'Opponent tab: players looked up'], ['mcm.opponent_play.v1', 'Opponent choice in Play'], ['mcm.patterns.v1', 'My patterns filters'], ['mcm.coach.v1', 'Coach settings'],
  ['mcm.train.v1', 'Train settings'], ['mcm.board.v1', 'Board look and sound'], ['mcm.battle.v1', 'Battle chess settings'], ['mcm.ladder.v1', 'Fight ladder results'], ['mcm.party.v1', 'Party minigame results'], ['mcm.guide.v1', 'Guide: tours you finished'], ['ui-appearance', 'Glow, glass and colour-blind setting']];

export function meta() {
  let m = null; try { m = JSON.parse(localStorage.getItem(META) || 'null'); } catch (e) { /* new */ }
  if (!m || !m.list || !m.list.length) { m = { active: 'p1', list: [{ id: 'p1', name: 'Me', created: Date.now() }] }; try { localStorage.setItem(META, JSON.stringify(m)); } catch (e) { /* private mode */ } }
  return m;
}
const saveMeta = (m) => localStorage.setItem(META, JSON.stringify(m));
const snapshot = () => { const o = {}; keys().forEach((k) => { o[k] = localStorage.getItem(k); }); return o; };
const clearPersonal = () => keys().forEach((k) => localStorage.removeItem(k));
const entries = (o) => Object.entries(o || {}).filter(([k, v]) => personal(k) && typeof v === 'string');
const FULL = 'There is not enough room on this device for that. Nothing was changed. Free up space in Profiles and data, then try again.';
const usersOf = (o) => { const u = new Set(); try { const s = JSON.parse(o['mcm.v1'] || '{}'); if (s.user) u.add(s.user.toLowerCase()); } catch (e) { /* none */ } try { (JSON.parse(o['mcm.opponent.v1'] || '{}').recent || []).forEach((x) => u.add(x)); } catch (e) { /* none */ } return [...u]; };
const bytes = (s) => (s ? new Blob([s]).size : 0);
const textSize = () => Object.keys(localStorage).reduce((n, k) => n + k.length + (localStorage.getItem(k) || '').length, 0);
const kb = (n) => (n / 1024).toFixed(2) + ' KB', mb = (n) => (n / 1048576).toFixed(2) + ' MB';

// Usernames each other profile uses. Downloaded games are shared on the device, so they may only be removed with the last
// profile that uses them. The first profile starts with FIRST_USER in app.js before it has saved anything.
export const FIRST_USER = 'foaa';
const bundleOf = (id) => { try { return JSON.parse(localStorage.getItem(BUNDLE + id) || '{}'); } catch (e) { return null; } };
function usersOfProfile(id, m = meta()) {
  const o = id === m.active ? snapshot() : bundleOf(id); if (!o) return [];
  const u = usersOf(o); if (id === 'p1' && !(o['mcm.v1'] || '').includes('"user"')) u.push(FIRST_USER); return u;
}
export function onlyUsedBy(id) {
  const m = meta(), others = new Set(m.list.filter((p) => p.id !== id).flatMap((p) => usersOfProfile(p.id, m)));
  if (m.list.some((p) => p.id !== id && p.id !== m.active && bundleOf(p.id) === null)) return [];   // a profile that cannot be read: keep every game
  return usersOfProfile(id, m).filter((u) => !others.has(u));
}
// Switching is all or nothing: if the other profile does not fit, this one stays exactly as it was. Returns false then.
export function switchTo(id, fail = () => {}) {
  const m = meta(); if (id === m.active) return true;
  const next = bundleOf(id); if (!next) { fail('That profile could not be read, so nothing was changed.'); return false; }
  try { replaceAll([...keys(), BUNDLE + id], [[BUNDLE + m.active, JSON.stringify(snapshot())], ...entries(next), [META, JSON.stringify({ ...m, active: id })]]); }
  catch (e) { fail(isFull(e) ? FULL : 'Switching did not work, so nothing was changed.'); return false; }
  freeze(); location.reload(); return true;
}

export function createDataPanel(x) {
  const { $, esc, icon, toast } = x;
  const el = () => $('#s-data');
  const S = { players: {}, est: null, persisted: null, arm: '' };
  const arm = (a) => { if (S.arm === a) { S.arm = ''; return true; } S.arm = a; draw(); return false; };

  async function refresh() {
    try { S.players = await Data.players(); } catch (e) { S.players = {}; }
    try { S.est = navigator.storage && navigator.storage.estimate ? await navigator.storage.estimate() : null; S.persisted = navigator.storage && navigator.storage.persisted ? await navigator.storage.persisted() : null; } catch (e) { /* not supported */ }
    const f = document.activeElement; if (!(f && f.tagName === 'INPUT' && el().contains(f))) draw(); offline();
  }
  const offline = async () => { S.off = await Offline.status(); const f = document.activeElement; if (!el().hidden && !(f && f.tagName === 'INPUT' && el().contains(f))) draw(); }; window.addEventListener('mcm:offline', () => { if (!el().hidden) offline(); });
  function draw() {
    const m = meta(), cur = m.list.find((p) => p.id === m.active), snap = snapshot(), mine = usersOf(snap);
    const rows = GROUPS.filter(([k]) => snap[k] != null).map(([k, t]) => `<div class="grow"><span>${esc(t)}</span><span class="s">${kb(bytes(snap[k]))}</span></div>`).join('');
    const pl = Object.entries(S.players).sort((a, b) => b[1] - a[1]);
    el().innerHTML = `<div class="card"><span class="p-micro">Profiles</span><h2>${esc(cur.name)}</h2>
      <p class="small">Each profile has its own games, progress, ratings, personalities and settings. Switching reloads the app.</p>
      <div class="glist" style="margin-top:8px">${m.list.map((p) => `<div class="grow"><span>${esc(p.name)}${p.id === m.active ? ' <span class="small">(in use)</span>' : ''}</span><span class="acts" style="margin:0">${p.id === m.active ? `<button class="p-btn ghost" data-d="rename" data-v="${p.id}">Rename</button>` : `<button class="p-btn accent-outline" data-d="switch" data-v="${p.id}">Switch to</button><button class="p-btn ghost" data-d="delprof" data-v="${p.id}">${S.arm === 'del' + p.id ? 'Tap again to delete' : 'Delete'}</button>`}</span></div>`).join('')}</div>
      <div class="fields" style="margin-top:10px"><label class="p-input">${icon('user')}<input id="newprof" aria-label="New profile name" placeholder="New profile name" autocomplete="off"></label><button class="p-btn primary" data-d="addprof">${icon('plus')}Add profile</button></div></div>

      <div class="card"><span class="p-micro">What this profile has stored on this device</span>
      <div class="glist" style="margin-top:8px">${rows || '<p class="small">Nothing yet.</p>'}</div>
      <p class="small" style="margin-top:10px">Downloaded games (shared by all profiles on this device, removed with the last profile that uses them):</p>
      <div class="glist" style="margin-top:6px">${pl.length ? pl.map(([u, n]) => `<div class="grow"><span>${esc(u)}${mine.includes(u) ? '' : ' <span class="small">(other profile)</span>'}</span><span class="res small">${n} games</span><button class="p-btn ghost" data-d="delplayer" data-v="${esc(u)}">${S.arm === 'pl' + u ? 'Tap again to remove' : 'Remove'}</button></div>`).join('') : '<p class="small">None.</p>'}</div>
      <p class="small" style="margin-top:10px">Progress and settings of all profiles together: ${mb(textSize())}. The browser stops saving at about 5 MB.</p><div class="acts"><button class="p-btn ghost" data-d="freeup">Free up space: remove saved engine reviews</button></div>
      ${S.est ? `<p class="small" style="margin-top:10px">This app uses ${mb(S.est.usage || 0)} of ${mb(S.est.quota || 0)} the browser allows here, including the cached opponent model.${S.persisted === true ? ' Storage is protected from automatic clean-up.' : ''}</p>` : ''}
      ${S.persisted === false ? `<div class="acts"><button class="p-btn accent-outline" data-d="persist">${icon('shield')}Protect my data from automatic clean-up</button></div><p class="small">Browsers may clear site data when the device runs low on space. This asks the browser to keep it.</p>` : ''}</div>

      ${Offline.card(S.off, icon)}

      <div class="card"><span class="p-micro">Backup and restore</span>
      <p class="small">A backup is one file with this profile's progress and settings. Add downloaded games to make it complete (larger file). Keep it somewhere safe, for example your Google Drive.</p>
      <div class="acts"><button class="p-btn primary" data-d="export">${icon('download')}Back up this profile</button><button class="p-btn accent-outline" data-d="exportall">${icon('download')}Back up with downloaded games</button>
      <label class="p-btn ghost" style="cursor:pointer">${icon('upload')}Restore from a backup<input type="file" accept=".json,application/json" data-d-file hidden></label></div>
      ${S.pending ? `<div class="fb warn">Restore "${esc(S.pending.name)}" (made ${esc(S.pending.date)}) into the profile ${esc(cur.name)}? Its current progress and settings are replaced.</div><div class="acts"><button class="p-btn primary" data-d="dorestore">Replace and restore</button><button class="p-btn ghost" data-d="cancel">Cancel</button></div>` : ''}</div>

      <div class="card"><span class="p-micro">Reset</span>
      <p class="small">Reset this profile: clears its progress, its settings and the downloaded games no other profile uses. Reset everything: the app goes back to how it is for someone opening it the first time, all profiles included.</p>
      <div class="acts"><button class="p-btn ghost" data-d="resetprof">${S.arm === 'rp' ? 'Tap again to reset ' + esc(cur.name) : 'Reset this profile'}</button><button class="p-btn danger" data-d="resetall">${S.arm === 'ra' ? 'Tap again: erase everything' : 'Reset everything'}</button></div></div>`;
  }
  function download(obj, name) {
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(obj)], { type: 'application/json' })); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }
  async function exportNow(withGames) {
    const m = meta(), cur = m.list.find((p) => p.id === m.active), snap = snapshot(), d = new Date();
    const out = { app: 'My Chess Mentor', kind: 'profile-backup', version: 1, exported: d.toISOString(), profile: { name: cur.name }, storage: snap, players: [], archive: await Arch.dump(m.active) };
    if (withGames) for (const u of usersOf(snap)) { try { out.players.push(await Data.exportPlayer(u)); } catch (e) { /* skip */ } }
    const day = d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0');
    download(out, `My-Chess-Mentor_Backup_${cur.name.replace(/[^A-Za-z0-9-]+/g, '-')}_${day}.json`);
    toast('Backup file saved to your downloads.', 'check');
  }

  el().addEventListener('click', async (e) => {
    const b = e.target.closest('[data-d]'); if (!b) return;
    const a = b.dataset.d, v = b.dataset.v, m = meta();
    if (a === 'switch') return switchTo(v, (t) => toast(t, 'warn'));
    if (a === 'addprof') { const n = (el().querySelector('#newprof').value || '').trim(); if (!n) return toast('Type a name first.', 'warn'); const id = 'p' + Date.now().toString(36); m.list.push({ id, name: n.slice(0, 40), created: Date.now() }); saveMeta(m); toast(`Profile ${n} added. Switch to it to start fresh.`, 'check'); return draw(); }
    if (a === 'rename') { const old = m.list.find((p) => p.id === v), row = b.closest('.grow'), first = row.firstElementChild; if (!row.querySelector('#renm')) { first.innerHTML = `<input class="sel" id="renm" maxlength="40" aria-label="Profile name">`; const f = row.querySelector('#renm'); f.value = old.name; f.focus(); f.select(); f.addEventListener('keydown', (k) => { if (k.key === 'Enter') b.click(); if (k.key === 'Escape') draw(); }); b.textContent = 'Save name'; return; } const n = row.querySelector('#renm').value.trim(); if (!n) return toast('Type a name first.', 'warn'); m.list.find((p) => p.id === v).name = n.slice(0, 40); saveMeta(m); return draw(); }
    if (a === 'delprof') { if (!arm('del' + v)) return; await Arch.clear(v).catch(() => {}); for (const u of onlyUsedBy(v)) await Data.clear(u); localStorage.removeItem(BUNDLE + v); m.list = m.list.filter((p) => p.id !== v); saveMeta(m); toast('Profile deleted.', 'trash'); return refresh(); }
    if (a === 'delplayer') { if (!arm('pl' + v)) return; await Data.clear(v); toast(`${v}'s games removed from this device.`, 'trash'); return refresh(); }
    if (a === 'freeup') { const n = x.freeSpace ? x.freeSpace() : 0; toast(n > 0 ? `Freed ${kb(n)}. Reviews are worked out again when you open them.` : 'No saved engine reviews to remove.', n > 0 ? 'check' : 'info'); return refresh(); }
    if (a === 'install') return Offline.install();
    if (a === 'off' || a === 'offall') {
      const P = a === 'off' ? [v] : Object.keys(S.off.parts).filter((k) => S.off.parts[k].need); if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
      try { for (const p of P) await Offline.fill(p); toast('Ready to use without internet.', 'check'); } catch (er) { toast('The download stopped. What arrived is kept; press it again to go on.', 'warn'); } return refresh();
    }
    if (a === 'persist') { const ok = navigator.storage && navigator.storage.persist ? await navigator.storage.persist() : false; toast(ok ? 'Protected.' : 'The browser said no (it often grants this after you use the app for a while, or once it is installed).', ok ? 'check' : 'warn'); return refresh(); }
    if (a === 'export') return exportNow(false);
    if (a === 'exportall') return exportNow(true);
    if (a === 'cancel') { S.pending = null; return draw(); }
    if (a === 'dorestore') { const p = S.pending.data; try { replaceAll(keys(), entries(p.storage)); } catch (er) { S.pending = null; draw(); return toast(isFull(er) ? FULL : 'That backup could not be restored, so nothing was changed.', 'warn'); } freeze(); for (const pl of p.players || []) await Data.importPlayer(pl); await Arch.restore(m.active, Array.isArray(p.archive) ? p.archive : []).catch(() => {}); S.pending = null; toast('Restored. Reloading.', 'check'); return setTimeout(() => location.reload(), 600); }
    if (a === 'resetprof') { if (!arm('rp')) return; await Arch.clear(m.active).catch(() => {}); for (const u of onlyUsedBy(m.active)) await Data.clear(u); clearPersonal(); freeze(); return location.reload(); }
    if (a === 'resetall') { if (!arm('ra')) return; Object.keys(localStorage).filter((k) => k.startsWith('mcm.') || k === 'ui-appearance').forEach((k) => localStorage.removeItem(k)); freeze(); await Data.deleteAll(); await Arch.wipe(); try { await Promise.all((await caches.keys()).filter((k) => k.startsWith('mcm-')).map((k) => caches.delete(k))); } catch (er) { /* none */ } return setTimeout(() => location.reload(), 300); }
  });
  el().addEventListener('change', async (e) => {
    if (!e.target.hasAttribute('data-d-file')) return; const f = e.target.files[0]; if (!f) return;
    try { const d = JSON.parse(await f.text()); if (d.kind !== 'profile-backup' || !d.storage) throw new Error('not a My Chess Mentor backup'); S.pending = { data: d, name: d.profile ? d.profile.name : 'backup', date: (d.exported || '').slice(0, 10) }; draw(); }
    catch (er) { toast('Could not read that file: ' + er.message, 'warn'); }
  });

  return { draw: () => { draw(); refresh(); }, profileName: () => { const m = meta(); return (m.list.find((p) => p.id === m.active) || {}).name; } };
}
