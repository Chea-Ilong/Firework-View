# blender -b -P city_pack.py -- in.exr out.npz   (render passes to numpy)
import sys, numpy as np, OpenImageIO as oiio
a = sys.argv[sys.argv.index('--')+1:]; i = oiio.ImageInput.open(a[0]); ch = {}; k = 0
while i.seek_subimage(k, 0):
    s = i.spec(); d = i.read_image(k, 0, 0, s.nchannels, 'float').reshape(s.height, s.width, s.nchannels)
    for j, c in enumerate(s.channelnames): ch[c] = d[..., j]
    k += 1
print(sorted(ch))
pick = lambda *ends: np.stack([ch[next(c for c in ch if c.endswith(e))] for e in ends], -1).astype(np.float32)
one = lambda word: np.stack([ch[next(c for c in ch if word in c)]], -1).astype(np.float32)
np.savez(a[1], rgba=pick('Combined.R', 'Combined.G', 'Combined.B', 'Combined.A'), albedo=pick('Denoising Albedo.R', 'Denoising Albedo.G', 'Denoising Albedo.B'), mist=one('Mist'), led=one('.led'))
