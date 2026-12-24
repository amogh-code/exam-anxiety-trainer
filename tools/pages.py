# Writes the parts every page repeats (head, answer slip, ending) around pages/*.html, so they can't drift apart.
#   python3 tools/pages.py
import re, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
ITEMS = [('index.html', './', 'A', 'Home', 'Home'), ('product.html', 'product.html', 'B', 'Product', 'Product'), ('about.html', 'about.html', 'C', 'About', 'About'), ('made.html', 'made.html', 'D', 'How it’s made', 'Made')]
def slip(name):
    rows = ''.join(f'\n  <a href="{href}"{" aria-current=\"page\"" if name == page else ""}><i>{letter}</i><span class="long">{long}</span><span class="short" aria-hidden="true">{short}</span></a>' for page, href, letter, long, short in ITEMS)
    return f'<nav class="slip" aria-label="Pages"><span class="under"></span>{rows}\n  <a class="go" href="play.html" data-touch>Start</a>\n</nav>'
HEAD = '''<!doctype html>
<html lang="en"{klass}>
<head>
<meta charset="utf-8">{early}
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>{title}</title>
<meta name="description" content="{what}">
<meta name="author" content="Amogh Sai Krishnan">
<meta name="theme-color" content="{colour}">
<meta property="og:title" content="{title}">
<meta property="og:description" content="{what}">
<meta property="og:image" content="https://amogh-code.github.io/exam-anxiety-trainer/shots/hall.jpg">
<meta property="og:url" content="https://amogh-code.github.io/exam-anxiety-trainer/{url}">
<meta property="og:type" content="website">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="icon.svg" type="image/svg+xml">
<link rel="preload" href="assets/fonts/khand-latin-700.woff2" as="font" type="font/woff2" crossorigin>
{styles}
<script type="module" src="src/{script}.js"></script>
</head>
<body>
'''
FOOT = '\n<script src="https://amogh-code.github.io/signature.js" defer></script>\n</body>\n</html>\n'
for f in sorted((root / 'pages').glob('*.html')):
    text = f.read_text(); meta, body = text.split('---\n', 1); m = dict(l.split(': ', 1) for l in meta.strip().splitlines())
    styles = '\n'.join(f'<link rel="stylesheet" href="src/{s}.css">' for s in m['styles'].split())
    early = "\n<script>if(/^#(map|pick|lab)/.test(location.hash))location.replace('play.html'+location.search+location.hash)</script>" if f.name == 'index.html' else ''
    out = HEAD.format(klass=f' class="{m["class"]}"' if 'class' in m else '', early=early, title=m['title'], what=m['what'], colour=m.get('colour', '#a9cbb8'), url='' if f.name == 'index.html' else f.name, styles=styles, script=m['script'])
    out += body.replace('<!--slip-->', slip(f.name)).replace('<!--help-->', 'If it ever feels like too much, <a href="tel:14416">call 14416</a>. <span class="one">Tele-MANAS</span>, India, free, day and night.').strip() + FOOT
    (root / f.name).write_text(out); print(f.name, len(out))
