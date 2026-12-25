// node render.cjs apartment            whole video -> apartment.mp4 (4 browsers side by side)
// node render.cjs offer s [1,2.5,...]   check stills -> stills/
// node render.cjs offer p 60-74,900-929  redo only these frames of the last full render, then the video
// if NAME.wav is there it becomes the sound
const { chromium } = require('playwright'), fs = require('fs'), { execFileSync } = require('child_process');
const FPS = 30, NAME = process.argv[2] || 'apartment', STILLS = process.argv[3] === 's', PATCH = process.argv[3] === 'p', DIR = STILLS ? 'stills' : 'frames', WORKERS = 4;
process.chdir(__dirname);
if (!PATCH) { fs.rmSync(DIR, { recursive: true, force: true }); fs.mkdirSync(DIR); }
(async () => {
  let list, next = 0;
  await Promise.all(Array.from({ length: WORKERS }, async () => {
    const b = await chromium.launch({ args: ['--allow-file-access-from-files'] });
    const p = await b.newPage();
    p.on('pageerror', (e) => { console.error(e.message); process.exitCode = 1; });
    await p.goto('file://' + __dirname + `/${NAME}.html`);
    await p.evaluate(() => ready.then(() => 1));
    const end = await p.evaluate(() => END);
    list ||= STILLS ? (process.argv[4] || '.5,1,1.1,1.2,2,2.9,3.4,3.6,4,4.3,5,5.6,6.1,6.8,7.75,7.85,7.95,8.1,8.5,9.8').split(',').map(Number)
      : PATCH ? process.argv[4].split(',').flatMap((r) => { const [a, b = a] = r.split('-').map(Number); return Array.from({ length: b - a + 1 }, (_, i) => (a + i) / FPS); })
      : Array.from({ length: Math.round(end * FPS) }, (_, i) => i / FPS);
    while (next < list.length) {
      const n = next++;
      const s = await p.evaluate(async (t) => { if (window.prep) await prep(t); render(t); return c.toDataURL('image/jpeg', .96).split(',')[1]; }, list[n]);
      fs.writeFileSync(`${DIR}/${String(PATCH ? Math.round(list[n] * FPS) : n).padStart(4, '0')}.jpg`, Buffer.from(s, 'base64'));
    }
    await b.close();
  }));
  if (!STILLS) execFileSync('ffmpeg', ['-v', 'error', '-y', '-framerate', String(FPS), '-i', 'frames/%04d.jpg', ...(fs.existsSync(NAME + '.wav') ? ['-i', NAME + '.wav', '-c:a', 'aac', '-b:a', '192k', '-shortest'] : []), '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p',
    '-c:v', 'libx264', '-crf', '21', '-maxrate', '12M', '-bufsize', '24M', '-preset', 'medium', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-movflags', '+faststart', NAME + '.mp4'], { stdio: 'inherit' });
})();
