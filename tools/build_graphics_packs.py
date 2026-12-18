# Build the optional graphics packs (assets/packs/hd, assets/packs/ultra) from the same CC0 Poly Haven scenes the app
# ships at standard size. HD: 4096 x 2048 backgrounds, 1024 x 512 light. Ultra: 8192 x 4096 backgrounds, 2048 x 1024
# light. Colours are matched to the shipped standard files (histogram per channel), so the look stays the same and
# only the detail grows. Also writes comparison crops (assets/packs/previews) for the showroom.
# Run: python3 tools/build_graphics_packs.py /folder/with/downloads   (files: <slug>_tm.jpg, <slug>_1k.hdr, <slug>_2k.hdr
# from https://polyhaven.com: the "Tonemapped JPG" and the 1k and 2k HDR of each scene)
import cv2, numpy as np, os, sys, json
SRC = sys.argv[1]; ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets')
SCENES = {'lounge': 'lythwood_lounge', 'fireside': 'fireplace', 'ballroom': 'ballroom', 'castle': 'monkstown_castle', 'neon-studio': 'neon_photostudio'}
for d in ('packs/hd', 'packs/ultra', 'packs/previews'): os.makedirs(os.path.join(ROOT, d), exist_ok=True)

def match_lut(src, ref):
    # one 256-entry table per channel that maps src's histogram onto ref's (same picture, other tone curve)
    luts = []
    for c in range(3):
        hs = np.bincount(src[..., c].ravel(), minlength=256).cumsum() / src[..., c].size
        hr = np.bincount(ref[..., c].ravel(), minlength=256).cumsum() / ref[..., c].size
        luts.append(np.clip(np.searchsorted(hr, hs), 0, 255).astype(np.uint8))
    return np.stack(luts, axis=1).reshape(256, 1, 3)

sizes = {}
for name, slug in SCENES.items():
    std = cv2.imread(os.path.join(ROOT, 'scenes', name + '_back.jpg'))
    big = cv2.imread(os.path.join(SRC, slug + '_tm.jpg'))
    lut = match_lut(cv2.resize(big, (std.shape[1], std.shape[0]), interpolation=cv2.INTER_AREA), std)
    ultra = cv2.LUT(big, lut); hd = cv2.resize(ultra, (4096, 2048), interpolation=cv2.INTER_AREA)
    cv2.imwrite(os.path.join(ROOT, 'packs/hd', name + '_back.jpg'), hd, [cv2.IMWRITE_JPEG_QUALITY, 86, cv2.IMWRITE_JPEG_PROGRESSIVE, 1])
    cv2.imwrite(os.path.join(ROOT, 'packs/ultra', name + '_back.jpg'), ultra, [cv2.IMWRITE_JPEG_QUALITY, 84, cv2.IMWRITE_JPEG_PROGRESSIVE, 1])
    # light: per-channel gain so the bigger light map has the same average colour as the shipped one
    ls = cv2.imread(os.path.join(ROOT, 'scenes', name + '_light.hdr'), cv2.IMREAD_ANYDEPTH | cv2.IMREAD_COLOR)
    for tag, f, out in (('1k', slug + '_1k.hdr', 'hd'), ('2k', slug + '_2k.hdr', 'ultra')):
        h = cv2.imread(os.path.join(SRC, f), cv2.IMREAD_ANYDEPTH | cv2.IMREAD_COLOR)
        small = cv2.resize(h, (ls.shape[1], ls.shape[0]), interpolation=cv2.INTER_AREA)
        gain = ls.reshape(-1, 3).mean(0) / np.maximum(small.reshape(-1, 3).mean(0), 1e-6)
        cv2.imwrite(os.path.join(ROOT, 'packs', out, name + '_light.hdr'), (h * gain).astype(np.float32))
    # comparison crop: the same small area at each level, shown at the Ultra pixel size
    # pick the busiest area (most fine detail) in the middle band of the picture, so the difference shows
    H, W = ultra.shape[:2]; cw, ch = 720, 405
    lap = np.abs(cv2.Laplacian(cv2.cvtColor(cv2.resize(ultra, (2048, 1024), interpolation=cv2.INTER_AREA), cv2.COLOR_BGR2GRAY), cv2.CV_32F))
    best = max(((lap[y:y + 101, x:x + 180].mean(), x, y) for y in range(300, 600, 25) for x in range(0, 2048 - 180, 40)))
    cx, cy = best[1] * 4, best[2] * 4
    for lvl, img in (('std', std), ('hd', hd), ('ultra', ultra)):
        k = img.shape[1] / W; crop = img[int(cy * k):int((cy + ch) * k), int(cx * k):int((cx + cw) * k)]
        crop = cv2.resize(crop, (cw, ch), interpolation=cv2.INTER_CUBIC)
        cv2.imwrite(os.path.join(ROOT, 'packs/previews', f'{name}_{lvl}.jpg'), crop, [cv2.IMWRITE_JPEG_QUALITY, 82])
for lvl in ('hd', 'ultra'):
    d = os.path.join(ROOT, 'packs', lvl); files = sorted(os.listdir(d))
    sizes[lvl] = {'files': files, 'bytes': sum(os.path.getsize(os.path.join(d, f)) for f in files)}
json.dump(sizes, open(os.path.join(ROOT, 'packs', 'packs.json'), 'w'), indent=1)
print(json.dumps({k: v['bytes'] for k, v in sizes.items()}))
