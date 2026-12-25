"""Sound of poster.html -> poster.wav: six sentences of the owner's voice-over (voice.mp3), a driving score, one sound per movement."""
import os; os.environ['FILM'] = 'poster'
from soundkit import *
v = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', 'voice.mp3', '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], check=True, capture_output=True).stdout, np.float32).astype(float)
VO = [(1.13, 2.12, .33), (5.26, 6.40, 1.64), (35.2, 35.86, 3.1), (36.1, 37.53, 3.84), (6.46, 9.2, 5.65), (39.52, 42.36, 8.58), (51.74, 53., 12.)]; voice = np.zeros(N)
for a, b, at in VO: x = v[int(a * SR):int(b * SR)].copy(); k = int(.02 * SR); x[:k] *= np.linspace(0, 1, k); x[-k:] *= np.linspace(1, 0, k); x *= .12 / loud(x[:, None]); i = int(at * SR); voice[i:i + len(x)] += x
# ================= score: curious, then the bite, then home =================
hit(0, Dm, 96); guembri(0, 2.9); iron(0, 2.9, 66); [n('str', 'pizz', i / 4, (62, 69, 65, 69)[i % 4], .2, 62) for i in range(12)]
drums(1.5, 2.9, 84, 60); hit(3, Dm, 104); [n('str', 'pizz', 3.5 + i / 4, (62, 65, 61, 65)[i % 4], .2, 66) for i in range(4)]; n('str', 'cb', 3, 38, 1.6, 74); roll(4.69, 3, 90)
hit(4.69, None, 120); n('str', 'trem', 4.7, (61, 64, 70), .75, 84); n('low', 'tbn', 4.7, (37, 44), .7, 88)
n('dot', 'cel', 5.8, 86, .8, 80); roll(6.5, 6, 100); hit(6.13, D, 124); orch(6.13, 2.3, D, 84, 84, 84); guembri(6.5, 8.4); iron(6.5, 8.4, 84); drums(6.5, 8.4, 100, 92); sign(6.13, .125, 104)
hit(8.5, Bb, 104); guembri(8.5, 9.9, 34); iron(8.5, 9.9, 72); orch(8.5, 1, Bb, 70, 50); roll(10.04, 6, 104)
hit(10.04, D, 127); orch(10.04, 1.4, D, 90, 100, 90); guembri(10, 11.3); iron(10, 11.3, 90); drums(10, 11.3, 108, 104)
hit(11.5, G, 116); orch(11.5, 1, G, 84, 90, 80); drums(11.5, 13, 104, 96); iron(11.5, 13, 84); guembri(11.5, 12.9, 31); orch(12.5, .9, A7, 80, 80); sign(11.9, .17, 116); hit(13.05, D, 122); n('str', 'cb', 13.05, 38, .9, 90)
music = band()
# ================= effects =================
grit = lambda d: filt(noise(d), [1800, 9000], 'band') * slow(d, 40)
for C, a, b in ((1.5, .8, -.8), (3, 0, 0), (8.5, -.8, .8)): put(C - .26, whoosh(.62, .45), 1.15, a, .25, b); put(C + .02, thud(70, .2), .5)
put(0, boom(1.2, 38), .8); put(0, fade(grit(1.1), .02, .8), .5, 0, .2); put(.1, whoosh(.6, .3, 150, 2500), .5); put(.62, whoosh(.3), .25, .3)
[put(1.62 + i * .33, blip(480 - 30 * i, .13, 420), .05, .2 * (-1) ** i, .5) for i in range(4)]; put(1.7, bell(1320, .7), .07, 0, .5); put(2.28, thud(60, .3), .7); put(2.28, bell(880, 1.4), .12, 0, .6)
put(3.14, thud(95, .2), .9); put(3.42, bell(2093, 1.3), .2, 0, .4); [put(t, fade(filt(noise(.35), [1500, 7000], 'band') * (np.sin(2 * np.pi * 26 * T(.35)) > 0), .05, .1), .16, p, .3) for t, p in ((3.6, .5), (4., -.5), (4.3, .5), (4.6, -.5))]
def bite(t, g): put(t - .05, whoosh(.14, .8), .6 * g); put(t, thud(130, .2), 1.5 * g); put(t, click(1900, .06), 1.6 * g); [put(t, bell(f, 1.2), .16 * g, 0, .4) for f in (523, 1187, 1760)]
bite(4.69, 1.); put(4.69, boom(1.6, 32), 1.3); bite(5.12, 1.1); put(5.0, suck(.5), .9); put(5.05, riser(.45), .5); put(5.5, boom(1., 40), .9)
put(5.68, thud(75, .3), 1.2); put(5.7, click(1200, .05), .8); put(5.78, click(2600, .03), 1.); put(5.84, click(2200, .03), 1.); put(5.8, whoosh(.5, .5, 200, 7000), .8); put(5.8, riser(.34), .35); put(6.13, boom(2, 36), 1.3)
[put(6.0 + i * .06, bell(f, 1.4), .07, rng.uniform(-.7, .7), .7) for i, f in enumerate((1175, 1480, 1760, 2349, 2960, 3520))]; put(7.88, whoosh(.24), .35, .4); put(7.95, thud(120, .12), .7)
jing = lambda t, g=1: [put(t + rng.uniform(0, .1), bell(f, .6), .07 * g, rng.uniform(-.4, .4), .4) for f in (2637, 3136, 3951, 4699)]
for i, t in enumerate((8.62, 8.95, 9.35, 9.8)): jing(t, 1.1 - .2 * i)
put(9.75, suck(.24), .5); put(9.98, boom(2.2, 30), 1.6); put(10., thud(60, .3), 1.); put(10., click(900, .08), .8); jing(10.02, 1.6); put(10.42, whoosh(.24), .35, -.3); put(10.5, thud(120, .12), .7)
put(11.08, riser(.42), .6); put(11.2, whoosh(.7, .5), 1.1); put(11.5, boom(1.6, 34), 1.2); put(11.92, bell(1760, 1.4), .14, 0, .6); put(12.06, whoosh(.24), .3); put(12.12, thud(120, .12), .7); put(13.05, click(1700, .03), 1.2); put(13.05, blip(620, .12, 930), .16)
fx += reverb(room, 1.4)
# ================= mix =================
hush = np.ones(N)
for a, b in ((5.45, 5.66), (9.86, 9.97)): hush[int(a * SR):int(b * SR)] = .12
hush = np.convolve(hush, np.hanning(600) / np.hanning(600).sum(), 'same'); say = np.zeros(N)
for a, b, at in VO: say[int((at - .05) * SR):int((at + b - a + .03) * SR)] = 1
e = np.convolve(say, np.hanning(4500) / np.hanning(4500).sum(), 'same')[:, None]
music = np.tanh(music / np.percentile(np.abs(music), 99.8) * 1.1) * hush[:, None]; fx = np.tanh(fx / np.percentile(np.abs(fx), 99.8)); music *= .1 / rms(music); fx *= .08 / rms(fx)
def under(x, cut): lo = filt(x, 160, 'low'); return lo * 10 ** (-3 * e / 20) + (x - lo) * 10 ** (-cut * e / 20)
bed = under(music, 9) + under(fx, 7); sp = np.stack([voice] * 2, 1) * 1.15; mid = lambda x: filt(filt(x, 300, 'high'), 4000, 'low')
for a, b, at in VO: q = slice(int(at * SR), int((at + b - a) * SR)); print('voice over the bed %.2f: %.1f dB' % (at, 20 * np.log10(rms(mid(sp)[q]) / rms(mid(bed)[q]))))
mix = ((bed + sp) * np.clip((END - time) / .1, 0, 1)[:, None])[:int(END * SR)]
wavfile.write('poster.raw.wav', SR, (np.tanh(mix / np.percentile(np.abs(mix), 99.95) * 1.1) * 30000).astype(np.int16))
ln = lambda f: float(re.findall(r'I:\s+(-[\d.]+) LUFS', subprocess.run(f'ffmpeg -hide_banner -i {f} -af ebur128 -f null -', shell=True, capture_output=True, text=True).stderr)[-1])
g = -14 - ln('poster.raw.wav'); subprocess.run(f'ffmpeg -v error -y -i poster.raw.wav -af volume={g:.2f}dB,alimiter=limit=.87:level=0 -ar 44100 poster.wav && rm poster.raw.wav', shell=True, check=True); print('loudness', ln('poster.wav'))
