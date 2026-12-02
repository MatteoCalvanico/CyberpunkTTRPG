#!/usr/bin/env python3
"""Extract selected illustrations and catalog references from a local CP2020 2.01 scan into local-art/.

Usage: python3 scripts/import-book-art.py "/path/to/your/book.pdf"
Requires pypdf and Pillow with WebP support. This tool runs entirely offline.
"""
import argparse
import hashlib
import json
import tempfile
from collections import defaultdict
from pathlib import Path

FINGERPRINT = "7f909b8ce3740b3a2499be9d1160b5cb9542985ab7a72311f9250ad4de3fe390"
ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "local-art"
LOCATIONS = ROOT / "src/data/bookLocations.json"

# The coordinates are thousandths of the scanned page. Page references below
# use printed numbers; printed page 1 is the fourth physical page in this scan.
# The shared Techies chapter introduces both professions on p. 12. Its inset
# illustrates this Medtechie entry without claiming the book labels a separate plate.
ROLES = {
    "rockerboy": (7, (70, 53, 706, 946)),
    "solo": (9, (99, 54, 700, 944)),
    "netrunner": (11, (142, 54, 715, 945)),
    "techie": (13, (70, 53, 719, 955)),
    "medtechie": (12, (493, 306, 927, 629)),
    "media": (15, (80, 53, 705, 946)),
    "cop": (17, (61, 58, 712, 954)),
    "corporate": (19, (67, 75, 710, 944)),
    "fixer": (21, (59, 85, 708, 949)),
    "nomad": (23, (77, 58, 701, 953)),
}
ITEMS = {
    "katana": (64, (110, 435, 182, 891)),
    "ronin": (65, (100, 730, 879, 915)),
    "binoculars": (71, (737, 692, 974, 861)),
}

# The full plates stay available to the role dialog. The wall displays the
# top of each plate, in boxes that are at most 1.4 times taller than wide.
PREVIEW_WIDTHS = {
    "roles": [192, 288, 384, 576],
    "cover": [48, 96, 192, 288],
    "logo": [180, 360, 540],
    "hero": [320, 448, 640, 960],
}


def scaled_box(image, box):
    left, top, right, bottom = box
    return (round(left * image.width / 1000), round(top * image.height / 1000),
            round(right * image.width / 1000), round(bottom * image.height / 1000))


def extract(reader, physical_page, box=None):
    page = reader.pages[physical_page - 1]
    if len(page.images) != 1:
        raise ValueError(f"Unexpected image layout on PDF page {physical_page}")
    image = page.images[0].image.convert("RGB")
    if physical_page == 68 and box == ITEMS["ronin"][1]:
        # The identifying caption shares the lower left of the Ronin panel.
        # Remove that caption in the page margin before cropping the illustration.
        from PIL import ImageDraw
        ImageDraw.Draw(image).rectangle(scaled_box(image, (35, 871, 472, 912)), fill="white")
    return image.crop(scaled_box(image, box)) if box else image


def save_webp(image, path, bounds):
    from PIL import Image
    image.thumbnail(bounds, Image.Resampling.LANCZOS)
    image.save(path, format="WEBP", quality=89, method=5)


def write_previews(image, staging, name, group):
    from PIL import Image
    if group == "roles":
        image = image.crop((0, 0, image.width, min(image.height, round(image.width * 1.4))))
    for width in PREVIEW_WIDTHS[group]:
        height = round(image.height * width / image.width)
        preview = image.resize((width, height), Image.Resampling.LANCZOS)
        preview.save(staging / f"{Path(name).stem}-{width}w.webp", format="WEBP",
                     quality=80 if group == "roles" else 84, method=5)


def extract_logo(cover):
    from PIL import Image, ImageChops, ImageDraw, ImageFilter

    # Pixel coordinates are specific to the fingerprinted 1224 × 1638 scan.
    # Isolate red ink, then recover the narrow white printed edge around it.
    art = cover.crop((0, 123, 1224, 458))
    red, green, _ = art.split()
    ink = ImageChops.subtract(red, green).point(lambda value: 255 if value >= 95 else 0)
    ImageDraw.Draw(ink).rectangle((830, 0, 1223, 28), fill=0)  # tip of the promotional starburst
    near_ink = ink.filter(ImageFilter.MaxFilter(17))
    highlights = red.point(lambda value: min(255, max(0, (value - 95) * 3)))
    alpha = ImageChops.multiply(near_ink, highlights)
    # Two white rules run behind the printed title. Where they intersect a
    # letter, restrict the extracted edge to its contour on neighboring rows.
    for top, bottom in ((36, 48), (296, 308)):
        above = alpha.crop((0, top - 1, art.width, top))
        below = alpha.crop((0, bottom + 1, art.width, bottom + 2))
        for y in range(top, bottom + 1):
            box = (0, y, art.width, y + 1)
            t = (y - top + 1) / (bottom - top + 2)
            contour = Image.blend(above, below, t).point(lambda value: 255 if value > 100 else 0)
            edge = ImageChops.darker(alpha.crop(box), contour)
            alpha.paste(ImageChops.lighter(edge, ink.crop(box)), (0, y))
    # Restore the small white TM beside the final letter.
    trademark = (1191, 50, 1214, 64)
    alpha.paste(highlights.crop(trademark), trademark[:2])
    art.putalpha(alpha)
    return art.crop(alpha.getbbox())


def write_references(reader, staging):
    locations = json.loads(LOCATIONS.read_text(encoding="utf-8"))
    by_page = defaultdict(list)
    manifest = {}
    for key, entries in locations.items():
        manifest[key] = []
        for index, entry in enumerate(entries):
            page = entry["page"]
            box = entry["box"]
            name = f"entry-{key}-{index + 1}.webp"
            manifest[key].append({"page": page, "file": name})
            by_page[page].append((name, box))

    # Several catalog entries share the same scanned page. Decode it once.
    for page, targets in by_page.items():
        scan = extract(reader, page + 3).convert("L")
        for name, box in targets:
            image = scan.crop(scaled_box(scan, box))
            save_webp(image, staging / name, (1500, 2100))
    return manifest


def generate(reader, staging):
    from PIL import Image
    cover = extract(reader, 1)
    logo = extract_logo(cover)
    hero = cover.crop(scaled_box(cover, (175, 426, 999, 818)))
    for image, name, group, bounds in (
            (logo, "book-logo.webp", "logo", (1250, 450)),
            (hero, "cover-detail.webp", "hero", (1400, 900)),
            (cover, "cover.webp", "cover", (1100, 1500))):
        write_previews(image, staging, name, group)
        save_webp(image, staging / name, bounds)

    manifest = {
        "cover": "cover.webp", "hero": "cover-detail.webp", "logo": "book-logo.webp",
        "roles": {}, "items": {}, "pages": {}, "itemPages": {},
        "previewWidths": PREVIEW_WIDTHS,
    }
    for role, (page, box) in ROLES.items():
        name = f"role-{role}.webp"
        image = extract(reader, page + 3, box)
        write_previews(image, staging, name, "roles")
        save_webp(image, staging / name, (765, 1300))
        manifest["roles"][role] = name
        manifest["pages"][role] = page
    for item, (page, box) in ITEMS.items():
        name = f"item-{item}.webp"
        art = extract(reader, page + 3, box)
        if item == "katana":
            art = art.transpose(Image.Transpose.ROTATE_90)
        save_webp(art, staging / name, (1100, 640))
        manifest["items"][item] = name
        manifest["itemPages"][item] = page
    manifest["references"] = write_references(reader, staging)
    (staging / "manifest.json").write_text(json.dumps(manifest, separators=(",", ":")) + "\n", encoding="utf-8")


def import_book(book):
    # Check before creating directories or changing an existing art pack. A
    # different printing or scan can have different pagination and borders.
    digest = hashlib.sha256()
    with book.open("rb") as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(chunk)
        if digest.hexdigest() != FINGERPRINT:
            raise ValueError("This PDF does not match the supported 254-page Cyberpunk 2020 "
                             "2.01 scan. Existing artwork was left untouched.")
        try:
            from pypdf import PdfReader
            from PIL import features
        except ModuleNotFoundError as error:
            raise ValueError("Install the optional dependencies with: python3 -m pip install pypdf Pillow") from error
        if not features.check("webp"):
            raise ValueError("This Pillow installation needs WebP support.")
        stream.seek(0)
        reader = PdfReader(stream)
        if len(reader.pages) != 254:
            raise ValueError("Unexpected page count for this edition.")

        OUTPUT.mkdir(exist_ok=True)
        with tempfile.TemporaryDirectory(prefix=".import-", dir=OUTPUT) as temp:
            staging = Path(temp)
            generate(reader, staging)
            # Every image is complete before publishing. The manifest is the
            # entry point for the app, and becomes visible last.
            for image in staging.glob("*.webp"):
                image.replace(OUTPUT / image.name)
            (staging / "manifest.json").replace(OUTPUT / "manifest.json")


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("pdf", type=Path, help="Local PDF of the supported edition")
    args = parser.parse_args()
    try:
        import_book(args.pdf.expanduser())
    except (OSError, ValueError) as error:
        parser.exit(1, f"Book art import: {error}\n")
    print(f"Imported logo, cover, scene, {len(ROLES)} role plates and {len(ITEMS)} equipment illustrations, and catalog references into {OUTPUT}")


if __name__ == "__main__":
    main()
