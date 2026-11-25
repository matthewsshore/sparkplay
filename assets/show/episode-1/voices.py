import json, subprocess, os, concurrent.futures as cf
d = json.load(open('script.json'))
os.makedirs('voice', exist_ok=True)
jobs = []
for s in d['scenes']:
    for part in ('lines', 'after'):
        for i, (who, text) in enumerate(s.get(part, [])):
            jobs.append((f"voice/{s['id']}-{part}-{i}.mp3", who, text))
def tts(job):
    out, who, text = job
    if os.path.exists(out) and os.path.getsize(out) > 1000: return
    c = d['cast'][who]
    body = json.dumps({'model': 'gpt-4o-mini-tts', 'voice': c['voice'], 'input': text, 'instructions': c['style'], 'response_format': 'mp3'})
    r = subprocess.run(['curl', '-sS', '--max-time', '120', '-o', out, '-w', '%{http_code}', '-H', 'Authorization: Bearer sk-dummy',
                        '-H', 'content-type: application/json', '-d', body, 'https://api.openai.com/v1/audio/speech'], capture_output=True, text=True)
    print(out, r.stdout, flush=True)
with cf.ThreadPoolExecutor(6) as ex: list(ex.map(tts, jobs))
