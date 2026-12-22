// My Chess Mentor: everything you can change about the board's look, feel and sound, in one place.
// Settings are saved on this device (localStorage key mcm.board.v1). A theme sets many options at once.

export const STYLES = {   // piece shapes
  staunton: { name: 'Staunton', note: 'Classic tournament shape' },
  modern: { name: 'Modern', note: 'Sculpted, glass-topped pawns' },
  geometric: { name: 'Geometric', note: 'Original, clean shapes' },
  mine: { name: 'My set', note: 'Your own model', optional: true },
};
export const FINISHES = {   // what the pieces are made of
  classic: { name: 'Original', w: '#ece8e1', b: '#1c1a1c' },
  neon: { name: 'Neon', w: '#d9d3ec', b: '#0c0a12', wg: '--ui-accent-hi', bg: '--ui-info' },
  crystal: { name: 'Crystal', w: '#f4f2ff', b: '#6b46a8' },
  metal: { name: 'Gold and silver', w: '#dfe3ea', b: '#c9a24a' },
};
export const BOARDS = {
  neon: { name: 'Neon grid', l: '#2e2454', d: '#0a0812', frame: '#07060b', sound: 'synth' },
  walnut: { name: 'Walnut', l: '#e3bf8a', d: '#7a5136', frame: '#4a3020', sound: 'wood' },
  marble: { name: 'Marble', l: '#e8e6e2', d: '#26252a', frame: '#2a2622', sound: 'stone' },
  modern: { name: 'Green marble', l: '#d9d3c7', d: '#2e4a3f', frame: '#1f3a30', sound: 'stone' },
};
export const SCENES = {
  dark: { name: 'Dark', note: 'No room, just the board' },
  studio: { name: 'Studio', note: 'Soft photo studio' },
  courtyard: { name: 'Courtyard, sunset', yard: 'dusk', note: 'The castle courtyard of the fights' },
  courtyardnight: { name: 'Courtyard, night', yard: 'night', note: 'The same courtyard by moonlight' },
  lounge: { name: 'Lounge', file: 'lounge', table: 'walnut', note: 'Warm hotel lounge' },
  fireside: { name: 'Fireside', file: 'fireside', table: 'walnut', note: 'Cosy room by the fire' },
  ballroom: { name: 'Ballroom', file: 'ballroom', table: 'oak', note: 'Grand hall' },
  castle: { name: 'Castle', file: 'castle', table: 'stone', note: 'Stone ruins, daylight' },
  neonstudio: { name: 'Neon studio', file: 'neon-studio', table: 'black', note: 'Neon tubes, dark walls' },
};
export const MOTION = {
  anim: { name: 'Speed', opts: { slow: 'Slow', normal: 'Normal', fast: 'Fast', off: 'Instant' } },
  motion: { name: 'Movement', opts: { arc: 'Arc', slide: 'Slide', hop: 'Hop' } },
  capture: { name: 'Captures', opts: { sparks: 'Break apart', fade: 'Knocked over', none: 'Plain' } },
  highlight: { name: 'Last move', opts: { glow: 'Glow', fill: 'Fill', off: 'Off' } },
};
export const SOUNDS = { auto: 'Match the board', wood: 'Wood', stone: 'Stone', glass: 'Glass', synth: 'Synth' };

export const THEMES = {
  neon_night: { name: 'Neon night', style: 'staunton', set: 'neon', board: 'neon', scene: 'dark', motion: 'arc', capture: 'sparks', sound: 'auto' },
  grandmaster: { name: 'Grandmaster study', style: 'staunton', set: 'classic', board: 'walnut', scene: 'lounge', motion: 'arc', capture: 'fade', sound: 'auto' },
  fireside: { name: 'Fireside', style: 'modern', set: 'classic', board: 'walnut', scene: 'fireside', motion: 'slide', capture: 'fade', sound: 'auto' },
  marble_hall: { name: 'Marble hall', style: 'staunton', set: 'classic', board: 'marble', scene: 'ballroom', motion: 'arc', capture: 'fade', sound: 'auto' },
  crystal: { name: 'Crystal', style: 'modern', set: 'crystal', board: 'marble', scene: 'studio', motion: 'arc', capture: 'sparks', sound: 'glass' },
  emerald: { name: 'Emerald', style: 'modern', set: 'classic', board: 'modern', scene: 'ballroom', motion: 'arc', capture: 'fade', sound: 'auto' },
  royal: { name: 'Royal', style: 'staunton', set: 'metal', board: 'marble', scene: 'castle', motion: 'arc', capture: 'sparks', sound: 'stone' },
  courtyard: { name: 'Castle courtyard', style: 'staunton', set: 'classic', board: 'marble', scene: 'courtyard', motion: 'arc', capture: 'sparks', sound: 'stone' },
  neon_studio: { name: 'Neon studio', style: 'geometric', set: 'neon', board: 'neon', scene: 'neonstudio', motion: 'hop', capture: 'sparks', sound: 'synth' },
};
export const THEME_KEYS = ['style', 'set', 'board', 'scene', 'motion', 'capture', 'sound'];

export const DEFAULTS = { mode: '3d', theme: 'neon_night', style: 'staunton', set: 'neon', board: 'neon', scene: 'dark', cam: 'player', anim: 'normal', motion: 'arc', capture: 'sparks', highlight: 'glow', sound: 'auto', soundOn: true, volume: 70, quality: 'auto', backBlur: 'soft' };

// Older saved settings (v1 names) map onto today's options.
export function migrate(v) {
  if (v.board === 'slate') v.board = 'marble';
  if (!(v.board in BOARDS)) v.board = 'neon';
  if (!(v.set in FINISHES)) v.set = 'neon';
  if (!(v.style in STYLES)) v.style = 'staunton';
  if (!(v.scene in SCENES)) v.scene = 'dark';
  if (!v.theme) v.theme = themeOf(v);
  return v;
}
export function themeOf(v) {
  for (const [id, t] of Object.entries(THEMES)) if (THEME_KEYS.every((k) => t[k] === v[k])) return id;
  return 'custom';
}
export function soundPack(v) { return v.sound === 'auto' ? (BOARDS[v.board] || BOARDS.neon).sound : v.sound; }
