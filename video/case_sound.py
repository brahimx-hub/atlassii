"""Sound of case.html -> case.wav: twelve sentences (vo/1..12.wav, not in the repository), a score that turns from sly to warm at the door, one sound per movement."""
import os; os.environ['FILM'] = 'case'
from soundkit import *
rd = lambda i: np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f'vo/{i}.wav', '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], check=True, capture_output=True).stdout, np.float32).astype(float)
AT = [.12, 2.55, 4.68, 7.75, 12.5, 14.5, 17., 21.45, 23.58, 26.05, 29.35, 34.45]; voice = np.zeros(N); VO = []
for i, at in enumerate(AT):
    x = rd(i + 1).copy(); k = int(.012 * SR); x[:k] *= np.linspace(0, 1, k); x[-k:] *= np.linspace(1, 0, k); x = filt(x, 75, 'high'); x += .22 * filt(x, 3200, 'high'); x *= .12 / loud(x[:, None]); j = int(at * SR); voice[j:j + len(x)] += x; VO.append((at, len(x) / SR))
# ================= score =================
piz = lambda a, z, m, v=62: [n('str', 'pizz', a + i / 4, m[i % len(m)], .2, v) for i in range(int((z - a) * 4))]
hit(0, Dm, 100); guembri(0, 2.4); iron(0, 2.4, 58); piz(.5, 2.4, (62, 69, 65, 69)); hit(1.5, None, 84)
hit(2.5, Dm, 86); guembri(2.5, 4.4); piz(2.5, 4.4, (65, 69, 74, 69)); iron(2.5, 4.4, 62); drums(2.5, 4.4, 74, 56)
hit(4.5, Bb, 86); guembri(4.5, 7.4, 34); piz(4.5, 7.4, (62, 65, 70, 65)); drums(4.5, 7.4, 80, 60); iron(4.5, 7.4, 62); roll(7.12, 3, 84)
hit(7.5, Dm, 92); guembri(7.5, 8.9); piz(7.5, 8.9, (62, 65, 61, 65), 66); roll(9, 4, 92); hit(9, None, 120); n('str', 'trem', 9, (61, 64, 70), 2.3, 78); n('low', 'tbn', 9, (37, 44), .8, 86); guembri(9.5, 11, 37); drums(9.5, 11, 94, 70); n('low', 'tbn', 10.5, (37, 43), .6, 88)
# silence, then the other world: major, slow, warm
n('str', 'cb', 11.9, 38, 2.5, 46); n('horns', 'choir', 12.4, (62, 69), 2.2, 44); [n('dot', 'cel', t, m, 1.8, 62) for t, m in ((12.5, 81), (13.25, 78), (13.75, 86))]
n('str', 'vla', 14.5, (62, 66, 69), 1.4, 62); n('dot', 'harp', 14.5, (50, 57, 62, 66), 1.5, 74); [n('dot', 'harp', 15.75 + i * .1, m, 1.2, 66 + i * 2) for i, m in enumerate((50, 57, 62, 66, 69, 74, 78, 81, 86, 90))]; roll(17, 6, 86)
def warm(a, ch, d=2., v=62):  # plucked oud figure over held strings
    r, c = ch; n('str', 'vla', a, c, d, v - 2); n('str', 'vc', a, r if r >= 36 else r + 12, d, v); n('low', 'cbpizz', a, r, .5, v + 24); [n('lute', 'oud', a + i / 4, (c[0], c[2], c[1] + 12, c[2])[i % 4], .4, v + 8) for i in range(int(d * 4))]
hit(17, D, 90); warm(17, D, 1.5); warm(18.5, G, 1.5, 65); warm(20, Bm, 1.25, 67); drums(17, 21.2, 66, 50); iron(17, 21.2, 54); [n('dot', 'glock', t, m, 1, 66) for t, m in ((17.05, 81), (18.4, 83), (19.88, 86))]
warm(21.25, G, 1.25, 66); warm(22.5, A, 1., 66); iron(21.25, 23.4, 50); [n('dot', 'kal', t, m, 1, 78) for t, m in ((21.5, 78), (22, 81), (22.75, 83))]
n('str', 'trem', 23.5, (57, 61, 64), 1.45, 60); n('str', 'cb', 23.5, 33, 1.45, 64); roll(25, 8, 112)
hit(25, D, 127); orch(25, 1., D, 86, 96, 88); drums(25, 26, 104, 96); iron(25, 26, 84); guembri(25, 26); sign(25.02, .125, 112)
n('str', 'vla', 26, (58, 62, 65), 1.6, 54); n('str', 'cb', 26, 34, 1.6, 60); piz(26, 27.4, (62, 65)); roll(27.76, 4, 96)
hit(27.76, D, 120); orch(28, 1.25, D, 82, 88, 86); drums(28, 29.2, 98, 88); iron(28, 29.2, 78); guembri(28, 29.2)
hit(29.25, G, 96); drums(29.5, 34, 84, 74); iron(29.5, 34, 66); guembri(29.5, 31.4, 31); guembri(31.5, 33, 35); orch(29.5, 1.9, G, 58); orch(31.5, 1.5, Bm, 62); hit(30, None, 104); hit(33.25, A7, 116); orch(33.25, .85, A7, 78, 78); guembri(33.25, 34.1, 33); roll(34.25, 6, 104)
hit(34.25, D, 122); orch(34.5, 1.9, D, 72, 80, 78); drums(34.5, 37.4, 88, 80); iron(34.5, 37.4, 72); guembri(34.5, 37.4); sign(34.55, .17, 106); orch(36.5, .9, A7, 74, 76); hit(37.5, D, 122); n('str', 'cb', 37.5, 38, 1., 88); n('str', 'vla', 37.5, (62, 66, 69), .9, 78)
music = band()
# ================= effects =================
jing = lambda t, g=1: [put(t + rng.uniform(0, .1), bell(f, .6), .07 * g, rng.uniform(-.4, .4), .4) for f in (2637, 3136, 3951, 4699)]
rattle = lambda t, d, g=.3: [put(t + q, bell(rng.uniform(1500, 3400), .09), .10 * g * 2, rng.uniform(-.4, .4), .15) for q in np.arange(0, d, .035)]
for C, a, b in ((2.5, .8, -.8), (4.5, 0, 0), (7.5, .8, -.8), (14.5, 0, 0), (21.25, .8, -.8), (23.5, 0, 0), (29.25, -.8, .8)): put(C - .26, whoosh(.62, .45), 1., a, .25, b); put(C + .02, thud(70, .2), .5)
put(0, boom(1.2, 38), .8); put(.1, thud(85, .3), 1.); rattle(.1, .3)
for t in (1.42, 1.62, 1.95): put(t, thud(150, .12), .7); rattle(t, .16, .35); put(t, click(1500, .05), .7)
rumble = fade(filt(noise(2.), [60, 260], 'band') * (1 + .5 * np.sin(2 * np.pi * 11 * T(2.))), .3, .3); put(2.5, rumble, .55); [put(2.6 + i * .24, click(700, .04), .35, .4 * np.cos(i)) for i in range(8)]; put(3.86, whoosh(.3), .4, -.5, .2, .5)
put(4.72, thud(120, .15), .6); put(5.76, click(3000, .03), .9); put(5.78, fade(filt(noise(.3), [2000, 9000], 'band'), .01, .25), .16); [put(7.12 + i * .05, thud(62 + 6 * i, .3), 1.) for i in range(4)]; put(7.2, bell(420, .8), .14)
put(7.62, thud(95, .2), .8); put(7.92, bell(2093, 1.3), .2, 0, .4); [put(t, fade(filt(noise(.35), [1500, 7000], 'band') * (np.sin(2 * np.pi * 26 * T(.35)) > 0), .05, .1), .15, p, .3) for t, p in ((8.3, .5), (8.8, -.5), (9.4, .5), (10.1, -.5))]
def bite(t, g): put(t - .05, whoosh(.14, .8), .6 * g); put(t, thud(130, .2), 1.5 * g); put(t, click(1900, .06), 1.6 * g); [put(t, bell(f, 1.2), .15 * g, 0, .4) for f in (523, 1187, 1760)]
bite(8.99, 1.); put(8.99, boom(1.4, 32), 1.2); bite(9.5, .5); bite(10.45, .7); bite(11.1, 1.1); put(11., suck(.48), .9); put(11.05, riser(.43), .5); put(11.5, boom(1.8, 32), 1.)
put(11.6, wind(2.8), .16); put(11.75, fade(np.sin(2 * np.pi * 92 * T(.9)) * slow(.9, 14), .05, .5), .12); put(12.2, whoosh(1., .7, 200, 3000), .35); put(13.8, boom(1.2, 44), .5)
jing(14.55, 1.1); jing(14.85, .8); put(15.36, suck(.38), .6); put(15.72, thud(60, .3), 1.); put(15.74, click(900, .08), 1.); put(15.84, click(1700, .05), 1.1)
creak = lambda d: fade(np.sin(sweep(np.linspace(190, 330, int(SR * d)) * (1 + .25 * slow(d, 26)))) * (.4 + .6 * slow(d, 40)), .05, .2); put(15.9, creak(.85), .10, 0, .6); put(16.1, whoosh(.95, .85, 200, 8000), 1.); put(17., boom(1.8, 40), .8)
for t, p in ((17.02, -.5), (18.36, 0), (19.84, .5)): put(t - .05, whoosh(.22, .6), .5, p); put(t + .06, thud(180, .1), .8, p); [put(t + .05 + .04 * i, click(1300 + 300 * i, .03), .5, p) for i in range(3)]; put(t + .2, click(3400, .02), .7, p); put(t + .2, bell(1568, .7), .06, p, .5)
put(17., fade(filt(noise(.35), [900, 6000], 'band'), .02, .3), .3)
pour = fade(filt(noise(1.7), [900, 5200], 'band') * (.45 + .55 * slow(1.7, 55)), .12, .35); put(21.72, pour, .30, .05, .25); [put(21.95 + i * .085 + rng.uniform(0, .04), drip(rng.uniform(520, 1100)), .16, rng.uniform(-.3, .3), .3) for i in range(16)]; put(21.3, bell(2400, .5), .08); put(22.7, bell(1760, 1.), .10, .3, .5)
for i in range(7): t = 24. + 1. * (1 - (1 - i / 7) ** 1.6) * .95; put(t, thud(110 + 9 * i, .1), .35 + .08 * i); rattle(t, .1, .15 + .03 * i)
put(24.4, riser(.58), .8); put(24.7, suck(.28), .8); put(25., boom(2.2, 30), 1.7); put(25., click(1200, .1), 1.2); put(25., bell(620, 1.), .25, 0, .5); rattle(25.02, .5, .6); [put(25.03 + i * .05, bell(f, 1.4), .07, rng.uniform(-.7, .7), .7) for i, f in enumerate((1175, 1480, 1760, 2349, 2960, 3520))]; put(25.44, thud(120, .12), .7); put(25.62, whoosh(.5, .75, 200, 8000), 1.)
put(26., boom(1., 44), .5); put(27.34, fade(filt(noise(.24), [1200, 6000], 'band'), .03, .08), .5, .4, .2, -.4); put(27.5, suck(.26), .7); put(27.76, click(2200, .05), 1.6); put(27.76, boom(2., 36), 1.4); [put(27.8 + i * .06, bell(f, 1.4), .06, rng.uniform(-.7, .7), .7) for i, f in enumerate((1175, 1480, 1760, 2349, 2960))]; put(28.66, whoosh(.24), .3); put(28.72, thud(120, .12), .7)
jing(29.35, 1.1); jing(29.8, .7); put(29.95, thud(75, .3), 1.1); put(29.95, bell(1480, 1.), .14, 0, .5); put(30.52, thud(120, .12), .7); jing(31.4, .8)
[put(31.75 + i * .11, bell(f, .9), .16, -.6 + .2 * i, .4) for i, f in enumerate((1175, 1319, 1480, 1568, 1760, 1976, 2349))]; put(33.05, whoosh(.36, .7), .7); put(33.35, thud(75, .3), 1.3); put(33.35, bell(1760, 1.2), .2, 0, .5); put(33.35, boom(1.2, 40), .7)
put(33.85, riser(.4), .6); put(33.9, whoosh(.7, .5), 1.); put(34.25, boom(1.6, 34), 1.2); put(36.95, whoosh(.24), .3); put(37.02, thud(120, .12), .7); put(37.75, click(1700, .03), 1.2); put(37.75, blip(620, .12, 930), .16)
fx += reverb(room, 1.4)
# ================= mix =================
hush = np.ones(N)
for a, b in ((11.52, 12.35), (24.86, 24.98), (27.62, 27.74)): hush[int(a * SR):int(b * SR)] = .15
hush = np.convolve(hush, np.hanning(600) / np.hanning(600).sum(), 'same'); say = np.zeros(N)
for at, d in VO: say[int(max(0, at - .05) * SR):int((at + d + .03) * SR)] = 1
e = np.convolve(say, np.hanning(4500) / np.hanning(4500).sum(), 'same')[:, None]
music = np.tanh(music / np.percentile(np.abs(music), 99.8) * 1.1) * hush[:, None]; fx = np.tanh(fx / np.percentile(np.abs(fx), 99.8)); music *= .1 / rms(music); fx *= .07 / rms(fx)
def under(x, cut): lo = filt(x, 160, 'low'); return lo * 10 ** (-3 * e / 20) + (x - lo) * 10 ** (-cut * e / 20)
bed = under(music, 9.5) + under(fx, 8); sp = np.stack([voice] * 2, 1) * 1.2; mid = lambda x: filt(filt(x, 300, 'high'), 4000, 'low')
gap = lambda at, d: (lambda q: 20 * np.log10(rms(mid(sp)[q]) / rms(mid(bed)[q])))(slice(int(at * SR), int((at + d) * SR)))
more = np.zeros(N)  # every sentence at least 11 dB over the bed
for at, d in VO: more[int(max(0, at - .06) * SR):int((at + d + .04) * SR)] = max(0, 11.3 - gap(at, d))
more = np.convolve(more, np.hanning(4500) / np.hanning(4500).sum(), 'same')[:, None]; lo = filt(bed, 160, 'low'); bed = lo + (bed - lo) * 10 ** (-more / 20)
for at, d in VO: q = slice(int(at * SR), int((at + d) * SR)); print('voice over the bed %.2f: %.1f dB' % (at, 20 * np.log10(rms(mid(sp)[q]) / rms(mid(bed)[q]))))
mix = ((bed + sp) * np.clip((END - time) / .12, 0, 1)[:, None])[:int(END * SR)]
wavfile.write('case.raw.wav', SR, (np.tanh(mix / np.percentile(np.abs(mix), 99.95) * 1.1) * 30000).astype(np.int16))
ln = lambda f: float(re.findall(r'I:\s+(-[\d.]+) LUFS', subprocess.run(f'ffmpeg -hide_banner -i {f} -af ebur128 -f null -', shell=True, capture_output=True, text=True).stderr)[-1])
g = -14 - ln('case.raw.wav'); subprocess.run(f'ffmpeg -v error -y -i case.raw.wav -af volume={g:.2f}dB,alimiter=limit=.87:level=0 -ar 44100 case-mix.wav && rm case.raw.wav', shell=True, check=True); print('loudness', ln('case-mix.wav'))
