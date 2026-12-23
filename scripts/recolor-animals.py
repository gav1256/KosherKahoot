#!/usr/bin/env python3
"""Draws the 200 animals again in other colours, for games with more than 200 players.

Reads public/animals/001.webp to 200.webp and writes the numbers after them
(201-400 is the second colour of 1-200, 401-600 the third, and so on), so
picture N always belongs to character number N.

    python3 scripts/recolor-animals.py          (needs Pillow and numpy)

COLOURS here x 200 must match MAX_CHARACTERS in lib/animals.mjs.
"""
import pathlib
import numpy as np
from PIL import Image

ANIMALS = 200
COLOURS = 5  # the original and four more
FOLDER = pathlib.Path(__file__).resolve().parent.parent / 'public' / 'animals'

# Hues (OKLCH degrees) an animal can be painted in. Each animal skips the ones
# it already has a lot of, so a green frog is never offered again in green.
HUES = [255, 0, 145, 305, 88, 45]
# Headband colour of each new set (the originals wear teal).
BANDS = ['#ffd23f', '#ff5c8a', '#ffffff', '#ff8a3d']

M1 = np.array([[0.4122214708, 0.5363325363, 0.0514459929], [0.2119034982, 0.6806995451, 0.1073969566], [0.0883024619, 0.2817188376, 0.6299787005]])
M2 = np.array([[0.2104542553, 0.7936177850, -0.0040720468], [1.9779984951, -2.4285922050, 0.4505937099], [0.0259040371, 0.4072456426, -0.4331498066]])


def to_lab(rgb):
    linear = np.where(rgb <= 0.04045, rgb / 12.92, ((rgb + 0.055) / 1.055) ** 2.4)
    return np.cbrt(linear @ M1.T) @ M2.T


def to_rgb(lab):
    linear = np.clip((lab @ np.linalg.inv(M2).T) ** 3 @ np.linalg.inv(M1).T, 0, 1)
    return np.where(linear <= 0.0031308, linear * 12.92, 1.055 * linear ** (1 / 2.4) - 0.055)


def distance(a, b):
    return np.abs((a - b + 180) % 360 - 180)


def hex_lab(value):
    return to_lab(np.array([int(value[i:i + 2], 16) / 255 for i in (1, 3, 5)]))


def recolour(image):
    pixels = np.asarray(image.convert('RGBA')).astype(float) / 255
    alpha, lab = pixels[..., 3:], to_lab(pixels[..., :3])
    light, chroma = lab[..., 0], np.hypot(lab[..., 1], lab[..., 2])
    hue = np.degrees(np.arctan2(lab[..., 2], lab[..., 1])) % 360
    band = np.clip((30 - distance(hue, 180)) / 10, 0, 1) * np.clip((chroma - 0.07) / 0.03, 0, 1) * np.clip((light - 0.45) / 0.1, 0, 1)

    # The animal's own main colour, from its coloured pixels.
    weight = chroma * (chroma > 0.04) * (light > 0.35) * alpha[..., 0] * (1 - band)
    angle = np.radians(hue)
    x, y = (weight * np.cos(angle)).sum(), (weight * np.sin(angle)).sum()
    own = np.degrees(np.arctan2(y, x)) % 360
    coloured = weight.sum() / max(1, (alpha[..., 0] > 0.5).sum()) > 0.02
    near = {h: weight[distance(hue, h) < 32].sum() / max(weight.sum(), 1e-9) if coloured else 0 for h in HUES}
    keep = sorted(HUES, key=lambda h: near[h] if near[h] > 0.2 else 0)[:COLOURS - 1]
    targets = [h for h in HUES if h in keep]

    # Dark animals are lifted a little, or their new colour would hardly show.
    body = (alpha[..., 0] > 0.5) & (band < 0.5) & (light > 0.24)
    lift = np.clip((0.55 - np.median(light[body])) * 0.75, 0, 0.18)
    paint = np.clip((light - 0.22) / 0.14, 0, 1)  # outlines and pupils stay dark
    for target, colour in zip(targets, BANDS):
        new_light = np.clip(light + lift * paint * np.clip((0.9 - light) / 0.3, 0, 1), 0, 1)
        # Enough colour for greys and whites too, less near white.
        floor = np.interp(new_light, [0.2, 0.45, 0.7, 0.9, 1], [0.03, 0.12, 0.13, 0.075, 0.045])
        new_chroma = np.maximum(floor, chroma * 0.85)
        shift = (hue - own + 180) % 360 - 180 if coloured else 0
        turned = np.radians(target + np.clip(shift, -60, 60) * 0.35 * np.clip(chroma / 0.06, 0, 1))
        painted = np.stack([new_light, new_chroma * np.cos(turned), new_chroma * np.sin(turned)], -1)
        out = lab + (painted - lab) * paint[..., None]
        ribbon = np.broadcast_to(hex_lab(colour), lab.shape).copy()
        ribbon[..., 0] = np.clip(ribbon[..., 0] + (light - 0.84) * 0.8, 0, 1)
        out = out + (ribbon - out) * band[..., None]
        yield Image.fromarray((np.concatenate([to_rgb(out), alpha], -1) * 255 + 0.5).astype(np.uint8), 'RGBA')


if __name__ == '__main__':
    for number in range(1, ANIMALS + 1):
        for turn, picture in enumerate(recolour(Image.open(FOLDER / f'{number:03d}.webp')), 1):
            picture.save(FOLDER / f'{number + turn * ANIMALS:03d}.webp', quality=80, method=4)
