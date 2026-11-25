import json, subprocess, base64, sys, os, concurrent.futures as cf
d = json.load(open('script.json'))
STYLE = ("Art style: a cozy 3D animated show for kids, like a polished animated film: smooth rounded shapes with soft bevels, "
         "slightly chunky toy-like proportions, clean soft materials, warm bright saturated colors, gentle soft light. "
         "Wide cinematic framing: keep every character and important thing away from the very top and bottom edges. "
         "No text, letters, numbers or words anywhere in the picture.")
os.makedirs('pics', exist_ok=True)
def run(args, out):
    r = subprocess.run(['curl', '-sS', '--max-time', '400', *args], capture_output=True, text=True)
    try: j = json.loads(r.stdout)
    except Exception: raise SystemExit(f'{out}: {r.stdout[:300]} {r.stderr[:300]}')
    if 'data' not in j: raise SystemExit(f'{out}: {json.dumps(j)[:400]}')
    open(out, 'wb').write(base64.b64decode(j['data'][0]['b64_json']))
    u = j.get('usage', {}); print(out, u.get('input_tokens'), u.get('output_tokens'), flush=True)
H = ['-H', 'Authorization: Bearer sk-dummy']
def sheet():
    body = json.dumps({'model': 'gpt-image-2.6-flare', 'prompt': d['sheet'] + ' ' + STYLE, 'size': '1536x1024', 'quality': 'medium', 'n': 1})
    run([*H, '-H', 'content-type: application/json', '-d', body, 'https://api.openai.com/v1/images/generations'], 'pics/sheet.png')
def scene(s):
    prompt = ("Use the exact characters from the reference character sheet, with the same shapes, colors and details "
              "(PIXEL the blue robot with the sparkle star, BUILDER the orange robot with the hard hat, TESTER the green robot "
              "with the controller and monocle, ARTIST the pink robot with the beret and brush, and the purple cloud dragon). "
              "Show ONLY the characters this scene names; leave everyone else out. Scene: " + s['picture'] + ' ' + STYLE)
    run([*H, '-F', 'model=gpt-image-2.6-flare', '-F', 'size=1536x1024', '-F', 'quality=medium',
         '--form-string', f'prompt={prompt}', '-F', 'image[]=@pics/sheet.png;type=image/png',
         'https://api.openai.com/v1/images/edits'], f"pics/{s['id']}.png")
which = sys.argv[1:]
if 'sheet' in which: sheet()
ids = [w for w in which if w != 'sheet']
todo = [s for s in d['scenes'] if (ids == ['all']) or s['id'] in ids]
with cf.ThreadPoolExecutor(4) as ex:
    for f in [ex.submit(scene, s) for s in todo]: f.result()
