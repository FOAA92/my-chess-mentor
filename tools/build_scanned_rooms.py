# Real photographed rooms (Poly Haven HDRIs, CC0, 4k .hdr) and wood scans -> assets/photo
# usage: python3 build_scanned_rooms.py <folder with <asset>.hdr and <texture>_d.jpg, _n.jpg>
import cv2, numpy as np, sys, os
S = sys.argv[1]; O = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets', 'photo') + '/'
# id: file, column that ends up behind the opponent (0 to 1), brightness, how much of the lamp colour cast to take out, table light (blue, green, red)
R = {'salon': ('combination_room', .53, .30, .45, (.012, .022, .05)), 'cafe': ('comfy_cafe', .60, .30, .3, (.05, .055, .06)), 'palace': ('old_hall', .66, .30, .4, (.03, .034, .036)), 'lodge': ('wooden_lounge', .46, .27, .6, (.016, .03, .055))}
def aces(x): return np.clip(x * (2.51 * x + .03) / (x * (2.43 * x + .59) + .14), 0, 1)
for k, (f, cu, br, wb, tab) in R.items():
    im = cv2.imread(f'{S}/{f}.hdr', cv2.IMREAD_UNCHANGED).astype(np.float32); h, w = im.shape[:2]; im = np.roll(im, int(w * (.25 - cu)), 1)
    band = im[int(h * .25):int(h * .6)]; m = np.minimum(band, np.percentile(band, 97)).reshape(-1, 3).mean(0); l = m.mean(); im = im * (l / m) ** wb; im *= br / l
    lin = cv2.resize(im, (2048, 1024), interpolation=cv2.INTER_AREA)
    sat = lambda v: (np.clip(v, 0, 1) ** (1 / 2.2) * 255).astype(np.uint8)
    cv2.imwrite(O + f'{k}_back.jpg', sat(aces(lin * .8)), [cv2.IMWRITE_JPEG_QUALITY, 84])
    # a camera focused on the board: bright points open into small discs (blur in linear light)
    rad = 6; p = 40; q = np.minimum(lin, 14); q = np.hstack([q[:, -p:], q, q[:, :p]]); y, x = np.mgrid[-rad:rad + 1, -rad:rad + 1]; ker = np.clip(rad + .5 - np.hypot(x, y), 0, 1).astype(np.float32); ker /= ker.sum()
    cv2.imwrite(O + f'{k}_soft.jpg', sat(aces(cv2.filter2D(q, -1, ker)[:, p:-p] * .8)), [cv2.IMWRITE_JPEG_QUALITY, 86])
    # light map: real lamp strength (capped, lower for the big windows: they mirrored as a white blot in the board), and the table instead of the floor below
    e = cv2.resize(np.minimum(im, {'salon': 9, 'palace': 6}.get(k, 40)), (512, 256), interpolation=cv2.INTER_AREA); yy = np.arange(256)[:, None, None]; q = np.clip((yy - 126) / 10, 0, 1); far = np.clip((yy - 126) / 130, 0, 1)
    row = np.minimum(e[128:], 1).mean(0, keepdims=True); row = cv2.GaussianBlur(np.tile(row, (3, 3, 1)), (0, 0), 30)[1:2, 512:1024]; e = e * (1 - q) + q * (np.array(tab, np.float32) * (1.4 - far) + row * .10 * (1 - far) ** 2)
    cv2.imwrite(O + f'{k}_light.hdr', e.astype(np.float32)); print(k, [os.path.getsize(O + f'{k}_{s}') // 1024 for s in ('back.jpg', 'soft.jpg', 'light.hdr')], 'KB')
for n, f, rot in (('rosewood', 'rosewood_veneer1', 1), ('mahogany', 'sapele_veneer', 1), ('ash', 'ash_veneer', 0)):
    d, nn = cv2.imread(f'{S}/{f}_d.jpg'), cv2.imread(f'{S}/{f}_n.jpg')
    if rot:   # grain along u for all: turn the picture and the normals with it
        d = cv2.rotate(d, cv2.ROTATE_90_CLOCKWISE); nn = cv2.rotate(nn, cv2.ROTATE_90_CLOCKWISE); r, g = nn[..., 2].copy(), nn[..., 1].copy(); nn[..., 2], nn[..., 1] = g, 255 - r
    cv2.imwrite(O + n + '.webp', cv2.resize(d, (1024, 1024), interpolation=cv2.INTER_AREA), [cv2.IMWRITE_WEBP_QUALITY, 80]); cv2.imwrite(O + n + '_n.webp', cv2.resize(nn, (512, 512), interpolation=cv2.INTER_AREA), [cv2.IMWRITE_WEBP_QUALITY, 74])
