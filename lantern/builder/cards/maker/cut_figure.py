"""Cut one figure out of a character sheet (several poses on one plain backdrop) into a transparent PNG.

No neural net: the backdrop is a single colour, so the figure is whatever is not that colour. Holes are filled (a white robe
on a cream backdrop is "backdrop-like" inside), the edge is softened a little, and the other poses are left behind.
    python3 cut_figure.py sheet.jpg raw/gabriel --x 420 800 [--head 0.36]
writes raw/gabriel.png (the whole figure) and raw/gabriel-head.png (its top --head fraction, fading out at the bottom,
for the back of a card).  --x gives the left and right edges of the pose wanted (its centre must lie between them).
"""
import argparse
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage as ndi

def cut(sheet, xlo, xhi, thr=40, margin=12):
    a = np.array(Image.open(sheet).convert("RGB")).astype(float)
    h, w, _ = a.shape
    border = np.concatenate([a[:15].reshape(-1, 3), a[-15:].reshape(-1, 3), a[:, :15].reshape(-1, 3), a[:, -15:].reshape(-1, 3)])
    bg = np.median(border, axis=0)
    m = ndi.binary_closing(np.abs(a - bg).sum(axis=2) > thr, iterations=2)
    lab, n = ndi.label(m)
    keep = np.zeros(m.shape, bool)
    for i, sl in enumerate(ndi.find_objects(lab), 1):
        if int((lab[sl] == i).sum()) < 1500: continue
        cx = (sl[1].start + sl[1].stop) / 2
        if xlo <= cx <= xhi: keep |= (lab == i)
    keep = ndi.binary_dilation(ndi.binary_fill_holes(keep), iterations=3)
    alpha = ndi.gaussian_filter(keep.astype(float), 2.2)
    ys, xs = np.where(keep)
    box = (max(xs.min() - margin, 0), max(ys.min() - margin, 0), min(xs.max() + margin, w), min(ys.max() + margin, h))
    rgba = np.dstack([a, alpha * 255]).clip(0, 255).astype("uint8")
    return Image.fromarray(rgba, "RGBA").crop(box)

def head(im, frac):
    h = int(im.height * frac); top = im.crop((0, 0, im.width, h))
    fade = np.ones(h); f = max(int(h * 0.22), 1); fade[h - f:] = np.linspace(1, 0, f)
    al = (np.array(top.getchannel("A")).astype(float) * fade[:, None]).astype("uint8")
    top.putalpha(Image.fromarray(al)); return top

if __name__ == "__main__":
    p = argparse.ArgumentParser(); p.add_argument("sheet"); p.add_argument("out")
    p.add_argument("--x", nargs=2, type=int, required=True); p.add_argument("--head", type=float, default=0.36)
    o = p.parse_args()
    im = cut(o.sheet, *o.x); im.save(o.out + ".png", optimize=True)
    hd = head(im, o.head); hd.save(o.out + "-head.png", optimize=True)
    print(o.out + ".png", im.size, "|", o.out + "-head.png", hd.size)
