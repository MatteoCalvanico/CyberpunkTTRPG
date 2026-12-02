"""Rebuild the approved README banner using the extracted app header and role-wall scene."""
from pathlib import Path
from tempfile import TemporaryDirectory

from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[1]
SIZE = (1260, 204)


def main():
    width, height = SIZE
    art = ROOT / 'local-art'
    if not all((art / name).is_file() for name in ('cover-detail.webp', 'book-logo.webp')):
        raise SystemExit('Run scripts/import-book-art.py with the supported local rulebook first.')

    canvas = Image.new('RGB', SIZE, '#101010')
    # Match the role wall's 55% panel, 58% / 32% crop anchor and ink gradient.
    panel_width = round(width * 0.55)
    with Image.open(art / 'cover-detail.webp') as original:
        scene = ImageOps.fit(original.convert('RGB'), (panel_width, height),
                             method=Image.Resampling.LANCZOS, centering=(0.58, 0.32))
    canvas.paste(scene, (width - panel_width, 0))
    mask = Image.new('L', (width, 1))
    stops = [(0, 255), (.42, 255), (.50, 219), (.68, 0), (1, 0)]
    for (start, a), (end, b) in zip(stops, stops[1:]):
        left, right = round(start * width), round(end * width)
        for x in range(left, right):
            mask.putpixel((x, 0), round(a + (b - a) * (x - left) / (right - left)))
    canvas.paste('#171717', (0, 0, width, height), mask.resize(SIZE))

    with Image.open(art / 'book-logo.webp') as original:
        mark = original.convert('RGBA')
    mark.thumbnail((round(width * 0.37), round(height * 0.72)), Image.Resampling.LANCZOS)
    canvas.paste(mark, (round(width * 0.035), (height - mark.height) // 2), mark)

    output = ROOT / 'docs/readme/role-wall.webp'
    with TemporaryDirectory(dir=output.parent) as temp:
        result = Path(temp) / output.name
        canvas.save(result, 'WEBP', quality=91, method=5)
        result.replace(output)
    print(output)


if __name__ == '__main__':
    main()
