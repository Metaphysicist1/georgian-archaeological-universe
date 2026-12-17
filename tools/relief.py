"""Render a shaded relief from Mapzen Terrarium encoded heights, Web Mercator z8."""

import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter

cache = Path(".cache")
out = Path("public/assets")
z = 256 * 256
x0, y0 = 154 * 256, 91 * 256
height, width = 8 * 256, 10 * 256
earth = json.loads((cache / "world.json").read_text())
geo = next(i for i in earth["features"] if i["properties"]["ADMIN"] == "Georgia")


def project(pair):
    lon, lat = pair
    return (lon / 360 + 0.5) * z - x0, (
        0.5 - np.arcsinh(np.tan(np.radians(lat))) / (2 * np.pi)
    ) * z - y0


border = [project(p) for p in geo["geometry"]["coordinates"][0]]
mask = Image.new("L", (width, height))
ImageDraw.Draw(mask).polygon(border, fill=255)
tiles = np.vstack(
    [
        np.hstack(
            [
                np.asarray(Image.open(cache / f"{x}-{y}.png"))[:, :, :3]
                for x in range(154, 164)
            ]
        )
        for y in range(91, 99)
    ]
).astype("float32")
elev = np.maximum(
    0, tiles[:, :, 0] * 256 + tiles[:, :, 1] + tiles[:, :, 2] / 256 - 32768
)


def shade(a):
    dy, dx = np.gradient(a)
    return (dx * 0.62 + dy * 0.78 + 50) / np.sqrt(dx * dx + dy * dy + 18500)


light = shade(elev) * 0.7 + shade(gaussian_filter(elev, 2)) * 0.3
ridge = (0.28 + elev / 3900) * np.clip(0.46 + light, 0.02, 1.55)
inside = np.asarray(mask) / 255
land = gaussian_filter((elev > 0).astype(float), 1)
rgb = np.stack(
    [
        water * (1 - land) + land * (base + ridge * high) * (0.48 + inside * 0.52)
        for water, base, high in [(7, 23, 108), (23, 40, 107), (33, 49, 94)]
    ],
    axis=2,
)
draw = Image.fromarray(np.uint8(np.clip(rgb, 0, 255)))
ImageDraw.Draw(draw).line(border, fill=(178, 154, 109), width=2)
draw.save(out / "relief.webp", quality=94)
