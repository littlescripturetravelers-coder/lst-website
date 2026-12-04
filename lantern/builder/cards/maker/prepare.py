"""Clean art for the cards.
scene  -> fill the white rounded corners so the picture is a full clean rectangle
portrait -> cut the character out of its backdrop (nothing about the character is faded)"""
import sys, numpy as np, cv2
from pathlib import Path
from PIL import Image
from scipy import ndimage
OUT = Path(__file__).parent / "art_ready"; OUT.mkdir(exist_ok=True)

def clean_corners(src):
    a = np.array(Image.open(src).convert("RGB"))
    white = (a.min(axis=2) > 235)
    lab, _ = ndimage.label(white)
    h, w = white.shape
    ids = {lab[0, 0], lab[0, w-1], lab[h-1, 0], lab[h-1, w-1]} - {0}
    m = np.isin(lab, list(ids))
    # only accept small corner blobs (never big white areas of the picture)
    keep = np.zeros_like(m)
    for i in ids:
        blob = lab == i
        if blob.sum() < 0.01 * h * w: keep |= blob
    keep = ndimage.binary_dilation(keep, iterations=3)
    fixed = cv2.inpaint(a, keep.astype(np.uint8) * 255, 9, cv2.INPAINT_TELEA)
    return Image.fromarray(fixed), int(keep.sum())

_session = None
def cutout(src):
    global _session
    from rembg import remove, new_session
    if _session is None: _session = new_session("isnet-general-use")
    im = Image.open(src).convert("RGB")
    rgba = remove(im, session=_session, post_process_mask=True)
    bb = rgba.getbbox(); return rgba.crop(bb)

def prepare(src, kind):
    src = Path(src); dst = OUT / (src.stem + ("_cut" if kind == "portrait" else "_clean") + ".png")
    if not dst.exists():
        if kind == "portrait": cutout(src).save(dst)
        else: clean_corners(src)[0].save(dst)
    return str(dst)

if __name__ == "__main__":
    import json
    cards = json.load(open(Path(__file__).parent / "cards.json"))
    for c in cards:
        k = "portrait" if c["guide"] else "scene"
        print(c["n"], c["name"], k, prepare(c["art"], k))
    print(prepare(Path(__file__).parent / "raw/gabriel.png", "portrait"))
