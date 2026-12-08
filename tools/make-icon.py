# Draws the app icon (web + Android) from the player's pixel face: the head fills the whole icon, lit from the
# top left with smooth shading on top. Where a launcher shows more than the head, its hair and skin carry on
# past the edge (in shadow) instead of a background colour.   usage: python3 tools/make-icon.py
from PIL import Image, ImageDraw, ImageFilter
import numpy as np
FACE = [
    'aaaaaaaaaaaaaaaaaaaaaa', 'aaaaaaaaaaaaaaaaaaaaaa', 'aaaaaaaaaaaaaaaaaaaaaa', 'aaaaaaaaaaaaaaaaaaaaaa',
    'aaaaaaaaaaaaaaaaaaaaaa', 'aaaabaaaabaaaabaaaabaa', 'aabbbaabbbaabbbaabbbaa', 'aabbbbbbbbbbbbbbbbbbaa',
    'aabbbbbbbbbbbbbbbbbbaa', 'aabbccccbbbbbbccccbbaa', 'aabbbbbbbbbbbbbbbbbbaa', 'aabbdeeebbbbbbdeeebbaa',
    'bbbbdedebbbbbbdedebbbb', 'bbbbdeeebbbbbbdeeebbbb', 'bbbbdeeebbbbbbdeeebbbb', 'bbbbbbbbbbffbbbbbbbbbb',
    'bbbbbbbbbbbbbbbbbbbbbb', 'bbbbbbbbgbbbbgbbbbbbbb', 'bbbbbbbbggggggbbbbbbbb', 'bbbbbbbbbbbbbbbbbbbbbb',
    'bbbbbbbbbbbbbbbbbbbbbb', 'bbbbbbbbbbbbbbbbbbbbbb']
COL = {'a': (139, 74, 43), 'b': (242, 194, 154), 'c': (90, 46, 28), 'd': (255, 255, 255), 'e': (0, 0, 0), 'f': (196, 122, 74), 'g': (255, 122, 138)}
N = len(FACE)

def cell(gx, gy):
    """Flat colour of one pixel-art cell; cells outside the 22x22 face carry on its edge."""
    cx, cy = min(N - 1, max(0, gx)), min(N - 1, max(0, gy))
    return FACE[cy][cx]

def render(size, frac, circle=False):
    """Flat pixel-art face, then smooth lighting laid over it: brighter top left, darker bottom right, a soft
    shadow round the edges of the head and under the hair. frac: how much of the icon the face covers."""
    c = size * frac / N; off = (size - size * frac) / 2
    ys, xs = np.mgrid[0:size, 0:size] + 0.5
    gx = np.floor((xs - off) / c).astype(int); gy = np.floor((ys - off) / c).astype(int)
    keys = np.vectorize(cell)(gx, gy)
    rgb = np.zeros((size, size, 3)); hair = np.zeros((size, size))
    for k, col in COL.items(): rgb[keys == k] = col
    hair[keys == 'a'] = 1
    u, v = (xs - off) / (size * frac), (ys - off) / (size * frac)   # 0..1 across the face
    light = 1.14 - 0.26 * (u + v) / 2                                # from the top left
    e = np.minimum(np.minimum(u, v), np.minimum(1 - u, 1 - v))       # distance to the face's edge
    light *= 1 - 0.32 * np.exp(-np.maximum(e, 0) / 0.07)             # soft shadow round the edges
    light *= np.where(e < 0, np.clip(1 + e * 2.2, 0.55, 1), 1)       # past the edge (only a launcher's spare room)
    light += 0.16 * np.exp(-((u - 0.28) ** 2 + (v - 0.12) ** 2) / 0.02)  # sheen on the hair
    # the hair's soft shadow on the face
    hs = Image.fromarray((hair * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(c * 0.5))
    hs = np.roll(np.asarray(hs) / 255.0, int(c * 0.5), axis=0)
    light *= 1 - 0.28 * hs * (1 - hair)
    eyes = np.isin(keys, ['d', 'e'])
    light = np.where(eyes, 0.6 * light + 0.4, light)                 # eyes stay crisp
    out = np.clip(rgb * light[..., None], 0, 255).astype(np.uint8)
    img = Image.fromarray(out).convert('RGBA')
    if circle:
        m = Image.new('L', (size * 4, size * 4)); ImageDraw.Draw(m).ellipse((0, 0, size * 4 - 1, size * 4 - 1), fill=255)
        img.putalpha(m.resize((size, size), Image.LANCZOS))
    return img

if __name__ == '__main__':
    import os
    root = os.path.join(os.path.dirname(__file__), '..')
    for name, s in [('icon-512.png', 512), ('icon-192.png', 192), ('apple-touch-icon.png', 180)]:
        render(s, 1.0).convert('RGB').save(os.path.join(root, 'public', name))
    res = os.path.join(root, 'android/app/src/main/res')
    for d, s in [('mdpi', 48), ('hdpi', 72), ('xhdpi', 96), ('xxhdpi', 144), ('xxxhdpi', 192)]:
        render(s, 1.0).save(f'{res}/mipmap-{d}/ic_launcher.png')
        render(s, 1.0, circle=True).save(f'{res}/mipmap-{d}/ic_launcher_round.png')
        # adaptive icon layer (108dp, the middle 72dp shows): the face fills exactly the part that shows
        render(round(s * 108 / 48), 72 / 108).save(f'{res}/mipmap-{d}/ic_launcher_foreground.png')
    print('icons written')
