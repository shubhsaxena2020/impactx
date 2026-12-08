"""Create local contact sheets from the review's app screenshots (never reference images)."""
import sys
from pathlib import Path
from PIL import Image, ImageDraw

source = Path(sys.argv[1]).resolve()
output = Path(sys.argv[2]).resolve()
output.mkdir(parents=True, exist_ok=True)
files = sorted(source.glob('*.png'))
for start in range(0, len(files), 8):
    canvas = Image.new('RGB', (1280, 1480), '#dddde5')
    draw = ImageDraw.Draw(canvas)
    for i, path in enumerate(files[start:start + 8]):
        pic = Image.open(path).convert('RGB')
        pic.thumbnail((310, 700))
        x, y = (i % 4) * 320, (i // 4) * 740
        draw.text((x + 4, y + 4), path.stem, fill='#14142b')
        canvas.paste(pic, (x + (320 - pic.width) // 2, y + 30))
    path = output / f'sheet-{start // 8 + 1:02}.jpg'
    canvas.save(path, quality=90)
    print(path)
