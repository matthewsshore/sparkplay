import json, subprocess, os
d = json.load(open('script.json'))
SFX = '../../../assets/sounds/sfx/'
os.makedirs('seg', exist_ok=True)
def dur(f): return float(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',f]))
AOUT = 'aformat=sample_rates=48000:channel_layouts=stereo'
def encode(inputs, vfilter, audio, T, out):
    # audio: list of (file, start_seconds, volume)
    args = ['ffmpeg','-v','error','-y', *inputs]
    n = sum(1 for a in inputs if a == '-i')
    fc = [vfilter]
    labels = []
    for k, (f, st, vol) in enumerate(audio):
        args += ['-i', f]
        ms = int(st*1000)
        fc.append(f'[{n+k}:a]{AOUT},volume={vol},adelay={ms}|{ms}[a{k}]'); labels.append(f'[a{k}]')
    fc.append(f'{"".join(labels)}amix=inputs={len(labels)}:normalize=0,apad,atrim=0:{T:.3f}[aout]')
    args += ['-filter_complex', ';'.join(fc), '-map','[vout]','-map','[aout]','-t',f'{T:.3f}',
             '-c:v','libx264','-preset','medium','-crf','20','-pix_fmt','yuv420p','-r','30','-c:a','aac','-b:a','160k','-ar','48000', out]
    subprocess.run(args, check=True)
segs = []
# Intro card
T = 5.0
encode(['-loop','1','-framerate','30','-t',str(T),'-i','ov/intro.png'],
       f'[0]fade=in:0:15,fade=out:st={T-0.4}:d=0.4[vout]', [(SFX+'whoosh.m4a',0.3,0.6)], T, 'seg/00-intro.mp4'); segs.append('seg/00-intro.mp4')
for s in d['scenes']:
    t = 0.6; ovs = []; audio = []
    def lines(part):
        global t
        for i, _ in enumerate(s.get(part, [])):
            f = f"voice/{s['id']}-{part}-{i}.mp3"; L = dur(f)
            audio.append((f, t, 1.0)); ovs.append((f"ov/{s['id']}-{part}-{i}.png", t, t+L+0.35)); t += L + 0.5
    lines('lines')
    if s.get('tap'):
        ovs.append((f"ov/{s['id']}-tap.png", t, t+3.4)); audio.append((SFX+'click.m4a', t, 0.5))
        ovs.append((f"ov/{s['id']}-tap2.png", t+3.4, t+4.6)); audio.append((SFX+'twinkle.m4a', t+3.4, 0.7)); t += 4.8
    lines('after')
    T = t + 0.5; N = int(T*30)
    inputs = ['-i', f"pics/{s['id']}.png", '-loop','1','-framerate','30','-t',f'{T:.3f}','-i', f"ov/{s['id']}-base.png"]
    for (f,_,_) in ovs: inputs += ['-loop','1','-framerate','30','-t',f'{T:.3f}','-i', f]
    zin = 1.0 if int(s['id'][1:]) % 2 else 1.07; zstep = 0.07 if zin == 1.0 else -0.07
    v = [f"[0]scale=3840:2560,zoompan=z='{zin}+{zstep}*on/{N}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d={N}:s=1920x1280:fps=30,crop=1920:1080:0:100,fade=in:0:8,fade=out:st={T-0.3:.3f}:d=0.3[b0]",
         "[b0][1]overlay=0:0[c0]"]
    prev = 'c0'
    for k, (_, a, b) in enumerate(ovs):
        v.append(f"[{prev}][{k+2}]overlay=0:0:enable='between(t,{a:.3f},{b:.3f})'[c{k+1}]"); prev = f'c{k+1}'
    v[-1] = v[-1].rsplit('[',1)[0] + '[vout]'
    out = f"seg/{s['id']}.mp4"; encode(inputs, ';'.join(v), audio, T, out); segs.append(out); print(out, round(T,1), flush=True)
T = 6.0
encode(['-loop','1','-framerate','30','-t',str(T),'-i','ov/end.png'], f'[0]fade=in:0:12,fade=out:st={T-1}:d=1[vout]', [(SFX+'win.m4a',0.2,0.6)], T, 'seg/99-end.mp4'); segs.append('seg/99-end.mp4')
open('seg/list.txt','w').write(''.join(f"file '{os.path.basename(x)}'\n" for x in segs))
subprocess.run(['ffmpeg','-v','error','-y','-f','concat','-safe','0','-i','seg/list.txt','-c','copy','seg/all.mp4'], check=True)
D = dur('seg/all.mp4')
subprocess.run(['ffmpeg','-v','error','-y','-i','seg/all.mp4','-stream_loop','-1','-i','../../../assets/sounds/music/happy.m4a',
  '-filter_complex', f'[1:a]{AOUT},volume=0.13,atrim=0:{D:.3f},afade=t=in:d=2,afade=t=out:st={D-3:.3f}:d=3[m];[0:a][m]amix=inputs=2:normalize=0[a]',
  '-map','0:v','-map','[a]','-c:v','copy','-c:a','aac','-b:a','160k','-movflags','+faststart','show-episode-1.mp4'], check=True)
print('total', round(D,1))
