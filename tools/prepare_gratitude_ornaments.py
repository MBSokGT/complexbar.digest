"""Extract painted ornaments and motifs from the saved transparent sprite sheets."""
from pathlib import Path
from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[1] / 'assets/issue6/ornaments'
COLORS = ['red', 'gold', 'burgundy', 'ivory', 'silver', 'copper']


def prepare(image, size, maximum, output):
    image = image.convert('RGBA')
    bounds = image.getchannel('A').point(lambda value: 255 if value > 8 else 0).getbbox()
    if bounds is None:
        raise ValueError(f'Empty sprite: {output}')
    x0, y0, x1, y1 = bounds
    crop = image.crop((max(0, x0-2), max(0, y0-2), min(image.width, x1+2), min(image.height, y1+2)))
    crop = ImageOps.contain(crop, maximum, Image.Resampling.LANCZOS)
    result = Image.new('RGBA', size, (0, 0, 0, 0))
    result.alpha_composite(crop, ((size[0]-crop.width)//2, (size[1]-crop.height)//2))
    result.save(output, 'WEBP', quality=92, method=6)
    assert result.getchannel('A').getextrema()[0] == 0


def cell(sheet, index, columns, rows):
    column, row = index % columns, index // columns
    return sheet.crop((round(column*sheet.width/columns), round(row*sheet.height/rows),
                       round((column+1)*sheet.width/columns), round((row+1)*sheet.height/rows)))


def main():
    for shape in ['round', 'drop', 'lantern']:
        with Image.open(ROOT / 'originals' / f'{shape}-sheet.png') as sheet:
            for index, color in enumerate(COLORS):
                prepare(cell(sheet, index, 3, 2), (400, 480), (368, 456), ROOT / f'{shape}-{color}.webp')
    with Image.open(ROOT / 'originals/motifs-sheet.png') as sheet:
        for index, pattern in enumerate(['snowflake', 'stripes', 'stars', 'dots', 'diamonds', 'waves']):
            prepare(cell(sheet, index, 4, 2), (256, 256), (224, 224), ROOT / f'motif-{pattern}.webp')
    with Image.open(ROOT / 'originals/fir-sprig.png') as image:
        prepare(image, (256, 256), (224, 224), ROOT / 'motif-branches.webp')
    assets = list(ROOT.glob('*.webp'))
    print(f'{len(assets)} transparent assets, {sum(p.stat().st_size for p in assets):,} bytes')


if __name__ == '__main__':
    main()
