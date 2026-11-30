"""Finds free-licence photos on Wikimedia Commons for the Real or AI? game, politely (one request
every few seconds; the Commons API turned this machine away, so it reads the ordinary pages):
search each subject in subjects.json, read each file's licence and author from its page, and
download a preview of the ones with a licence that allows reuse into raw/real/. Writes
candidates.json; pick the photos with your own eyes, then list them in photos.json."""
import hashlib, json, os, re, subprocess, time, urllib.parse
UA = 'SparkplayRealOrAI/0.1 (kids game picture set; one-off script)'
BASE = 'https://commons.wikimedia.org/w/index.php?'
LICENCES = [  # (wikitext template, credit text)
    (r'cc-zero|cc0', 'CC0'), (r'pd-self|pd-author|pd-user|public domain|pd-usgov|pd-old', 'Public domain'),
    (r'cc-by-sa-4\.0', 'CC BY-SA 4.0'), (r'cc-by-4\.0', 'CC BY 4.0'), (r'cc-by-sa-3\.0', 'CC BY-SA 3.0'),
    (r'cc-by-3\.0', 'CC BY 3.0'), (r'cc-by-sa-2\.5', 'CC BY-SA 2.5'), (r'cc-by-2\.5', 'CC BY 2.5'),
    (r'cc-by-sa-2\.0', 'CC BY-SA 2.0'), (r'cc-by-2\.0', 'CC BY 2.0')]
def fetch(params, out=None):
    time.sleep(3)
    args = ['curl', '-sSL', '-A', UA, BASE + urllib.parse.urlencode(params)]
    if out: args += ['-o', out]
    return subprocess.check_output(args).decode('utf8', 'replace') if not out else None
def licence(wikitext):
    low = wikitext.lower()
    for pattern, credit in LICENCES:
        if re.search(r'\{\{[^}]*(' + pattern + ')', low): return credit
    return None
def author(wikitext):
    m = re.search(r'\|\s*[Aa]uthor\s*=\s*(.+)', wikitext)
    if not m: return 'unknown'
    a = m.group(1).strip()
    a = re.sub(r'\[\[[^|\]]*\|([^\]]*)\]\]', r'\1', a)          # [[link|name]] -> name
    a = re.sub(r'\[\[(?:[^:\]]*:)?([^\]]*)\]\]', r'\1', a)      # [[User:name]] -> name
    a = re.sub(r'\[\S+ ([^\]]*)\]', r'\1', a)                   # [url name] -> name
    a = re.sub(r'\{\{[^}]*\}\}|<[^>]+>|\'\'+', '', a).strip()
    return a[:80] or 'unknown'
def thumb(name, width):
    """A Commons thumbnail's address on upload.wikimedia.org (the md5 path Commons uses)."""
    n = name.replace(' ', '_')
    h = hashlib.md5(n.encode()).hexdigest()
    q = urllib.parse.quote(n)
    return f'https://upload.wikimedia.org/wikipedia/commons/thumb/{h[0]}/{h[:2]}/{q}/{width}px-{q}'
subjects = json.load(open('subjects.json'))
try: res = json.load(open('candidates.json'))
except FileNotFoundError: res = {}
os.makedirs('raw/real', exist_ok=True)
for key, query in subjects.items():
    if res.get(key): continue
    html = fetch({'search': query, 'title': 'Special:Search', 'ns6': 1, 'fulltext': 1, 'limit': 20})
    titles = list(dict.fromkeys(re.findall(r'title="(File:[^"]+\.(?:jpg|jpeg|JPG|JPEG))"', html)))[:8]
    found = []
    for t in titles:
        raw = fetch({'title': t, 'action': 'raw'})
        lic = licence(raw)
        if not lic: continue
        name = t[5:]
        out = f'raw/real/{key}-{len(found)}.jpg'
        # A thumbnail can't be wider than the photo: try smaller sizes until one comes back.
        for width in (1280, 960, 640):
            subprocess.run(['curl', '-sSL', '-A', UA, '-o', out, thumb(name, width)])
            if open(out, 'rb').read(3) == b'\xff\xd8\xff': break
            time.sleep(3)
        else:
            continue
        time.sleep(3)
        found.append({'file': name, 'preview': out, 'licence': lic, 'author': author(raw),
                      'page': 'https://commons.wikimedia.org/wiki/' + urllib.parse.quote(t.replace(' ', '_'))})
        if len(found) >= 4: break
    res[key] = found; print(key, len(found), flush=True)
    json.dump(res, open('candidates.json', 'w'), indent=1)
