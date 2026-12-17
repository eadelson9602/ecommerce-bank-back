#!/usr/bin/env python3
"""Genera variantes AVIF y WebP del catálogo y el manifiesto del seed."""

import hashlib
import json
from io import BytesIO
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
SOURCES = Path(__file__).resolve().parent / "catalog-sources"
MEDIA = ROOT / "public" / "media"
MANIFEST = ROOT / "src" / "catalog" / "catalog-media.json"
WIDTHS = (480, 768, 1200)
TARGET_RATIO = (4, 3)

PRODUCTS = [
    {
        "name": "Café de origen",
        "description": "Grano tostado medio, con notas de cacao y panela. Bolsa de 250 g.",
        "priceInCents": 1_850_000,
        "onHand": 12,
        "reserved": 2,
        "source": "cafe-origen.jpg",
    },
    {
        "name": "Taza de cerámica",
        "description": "Taza de 300 ml con esmalte mate. Apta para café y lavavajillas.",
        "priceInCents": 4_200_000,
        "onHand": 8,
        "reserved": 7,
        "source": "taza-ceramica.jpg",
    },
    {
        "name": "Prensa francesa",
        "description": "Vidrio y acero para 600 ml. El émbolo separa el grano del café.",
        "priceInCents": 9_600_000,
        "onHand": 5,
        "reserved": 1,
        "source": "prensa-francesa.jpg",
    },
    {
        "name": "Molino manual",
        "description": "Muelas de acero para moler en casa. Ajuste de fino a grueso.",
        "priceInCents": 12_800_000,
        "onHand": 3,
        "reserved": 3,
        "source": "molino-manual.jpg",
    },
]


def main() -> None:
    MEDIA.mkdir(parents=True, exist_ok=True)
    for stale in MEDIA.glob("*"):
        if stale.is_file():
            stale.unlink()
    MANIFEST.parent.mkdir(parents=True, exist_ok=True)
    MANIFEST.write_text(
        json.dumps([entry(product) for product in PRODUCTS], ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )


def entry(product: dict) -> dict:
    master = load_source(product["source"])
    webp = [variant(master, width, "webp") for width in WIDTHS]
    avif = [variant(master, width, "avif") for width in WIDTHS]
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


def load_source(name: str) -> Image.Image:
    path = SOURCES / name
    if not path.is_file():
        raise FileNotFoundError(f"Falta la imagen fuente del catálogo: {path}")
    with Image.open(path) as opened:
        image = opened.convert("RGB")
    return crop_to_ratio(image, TARGET_RATIO)


def crop_to_ratio(image: Image.Image, ratio: tuple[int, int]) -> Image.Image:
    target_w, target_h = ratio
    width, height = image.size
    current = width / height
    wanted = target_w / target_h
    if abs(current - wanted) < 0.01:
        return image
    if current > wanted:
        new_width = int(height * wanted)
        left = (width - new_width) // 2
        return image.crop((left, 0, left + new_width, height))
    new_height = int(width / wanted)
    top = (height - new_height) // 2
    return image.crop((0, top, width, top + new_height))


def variant(master: Image.Image, width: int, kind: str) -> str:
    height = width * TARGET_RATIO[1] // TARGET_RATIO[0]
    image = master.resize((width, height), Image.Resampling.LANCZOS)
    payload = encode(image, kind)
    digest = hashlib.sha256(payload).hexdigest()[:16]
    name = f"{digest}.{kind}"
    (MEDIA / name).write_bytes(payload)
    return f"/media/{name} {width}w"


def encode(image: Image.Image, kind: str) -> bytes:
    buffer = BytesIO()
    if kind == "webp":
        image.save(buffer, "WEBP", quality=78, method=4)
    else:
        image.save(buffer, "AVIF", quality=48)
    return buffer.getvalue()


if __name__ == "__main__":
    main()
