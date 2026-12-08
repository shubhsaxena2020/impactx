from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
import json, math, html
out=Path('docs/intro-v2/shots/round2')
manifest=json.loads((out/'manifest.json').read_text())
font=ImageFont.truetype('C:/Windows/Fonts/arial.ttf',15)
for viewport in ['desktop','mobile']:
 files=[c['file'] for c in manifest['captures'] if c['file'].startswith(viewport)]
 cols,rows=(3,3) if viewport=='desktop' else (4,2)
 tw,th=(390,244) if viewport=='desktop' else (260,563)
 per=cols*rows
 for batch in range(math.ceil(len(files)/per)):
  sheet=Image.new('RGB',(cols*(tw+12)+12, rows*(th+43)+12),'#d8e0e6')
  draw=ImageDraw.Draw(sheet)
  for i,name in enumerate(files[batch*per:(batch+1)*per]):
   im=Image.open(out/name)
   expected=(1440,900) if viewport=='desktop' else (375,812)
   assert im.size==expected,(name,im.size)
   im.thumbnail((tw,th))
   x=12+(i%cols)*(tw+12);y=12+(i//cols)*(th+43)
   sheet.paste(im,(x,y))
   draw.text((x,y+th+7),name,fill='#102332',font=font)
  sheet.save(out/f'review-{viewport}-{batch+1}.jpg',quality=89)
items=''.join(f'<a href="{html.escape(c["file"])}"><img loading="lazy" src="{html.escape(c["file"])}"><span>{html.escape(c["file"])}</span></a>' for c in manifest['captures'])
(out/'index.html').write_text('<!doctype html><html lang="en"><meta charset="utf-8"><title>SevaSetu round 2 screenshot review</title><style>body{background:#07111b;color:#e1edf0;font:16px system-ui;margin:28px}main{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:24px}img{width:100%;height:auto}a{color:inherit;text-decoration:none}span{display:block;padding:10px}h1{font-size:28px}</style><h1>SevaSetu · Round 2 visual verification</h1><p>1440 × 900 desktop and 375 × 812 mobile. Click a frame to inspect the original.</p><main>'+items+'</main></html>',encoding='utf-8')
print('Reviewed dimensions:',len(manifest['captures']),'screenshots; sheets and gallery generated.')
