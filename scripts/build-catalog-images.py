#!/usr/bin/env python3
"""Genera variantes AVIF y WebP del catálogo y el manifiesto del seed."""

import hashlib
import json
from io import BytesIO
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
MEDIA = ROOT / "public" / "media"
MANIFEST = ROOT / "src" / "catalog" / "catalog-media.json"
WIDTHS = (480, 768, 1200)

PRODUCTS = [
    {
        "name": "Café de origen",
        "description": "Grano tostado medio, con notas de cacao y panela. Bolsa de 250 g.",
        "priceInCents": 1_850_000,
        "onHand": 12,
        "reserved": 2,
        "color": (111, 78, 55),
        "accent": (212, 163, 115),
    },
    {
        "name": "Taza de cerámica",
        "description": "Taza de 300 ml con esmalte mate. Apta para café y lavavajillas.",
        "priceInCents": 4_200_000,
        "onHand": 8,
        "reserved": 7,
        "color": (232, 220, 200),
        "accent": (176, 137, 104),
    },
    {
        "name": "Prensa francesa",
        "description": "Vidrio y acero para 600 ml. El émbolo separa el grano del café.",
        "priceInCents": 9_600_000,
        "onHand": 5,
        "reserved": 1,
        "color": (47, 62, 70),
        "accent": (168, 184, 176),
    },
    {
        "name": "Molino manual",
        "description": "Muelas de acero para moler en casa. Ajuste de fino a grueso.",
        "priceInCents": 12_800_000,
        "onHand": 3,
        "reserved": 3,
        "color": (90, 74, 66),
        "accent": (196, 149, 106),
    },
]


def main() -> None:
    MEDIA.mkdir(parents=True, exist_ok=True)
    MANIFEST.parent.mkdir(parents=True, exist_ok=True)
    MANIFEST.write_text(json.dumps([entry(product) for product in PRODUCTS], ensure_ascii=False, indent=2) + "\n")


def entry(product: dict) -> dict:
    webp = [variant(product, width, "webp") for width in WIDTHS]
    avif = [variant(product, width, "avif") for width in WIDTHS]
    return {
        "name": product["name"],
        "description": product["description"],
        "priceInCents": product["priceInCents"],
        "onHand": product["onHand"],
        "reserved": product["reserved"],
        "imageSrc": webp[1].split()[0],
        "imageSrcSet": ", ".join(webp),
        "imageAvifSrcSet": ", ".join(avif),
        "imageWidth": 1200,
        "imageHeight": 900,
    }


def variant(product: dict, width: int, kind: str) -> str:
    image = paint(width, width * 3 // 4, product["color"], product["accent"])
    payload = encode(image, kind)
    digest = hashlib.sha256(payload).hexdigest()[:16]
    name = f"{digest}.{kind}"
    (MEDIA / name).write_bytes(payload)
    return f"/media/{name} {width}w"


def paint(width: int, height: int, color: tuple[int, int, int], accent: tuple[int, int, int]) -> Image.Image:
    image = Image.new("RGB", (width, height), color)
    draw = ImageDraw.Draw(image)
    band = width // 6
    for index in range(0, 6, 2):
        draw.rectangle((index * band, 0, (index + 1) * band, height), fill=accent)
    draw.ellipse((width * 0.28, height * 0.18, width * 0.72, height * 0.82), fill=color)
    return image


def encode(image: Image.Image, kind: str) -> bytes:
    buffer = BytesIO()
    if kind == "webp":
        image.save(buffer, "WEBP", quality=72, method=4)
    else:
        image.save(buffer, "AVIF", quality=42)
    return buffer.getvalue()


if __name__ == "__main__":
    main()
