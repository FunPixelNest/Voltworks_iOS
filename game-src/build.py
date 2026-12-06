import re, os, pathlib
d = pathlib.Path(__file__).parent
t = (d / 'template.html').read_text()
def strip_exports(s):
    return re.sub(r"\nif \(typeof module !== 'undefined'\).*\n?", "\n", s)
ext = ''.join(strip_exports((d / f).read_text()) + '\n' for f in ('campaign.js', 'extreme.js') if (d / f).exists())
t = t.replace('/*LEVELS*/', '/*LEVELS*/\n' + ext, 1) if ext else t
for key, f in [('ENGINE', 'engine.js'), ('LEVELS', 'levels.js'), ('PAINT', 'paint.js'), ('DAILY', 'dailies.js'), ('CLOUD', 'cloud.js'), ('MONEY', 'money.js'), ('SKILLZ', 'skillz.js'), ('APP', 'app.js')]:
    t = t.replace('/*' + key + '*/', strip_exports((d / f).read_text()))
# The Skillz app (cash and practice tournaments only, no level list) is the same game with SKILLZ_ONLY on.
skillz_only = os.environ.get('CF_SKILLZ_ONLY') == '1'
t = t.replace('/*FLAGS*/', 'const SKILLZ_ONLY = ' + ('true' if skillz_only else 'false') + ';')
(d / 'voltworks.html').write_text(t)
(d / 'voltworks_test.html').write_text('<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"></head><body>' + t + '</body></html>')
print('built', len(t), 'bytes')
