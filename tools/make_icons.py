"""Draws the app icons. Run from the project folder: python3 tools/make_icons.py"""
from PIL import Image, ImageDraw, ImageFilter
S = 1024
def grad(size, a, b):
    g = Image.new('RGB', (2, 2)); g.putdata([a, tuple((x + y) // 2 for x, y in zip(a, b)), tuple((x + y) // 2 for x, y in zip(a, b)), b]); return g.resize(size, Image.BICUBIC)
def card(img, cx, cy, w, h, ang, a, b, play=False):
    c = grad((w, h), a, b).convert('RGBA'); m = Image.new('L', (w * 2, h * 2)); ImageDraw.Draw(m).rounded_rectangle((0, 0, w * 2 - 1, h * 2 - 1), 150, fill=255); c.putalpha(m.resize((w, h), Image.LANCZOS))
    if play:
        k = 4; p = Image.new('L', (w * k // 2, h * k // 2)); d = ImageDraw.Draw(p); x, y, r = p.width * .53, p.height * .5, p.width * .19
        pts = [(x - r * .8, y - r), (x - r * .8, y + r), (x + r, y)]; d.polygon(pts, fill=255); d.line(pts + pts[:2], fill=255, width=46, joint='curve')
        c.paste((45, 20, 32, 255), (0, 0), p.resize((w, h), Image.LANCZOS))
    pad = Image.new('RGBA', (S, S)); pad.alpha_composite(c, (S // 2 - w // 2, S // 2 - h // 2)); pad = pad.rotate(ang, Image.BICUBIC, translate=(cx - S // 2, cy - S // 2))
    sh = Image.new('RGBA', (S, S), (10, 4, 14, 0)); sh.putalpha(pad.getchannel('A').point(lambda v: v * 45 // 100).resize((256, 256)).filter(ImageFilter.GaussianBlur(9)).resize((S, S))); img.alpha_composite(sh, (0, 22)); img.alpha_composite(pad)
def icon(scale=1.0):
    img = grad((S, S), (52, 34, 60), (20, 15, 26)).convert('RGBA'); k = lambda v: int(v * scale); c = S // 2
    card(img, c - k(120), c + k(14), k(400), k(540), 15, (146, 104, 214), (92, 62, 160)); card(img, c + k(120), c + k(14), k(400), k(540), -15, (244, 196, 120), (222, 134, 82)); card(img, c, c, k(430), k(570), 0, (255, 196, 170), (255, 150, 132), True)
    return img.convert('RGB')
a = icon()
for n, s in (('icon-512', 512), ('icon-192', 192), ('apple-touch-icon', 180)): a.resize((s, s), Image.LANCZOS).save(f'public/icons/{n}.png')
icon(.8).resize((512, 512), Image.LANCZOS).save('public/icons/maskable-512.png')
