# Board sounds from real recordings (all CC0, Freesound; list in ASSETS.md) -> assets/sounds/<pack>.wav
# usage: python3 build_piece_sounds.py <folder with the recordings as <id>.ogg>
# One WAV per material, 32 kHz mono, cut in slots of 0.5 s. js/sound.js knows the slot order: 8 placements, 3 light touches, 1 king laid down.
# What the recordings show, and what we keep: a weighted piece with a felt base knocks at 300 to 1,200 Hz and is gone in 10 to 40 ms.
import numpy as np, subprocess, sys, os, wave
from scipy.signal import butter, sosfiltfilt, sosfilt
SRC, SR, SLOT = sys.argv[1], 48000, 0.5
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets', 'sounds'); os.makedirs(OUT, exist_ok=True)
mem = {}
def load(i):
    if i not in mem: mem[i] = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f'{SRC}/{i}.ogg', '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True).stdout, np.float32).astype(float)
    return mem[i]
def filt(x, hp=70, lp=9000): return sosfiltfilt(butter(2, [hp / (SR / 2), lp / (SR / 2)], 'band', output='sos'), x)
def cut(i, t, dur=0.3, hp=70, lp=9000, rate=1.0, fade=0.12, search=0.04):
    x = filt(load(i), hp, lp); a = int((t - search) * SR); s = x[max(0, a):a + int((search * 2 + dur) * SR)]
    e = np.abs(s); w = int(0.001 * SR); e = np.convolve(e, np.ones(w) / w, 'same'); pk = e[:int(search * 2 * SR)].argmax(); on = pk
    while on > 0 and e[on] > e[pk] * 0.06 and pk - on < 0.012 * SR: on -= 1
    s = s[max(0, on - int(0.0015 * SR)):][:int(dur * SR)].copy()
    if rate != 1: s = np.interp(np.arange(0, len(s) - 1, rate), np.arange(len(s)), s)
    n = int(fade * SR); s[-n:] *= np.cos(np.linspace(0, np.pi / 2, n)) ** 2; k = int(0.0008 * SR); s[:k] *= np.linspace(0, 1, k); return s
def loud(s): # short-term loudness, weighted roughly like the ear (low end counts less)
    y = sosfilt(butter(1, 400 / (SR / 2), 'high', output='sos'), s); w = int(0.02 * SR); return np.sqrt(np.convolve(y ** 2, np.ones(w) / w, 'valid').max())
def level(s, v): return s * v / max(1e-6, loud(s))
def mix(*parts):
    n = max(int(o * SR) + len(s) for s, o in parts); y = np.zeros(n)
    for s, o in parts: a = int(o * SR); y[a:a + len(s)] += s
    return y
def lay(style):   # the king is laid on its side: a knock, two short rolls, still
    g = [(0, 1, 1), (0.085, 0.42, 1.08), (0.15, 0.22, 0.95), (0.2, 0.11, 1.12)]
    return mix(*[(level(style[j % len(style)], 1) * v, o) for j, (o, v, r) in enumerate(g)])
WOOD = [(733927, 24.41), (733927, 35.68), (366065, 5.59), (366065, 8.12), (366065, 14.48), (765866, 20.55), (765866, 26.28), (366065, 16.31)]
WOOD_T = [(765866, 8.52), (765866, 19.35), (366065, 21.26)]
CUP = [(471914, t) for t in (1.07, 2.07, 3.07, 4.10, 5.10, 6.07, 7.10, 8.09)]      # heavy glass put down: clean, soft, low
GO = [(840425, t) for t in (3.32, 5.34, 7.28, 9.24, 12.72, 16.92, 18.43, 20.04)]    # go stones on a board
GLASS = [(824378, 3.58), (824378, 5.20), (824378, 9.16), (824378, 11.01)]
METAL = [(688725, t) for t in (4.30, 5.11, 8.68, 12.04, 13.38, 14.32, 15.95, 17.99)]
def decay(s, ms): return s * np.exp(-np.arange(len(s)) / (ms / 1000 * SR))
packs = {}
w = [level(cut(i, t, 0.26, 90, 6500), 1) for i, t in WOOD]; packs['wood'] = (w, [level(cut(i, t, 0.2, 120, 5000), 1) for i, t in WOOD_T])
st = []
for k in range(8):   # stone on stone with felt under it: the weight of the piece, plus a short dry tick of stone
    body = level(cut(*CUP[k], 0.24, 80, 3000, 0.92), 1); tick = level(decay(cut(*GO[k], 0.12, 500, 4200, 0.84, 0.05), 9), 0.62); st.append(level(mix((body, 0), (tick, 0)), 1))
packs['stone'] = (st, [level(decay(cut(*GO[k], 0.1, 400, 3800, 0.8, 0.05), 10), 1) for k in (1, 4, 6)])
gl = []
for k in range(8):   # heavy cut glass on a padded base: a low knock with a small clear edge, no ringing
    body = level(cut(*CUP[(k + 3) % 8], 0.24, 90, 3600, 1.06), 1); edge = level(decay(cut(*GLASS[k % 4], 0.2, 350, 5200, 1.0 + 0.05 * (k // 4), 0.1), 30), 0.6); gl.append(level(mix((body, 0), (edge, 0)), 1))
packs['glass'] = (gl, [level(decay(cut(*GLASS[k], 0.12, 500, 5200, 1.25, 0.06), 14), 1) for k in range(3)])
me = []
for k in range(8):   # solid metal, felt under it: heavier and lower, a short touch of metal on top
    body = level(cut(*CUP[(k + 5) % 8], 0.26, 70, 2600, 0.8), 1); top = level(decay(cut(*METAL[k], 0.14, 500, 3600, 0.8, 0.07), 13), 0.5); me.append(level(mix((body, 0), (top, 0)), 1))
packs['metal'] = (me, [level(decay(cut(*METAL[k], 0.1, 500, 3800, 0.85, 0.05), 12), 1) for k in (1, 3, 6)])
for name, (place, touch) in packs.items():
    slots = place + [t * 0.8 for t in touch] + [lay(place)]; n = int(SLOT * SR); y = np.zeros(n * len(slots)); pk = 0
    for j, s in enumerate(slots): s = s[:n].copy(); f = int(0.03 * SR); s[-f:] *= np.linspace(1, 0, f); y[j * n:j * n + len(s)] += s
    y *= 0.9 / np.abs(y).max(); y = sosfiltfilt(butter(6, 14500 / (SR / 2), output='sos'), y); z = np.interp(np.arange(0, len(y), SR / 32000), np.arange(len(y)), y)
    with wave.open(f'{OUT}/{name}.wav', 'wb') as f: f.setnchannels(1); f.setsampwidth(2); f.setframerate(32000); f.writeframes((np.clip(z, -1, 1) * 32767).astype('<i2').tobytes())
    r = [np.sqrt((s[:int(.02 * SR)] ** 2).mean()) for s in place]; print(name, len(slots), 'slots', os.path.getsize(f'{OUT}/{name}.wav') // 1024, 'KB')
