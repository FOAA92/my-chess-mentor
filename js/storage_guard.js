// My Chess Mentor: storage guard. The browser gives a site about 5 MB of localStorage. When it is full, a save fails, and
// most modules keep going for this visit. This file makes sure that never stays silent: the first failed save of a
// personal key sends the window event mcm:storagefull, and app.js tells the person what to do about it.
// Also here: replaceAll(), which swaps the whole personal storage and puts everything back if the new data does not fit.
const raw = Storage.prototype.setItem;
let last = 0;
// Was the app used before in this profile? Read at the very first moment: other parts write their own keys as they load.
export const usedBefore = (() => { try { return Object.keys(localStorage).some((k) => k.startsWith('mcm.') && !/^mcm\.(profiles|bundle)/.test(k)); } catch (e) { return false; } })();
export const isFull = (e) => !!e && (e.name === 'QuotaExceededError' || e.name === 'NS_ERROR_DOM_QUOTA_REACHED' || e.code === 22);
Storage.prototype.setItem = function setItem(k, v) {
  try { return raw.call(this, k, v); } catch (e) {
    if (this === window.localStorage && isFull(e) && Date.now() - last > 60000) { last = Date.now(); window.dispatchEvent(new CustomEvent('mcm:storagefull', { detail: { key: k } })); }
    throw e;
  }
};
// After a profile switch the page reloads. Until then nothing of the old profile may be written over the new one.
export function freeze() { Storage.prototype.setItem = () => {}; Storage.prototype.removeItem = () => {}; }

// remove: keys to delete, add: [[key, value]]. Everything or nothing: when a value does not fit, the storage goes back to
// exactly what it was and the error is thrown.
export function replaceAll(remove, add) {
  const before = {}; [...remove, ...add.map(([k]) => k)].forEach((k) => { before[k] = localStorage.getItem(k); });
  try {
    remove.forEach((k) => localStorage.removeItem(k));
    add.forEach(([k, v]) => raw.call(localStorage, k, v));
  } catch (e) {
    Object.keys(before).forEach((k) => localStorage.removeItem(k));
    Object.entries(before).forEach(([k, v]) => { if (v != null) raw.call(localStorage, k, v); });
    throw e;
  }
}
