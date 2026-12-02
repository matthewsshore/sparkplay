"""Draws the Real or AI? game's AI pictures with OpenAI's image model (one-off, about $0.05 each)."""
import base64, json, os, subprocess, concurrent.futures as cf
prompts = json.load(open('ai_pictures.json'))
os.makedirs('raw', exist_ok=True)
SUFFIX = ' Bright, friendly and suitable for young children. No people, no text, no letters.'
def draw(item):
    key, prompt = item
    out = f'raw/{key}.png'
    if os.path.exists(out): return
    body = json.dumps({'model': 'gpt-image-2.6-flare', 'prompt': prompt + SUFFIX, 'size': '1536x1024', 'quality': 'medium', 'n': 1})
    r = subprocess.run(['curl', '-sS', '--max-time', '400', '-H', 'Authorization: Bearer sk-dummy', '-H', 'content-type: application/json',
                        '-d', body, 'https://api.openai.com/v1/images/generations'], capture_output=True, text=True)
    j = json.loads(r.stdout)
    if 'data' not in j: print(key, json.dumps(j)[:300], flush=True); return
    open(out, 'wb').write(base64.b64decode(j['data'][0]['b64_json'])); print(key, 'ok', flush=True)
with cf.ThreadPoolExecutor(4) as ex: list(ex.map(draw, prompts.items()))
