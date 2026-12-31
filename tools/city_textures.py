# python city_textures.py night.npz relief.npz night.json ../js/city-data.js    (needs numpy and pillow)
# Packs the Blender passes into four web images plus the positions the show needs.
import sys, io, json, base64, numpy as np
from PIL import Image
n, r, meta, out = np.load(sys.argv[1]), np.load(sys.argv[2]), json.load(open(sys.argv[3])), sys.argv[4]
def grow(rgb, a):                       # pull edge colour outwards so filtering never picks up black
    rgb = rgb.copy(); known = a > .5
    for _ in range(6):
        acc = np.zeros_like(rgb); cnt = np.zeros(a.shape)
        for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0)): k = np.roll(known, (dy, dx), (0, 1)); acc += np.roll(rgb, (dy, dx), (0, 1))*k[..., None]; cnt += k
        new = ~known & (cnt > 0); rgb[new] = acc[new]/cnt[new][:, None]; known |= new
    return rgb
c = n['rgba']; a = np.clip(c[..., 3], 0, 1); un = lambda x, a: x/np.maximum(a, .02)[..., None]
col = un(c[..., :3], a); k = np.clip(n['mist'][..., :1], 0, 1)*.60; col = col*(1-k)+np.array([.026, .016, .040])*k     # distance haze
col = grow(col, a); enc = lambda x, p: (np.clip(x, 0, 1)**p*255+.5).astype(np.uint8)
alb = grow(un(n['albedo'], a), a)*(1-k*.75)
rc = r['rgba']; rel = grow(un(rc[..., :3], np.clip(rc[..., 3], 0, 1)), rc[..., 3])
def webp(arr, q, size=None):
    im = Image.fromarray(arr); im = im.resize(size, Image.LANCZOS) if size else im; b = io.BytesIO(); im.save(b, 'WEBP', quality=q, method=6, **({'alpha_quality': 90} if arr.shape[2] == 4 else {})); print(im.size, len(b.getvalue())//1024, 'KB'); return 'data:image/webp;base64,'+base64.b64encode(b.getvalue()).decode()
h, w = a.shape
data = {'night': webp(np.dstack([enc(col/3, 1/2.2), enc(a, 1)]), 84), 'relief': webp(enc(rel, .5), 80), 'tint': webp(enc(alb, .5), 74, (w//2, h//2)),
        'mask': webp(np.dstack([enc(n['led'][..., 0], 1)]*3), 82), 'at': meta}
open(out, 'w').write('// Phnom Penh, modelled and rendered in Blender (see tools/): night view, light response, colours, tower lights,\n// and the points the fireworks start from.\nwindow.CITY='+json.dumps(data, separators=(',\n', ':'))+';\n')
