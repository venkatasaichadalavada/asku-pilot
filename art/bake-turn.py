"""Makes the pictures of Asku's head turning, with his cap on, from Rentuku's own turning pictures of him.
Usage: python3 bake-turn.py <folder with asku_turn_*.imageset> <cap tool> <out folder>
The turned head goes over his own body, so only the head is kept: a rounded shape that ends at the chin."""
import subprocess, sys, os, tempfile
from concurrent.futures import ThreadPoolExecutor
from PIL import Image, ImageChops, ImageDraw, ImageFilter
SRC, CAP, OUT = sys.argv[1:4]; N = 400; os.makedirs(OUT, exist_ok=True)
def load(n): return Image.open(f"{SRC}/{n}.imageset/{n}.png").convert("RGBA")
def shape():
    # In 720 pixels: centre (360, 314), 184 to each side and 145 up and down, softly squared like his head.
    im = Image.new("L", (720, 720)); px = im.load()
    for y in range(720):
        for x in range(720):
            d = (abs(x - 360) / 194) ** 2.6 + (abs(y - 308) / 148) ** 2.6
            px[x, y] = 255 if d <= 1 else 0
    return im.filter(ImageFilter.GaussianBlur(1.6))
HEAD = shape()
def closed(base, lashes):
    """The skin over both eyes, grown in from around them, with the closed lids on top."""
    face = (0, 262, 720, 366); part = base.crop(face).convert("RGB"); dark = part.convert("L").point(lambda v: 255 if v < 120 else 0).filter(ImageFilter.MaxFilter(13)); skin = ImageChops.invert(dark)
    # Only the eyes: the mouth and the dark rim of the coat stay.
    eyes = lashes.crop(face).split()[3].point(lambda v: 255 if v > 40 else 0).filter(ImageFilter.MaxFilter(51)).filter(ImageFilter.MaxFilter(9)); dark = ImageChops.multiply(dark, eyes); wide = dark.filter(ImageFilter.MaxFilter(11))
    black = Image.new("RGB", part.size); r = ImageFilter.GaussianBlur(16); num = Image.composite(part, black, skin).filter(r); den = skin.filter(r)
    fill = Image.merge("RGB", [Image.eval(Image.new("L", part.size), lambda _: 0)] * 3); a, b, c = num.load(), den.load(), fill.load()
    for y in range(part.height):
        for x in range(part.width):
            if wide.getpixel((x, y)) and b[x, y]: c[x, y] = tuple(min(255, int(v * 255 / b[x, y])) for v in a[x, y])
    patch = fill.convert("RGBA"); patch.putalpha(dark.filter(ImageFilter.GaussianBlur(1.5))); im = Image.new("RGBA", (720, 720)); im.paste(patch, face[:2]); im.putalpha(ImageChops.multiply(im.split()[3], base.split()[3])); im.alpha_composite(lashes); return im
def one(a):
    n = f"asku_turn_{'m' if a < 0 else 'p'}{abs(a)}"; base = load(n); alpha = ImageChops.multiply(base.split()[3], HEAD)
    head = base.copy(); head.putalpha(alpha); coat = base.copy(); coat.putalpha(ImageChops.multiply(alpha, load(n + "__mask").split()[3])); lids = closed(base, load(n + "__blink"))
    t = tempfile.mktemp(suffix=".png"); subprocess.run([CAP, t, "5.5", "2.33", "0", "720", str(a)], check=True)
    cap = Image.open(t).convert("RGBA").resize((720, 720), Image.LANCZOS); os.remove(t); k = 3.5 / 5.5
    sh = ImageChops.offset(cap.split()[3].filter(ImageFilter.GaussianBlur(11 * k)), 0, int(13 * k)); sh = ImageChops.multiply(sh, alpha).point(lambda v: int(v * .42))
    dark = Image.new("RGBA", (720, 720), (60, 22, 4, 0)); dark.putalpha(sh); top = Image.new("RGBA", (720, 720)); top.alpha_composite(dark); top.alpha_composite(cap)
    for s, im in (("", head), ("_coat", coat), ("_lids", lids), ("_cap", top)): im.resize((N, N), Image.LANCZOS).save(f"{OUT}/{a}{s}.webp", quality=88, method=6)
with ThreadPoolExecutor(4) as pool: list(pool.map(one, [a for a in range(-24, 25, 2) if a]))
