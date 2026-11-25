// Renders the transparent overlays (captions, chapter chips, tap prompts) and the title cards as 1920x1080 PNGs.
const { chromium } = require('playwright');
const fs = require('fs');
const d = JSON.parse(fs.readFileSync('script.json', 'utf8'));
const FONT =
  '../../../node_modules/.pnpm/@fontsource-variable+lexend@5.3.0/node_modules/@fontsource-variable/lexend/files/lexend-latin-wght-normal.woff2';
const DISP =
  '../../../node_modules/.pnpm/@fontsource-variable+space-grotesk@5.3.0/node_modules/@fontsource-variable/space-grotesk/files/space-grotesk-latin-wght-normal.woff2';
const chapters = [...new Set(d.scenes.map((s) => s.chapter))];
const css = `
@font-face{font-family:Lexend;src:url(data:font/woff2;base64,${fs.readFileSync(FONT).toString('base64')})}
@font-face{font-family:SG;src:url(data:font/woff2;base64,${fs.readFileSync(DISP).toString('base64')})}
*{box-sizing:border-box;margin:0}
html,body{width:1920px;height:1080px;background:transparent;font-family:Lexend,sans-serif;color:#fff;overflow:hidden}
.chap{position:absolute;left:56px;top:48px;display:flex;align-items:center;gap:18px;background:rgba(14,16,36,.78);padding:14px 24px;border-radius:999px;font:600 26px SG;letter-spacing:.06em;text-transform:uppercase}
.dots{display:flex;gap:8px}.dots i{width:34px;height:8px;border-radius:4px;background:#ffffff40}.dots i.on{background:#ff8a2b}.dots i.done{background:#7be495}
.tag{position:absolute;right:56px;top:48px;background:rgba(14,16,36,.78);padding:14px 22px;border-radius:999px;font:500 24px Lexend;color:#b8bedd}
.cap{position:absolute;left:50%;bottom:56px;transform:translateX(-50%);width:1560px;background:rgba(14,16,36,.86);border-radius:30px;padding:26px 38px 30px;display:flex;flex-direction:column;gap:10px;box-shadow:0 10px 40px #0006}
.who{align-self:flex-start;font:700 28px SG;color:#0e1024;padding:4px 18px;border-radius:999px}
.txt{font:500 42px/1.35 Lexend}
.tap{position:absolute;left:50%;bottom:64px;transform:translateX(-50%);width:1200px;background:rgba(14,16,36,.92);border:4px solid #ff8a2b;border-radius:34px;padding:30px 40px;display:flex;flex-direction:column;align-items:center;gap:20px;text-align:center}
.tap h2{font:700 54px SG;color:#ff8a2b}.tap p{font:500 40px Lexend}
.ch{display:flex;gap:22px}.ch span{font:600 44px Lexend;background:#272b52;border:3px solid #343968;border-radius:22px;padding:14px 40px}
.ch span.pick{background:#7be495;color:#0e1024;border-color:#7be495}
.note{font:500 30px Lexend;color:#b8bedd}
.ring{width:120px;height:120px;border-radius:50%;border:8px solid #ff8a2b;box-shadow:0 0 0 14px #ff8a2b40}
.card{position:absolute;inset:0;background:#11132a;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:28px;text-align:center}
.card .k{font:600 30px SG;letter-spacing:.14em;text-transform:uppercase;color:#8fb0ff}
.card h1{font:700 104px SG;line-height:1.05}
.card .s{font:400 36px Lexend;color:#b8bedd}
.card img{width:1100px;border-radius:28px}
`;
const page = (body) =>
  `<!doctype html><html><head><style>${css}</style></head><body>${body}</body></html>`;
function chrome(ch) {
  const i = chapters.indexOf(ch);
  return `<div class="chap">Chapter ${i + 1} of ${chapters.length} · ${ch}<span class="dots">${chapters.map((_, k) => `<i class="${k < i ? 'done' : k === i ? 'on' : ''}"></i>`).join('')}</span></div>`;
}
(async () => {
  fs.mkdirSync('ov', { recursive: true });
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
  const shot = async (html, out, transparent = true) => {
    await p.setContent(page(html));
    await p.evaluate(() => document.fonts.ready);
    await p.screenshot({ path: out, omitBackground: transparent });
  };
  for (const s of d.scenes) {
    const c = chrome(s.chapter);
    await shot(c, `ov/${s.id}-base.png`);
    for (const part of ['lines', 'after'])
      for (const [i, [who, text]] of (s[part] || []).entries()) {
        const cast = d.cast[who];
        await shot(
          c +
            `<div class="cap"><span class="who" style="background:${cast.color}">${cast.name}</span><div class="txt">${text}</div></div>`,
          `ov/${s.id}-${part}-${i}.png`,
        );
      }
    if (s.tap) {
      const t = s.tap;
      const body = (pick) =>
        c +
        `<div class="tap"><h2>Your turn!</h2><p>${t.prompt.replace('Your turn! ', '')}</p>${t.choices ? `<div class="ch">${t.choices.map((x) => `<span class="${pick && x === 'star' ? 'pick' : ''}">${x}</span>`).join('')}</div>` : '<div class="ring"></div>'}<div class="note">${t.note}</div></div>`;
      await shot(body(false), `ov/${s.id}-tap.png`);
      await shot(body(true), `ov/${s.id}-tap2.png`);
    }
  }
  const img = (f) => 'data:image/png;base64,' + fs.readFileSync(f).toString('base64');
  const sheet = img('pics/sheet.png');
  await shot(
    `<div class="card"><div class="k">Sparkplay · while your game builds</div><h1>How AI builds your game</h1><div class="s">Episode 1</div><img src="${sheet}"></div>`,
    'ov/intro.png',
    false,
  );
  await shot(
    `<div class="card"><div class="k">Thanks for watching</div><h1>Your game is almost ready!</h1><img src="${img('pics/s12.png')}" style="width:900px"></div>`,
    'ov/end.png',
    false,
  );
  await b.close();
})();
