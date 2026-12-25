"""Sound of future.html -> future.wav: the presenter's own words from the footage (house/, private), a hybrid score and hologram effects."""
import os; os.environ['FILM'] = 'future'
from soundkit import *
SRC = '/root/.claude/uploads/9e69b1fa-50ed-5db3-b92b-144115dadc63/'; OUTSIDE, INSIDE = SRC + '6226337f-IMG_6846.mp4', SRC + '6282b42f-IMG_6850.mp4'
def talk(f): return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-af', 'highpass=f=110,afftdn=nr=14:nf=-38,acompressor=threshold=-24dB:ratio=3:attack=6:release=110:makeup=4,equalizer=f=3200:t=q:w=1:g=3', '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], check=True, capture_output=True).stdout, np.float32).astype(float)
voice = np.zeros(N); VO = [(OUTSIDE, 2.5, 4.06, 1.42), (INSIDE, 3.02, 4.78, 5.22), (INSIDE, 7.42, 8.86, 8.52)]; snd = {f: talk(f) for f in (OUTSIDE, INSIDE)}
for f, a, b, at in VO: x = snd[f][int(a * SR):int(b * SR)].copy(); k = int(.03 * SR); x[:k] *= np.linspace(0, 1, k); x[-k:] *= np.linspace(1, 0, k); x *= .12 / loud(x[:, None]); i = int(at * SR); voice[i:i + len(x)] += x
# ================= score =================
n('str', 'cb', 0, 38, 2, 80); n('str', 'vc', 0, (38, 45), 2, 66); n('horns', 'choir', 0, (62, 69), 2, 70)
[n('dot', 'cel', i / 4, m, 1, 70 + 3 * i) for i, m in enumerate((74, 81, 86, 81, 77, 84, 89, 84))]; [n('str', 'vln2', i / 8, (62, 69, 74, 69)[i % 4], .1, 50 + 3 * i) for i in range(16)]; roll(2, 4, 84)
hit(2, Dm, 116); guembri(2, 3.9); iron(2, 3.9, 84); hit(2.5, D, 127); drums(2.5, 3.9, 108, 100); orch(2.5, 1.4, D, 92, 98, 90); sign(2.5, .125, 112)
n('str', 'cb', 3.9, 38, .6, 90)
hit(4.5, None, 112); n('str', 'vln2', 4.5, (62, 65, 69), 1.4, 58); guembri(5, 7.3); iron(5, 7.3, 72); drums(5.5, 7.3, 88, 78); orch(5.5, 1.8, Bb, 74, 56); tune(MINOR[:1], 5.5, 78, 0, ('oud', 'mand'), 'lute')
hit(7.35, F, 116); orch(7.5, .5, F, 88, 80); guembri(7.5, 8, 41); drums(7.5, 8, 104, 96); roll(8.5, 4, 110)
hit(8.5, Gm, 124); guembri(8.5, 10.4, 43); iron(8.5, 10.4, 90); drums(8.5, 10.4, 108, 100); orch(8.5, 1, Gm, 84, 70); orch(9.5, .9, A7, 90, 84)
hit(10.5, D, 127); orch(10.5, 2, D, 88, 100, 100); drums(11, 12.4, 104, 100); iron(11, 12.4, 88); guembri(10.5, 12.4); sign(11, .125, 118); hit(12, D, 118)
music = band()
# a synthetic low pulse under the band, and the reveal phase heard through a filter that opens
pl = np.zeros(N)
for a, z, f in ((0, 2, 36.7), (2, 3.9, 36.7), (5, 7.35, 29.1), (7.5, 8.5, 43.7), (8.5, 10.4, 49), (10.5, 12.4, 36.7)):
    for t in np.arange(a, z - .01, .125): x = T(.13); s = np.tanh(3 * np.sin(2 * np.pi * f * 2 * x) + 1.5 * np.sin(2 * np.pi * f * 4.01 * x)) * np.exp(-x / .05) * np.minimum(1, x / .004); i = int(t * SR); pl[i:i + len(s)] += s * (.5 if (t * 4) % 1 else .9)
pl = filt(pl, 900, 'low'); music += np.stack([pl, pl], 1) * .22 * rms(music) / rms(pl) * 2.2
lo = filt(music, 700, 'low'); k = np.clip(time / 2, 0, 1)[:, None] ** 2; music = np.where((time < 2)[:, None], lo * (1 - k) + music * k, music)
# ================= effects =================
def scan(d, a=300, b=2400): t = T(d); return np.sin(sweep(np.linspace(a, b, len(t)))) * (np.sin(2 * np.pi * 46 * t) > -.2) * np.sin(np.pi * t / d) ** .7
def data(t0, d, rate, g=.12):
    for t in np.arange(t0, t0 + d, 1 / rate): put(t + rng.uniform(0, .02), blip(rng.choice([1200, 1600, 2400, 3200]), .03), g * rng.uniform(.4, 1), rng.uniform(-.8, .8), .3)
def zap(t, g=1.): put(t, boom(1.8, 34), 1.2 * g); put(t, fade(filt(noise(1.1), [900, 9000], 'band') * np.exp(-T(1.1) / .25), .005, .3), .5 * g, 0, .5); put(t, scan(.9, 2600, 200), .1 * g, 0, .5)
put(0, boom(1.6, 32), .9); put(0, scan(1.6, 180, 1900), .14, -.5, .5, .5); data(.1, 1.7, 22); put(.1, riser(1.85), .35)
for i in range(8): put(.7 + .08 * i, click(3400, .02), .35, -.6 + .17 * i, .4)
for t in (.45, .95, 1.45, 1.85): put(t, thud(85, .14), .6); put(t, click(1500, .03), .4)
put(1.75, suck(.25), .7); put(2.02, bell(2349, 1.4), .16, 0, .7); zap(2.05); put(2.1, whoosh(.8, .3), .7, -.4, .3, .6)
for i in range(18): put(2.1 + rng.uniform(0, .75), click(rng.uniform(1500, 5000), .02), .3, rng.uniform(-.9, .9), .4)  # the tiles of reality
put(2.5, boom(1.4, 30), 1.4); put(2.52, thud(60, .35), 1.2); put(2.54, click(900, .1), .9)
put(3.75, riser(.75), .6); put(3.9, whoosh(.7, .8), 1.1); put(4.48, boom(2, 28), 1.4)
data(4.6, 1.1, 24); put(4.8, scan(1.1, 260, 1700), .13, 0, .5); put(4.85, whoosh(1.1, .6), .5, 0, .4); put(5.22, bell(1760, 1.2), .1, 0, .6); put(5.24, thud(80, .25), .6)
put(7.15, whoosh(.25, .8), .5); zap(7.32, .7); [put(7.36 + i * .08, blip(880 * 1.5 ** i, .12), .2, .3, .5) for i in range(3)]; put(7.35, fade(np.sin(sweep(np.full(int(.8 * SR), 120.))) + .5 * np.sin(sweep(np.full(int(.8 * SR), 240.))), .05, .3), .12)
put(7.95, whoosh(.6, .75), 1.1, -.8, .2, .8); put(8.3, suck(.2), .6); zap(8.5, .9); data(8.55, .9, 24); put(8.6, scan(1., 400, 2200), .1, .3, .5)
put(8.98, blip(700, .08, 1400), .16); put(9.1, bell(2637, 1.), .1, .3, .6); put(10.3, fade(blip(2400, .2, 90), .005, .05), .4); put(10.44, click(1000, .05), .8)
zap(10.5, 1.1)
for i in range(8): put(10.77 + .09 * i, click(2100, .03), .6, -.5 + .14 * i, .3); put(10.77 + .09 * i, blip(120, .1), .16)  # the lights go on
put(11, whoosh(.4, .3), .5); put(11.25, boom(1.2, 34), 1.); put(12.3, suck(.2), .3)
fx += reverb(room, 1.6)
# ================= mix =================
hush = np.ones(N)
for a, b in ((1.95, 1.995), (2.44, 2.49), (4.38, 4.48), (10.36, 10.42)): i, j = int(a * SR), int(b * SR); hush[i:j] = .1
hush = np.convolve(hush, np.hanning(600) / np.hanning(600).sum(), 'same')
say = np.zeros(N)
for _, a, b, at in VO: say[int((at - .05) * SR):int((at + b - a + .05) * SR)] = 1
e = np.convolve(say, np.hanning(5000) / np.hanning(5000).sum(), 'same')[:, None]
music = np.tanh(music / np.percentile(np.abs(music), 99.8) * 1.1) * hush[:, None]; fx = np.tanh(fx / np.percentile(np.abs(fx), 99.8)); music *= .1 / rms(music); fx *= .085 / rms(fx)
def under(x, cut): lo = filt(x, 160, 'low'); return lo * 10 ** (-3 * e / 20) + (x - lo) * 10 ** (-cut * e / 20)
bed = under(music, 11) + under(fx, 9); sp = np.stack([voice] * 2, 1) * 1.15; sp += .1 * reverb(sp, .6)
mid = lambda x: filt(filt(x, 300, 'high'), 4000, 'low')
for f, a, b, at in VO: q = slice(int(at * SR), int((at + b - a) * SR)); print('voice over the bed %.2f: %.1f dB' % (at, 20 * np.log10(rms(mid(sp)[q]) / rms(mid(bed)[q]))))
mix = ((bed + sp) * np.clip((END - time) / .05, 0, 1)[:, None])[:int(END * SR)]
wavfile.write('future.raw.wav', SR, (np.tanh(mix / np.percentile(np.abs(mix), 99.95) * 1.1) * 30000).astype(np.int16))
ln = lambda f: float(re.findall(r'I:\s+(-[\d.]+) LUFS', subprocess.run(f'ffmpeg -hide_banner -i {f} -af ebur128 -f null -', shell=True, capture_output=True, text=True).stderr)[-1])
g = -14 - ln('future.raw.wav'); subprocess.run(f'ffmpeg -v error -y -i future.raw.wav -af volume={g:.2f}dB,alimiter=limit=.87:level=0 -ar 44100 future.wav && rm future.raw.wav', shell=True, check=True); print('loudness', ln('future.wav'))
