"""Grow a picture outward so its edges melt into the card - every original pixel stays 100% visible."""
import io, base64, numpy as np
from PIL import Image, ImageFilter
from functools import lru_cache

@lru_cache(maxsize=256)
def extended_png(path, w, h, pad):
    im = Image.open(path).convert("RGB").resize((w, h), Image.LANCZOS)
    a = np.array(im)
    P = np.pad(a, ((pad, pad), (pad, pad), (0, 0)), mode="reflect")
    Pi = Image.fromarray(P)
    b1 = np.array(Pi.filter(ImageFilter.GaussianBlur(8))).astype(float)
    b2 = np.array(Pi.filter(ImageFilter.GaussianBlur(30))).astype(float)
    H, W = P.shape[:2]
    yy, xx = np.mgrid[0:H, 0:W]
    dx = np.maximum(np.maximum(pad - xx, xx - (W - 1 - pad)), 0)
    dy = np.maximum(np.maximum(pad - yy, yy - (H - 1 - pad)), 0)
    d = np.sqrt(dx ** 2 + dy ** 2) / pad          # 0 inside, 1 at outer edge
    d = np.clip(d, 0, 1)[..., None]
    t1 = np.clip(d * 4, 0, 1)                     # quickly soften mirrored detail
    mix = (1 - t1) * b1 + t1 * b2
    out = np.where(d > 0, mix, P.astype(float))
    alpha = np.clip(1 - d[..., 0] ** 1.3, 0, 1) * 255
    alpha[d[..., 0] == 0] = 255
    rgba = np.dstack([out, alpha]).astype(np.uint8)
    buf = io.BytesIO(); Image.fromarray(rgba, "RGBA").save(buf, "PNG", optimize=False)
    return base64.b64encode(buf.getvalue()).decode()

def fit(path, maxw, maxh):
    iw, ih = Image.open(path).size
    s = min(maxw / iw, maxh / ih)
    return round(iw * s), round(ih * s)
