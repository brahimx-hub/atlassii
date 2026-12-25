"""Sound of case.html -> case.wav: twelve sentences (vo/1..12.wav, not in the repository), a score that turns from sly to warm at the door, one sound per movement."""
import os; os.environ['FILM'] = 'case'
from soundkit import *
rd = lambda i: np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f'vo/{i}.wav', '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], check=True, capture_output=True).stdout, np.float32).astype(float)
K = 1.1  # the film runs 1.1x faster than the clock the scenes are written in; every time below is on that clock
AT = [.12, 2.55, 4.68, 7.75, 12.5, 14.5, 17., 21.45, 23.58, 26.05, 29.4, 35.42]; voice = np.zeros(N); VO = []
for i, at in enumerate(AT):
    x = rd(i + 1).copy(); k = int(.012 * SR); x[:k] *= np.linspace(0, 1, k); x[-k:] *= np.linspace(1, 0, k); x = filt(x, 75, 'high'); x += .85 * filt(x, 1900, 'high'); x *= .12 / loud(x[:, None]); at /= K; j = int(at * SR); voice[j:j + len(x)] += x; VO.append((at, len(x) / SR))
# ================= score: a gnawa beat with a deep modern bottom, 132 beats a minute; every cut is a drop =================
syn = {k: np.zeros((N, 2)) for k in ('drum', 'bass', 'hook', 'air')}; kicks = []
def add(k, t, x, g=1., pan=0.):
    i = int(max(0, t / K) * SR); x = x[:max(0, N - i)]; syn[k][i:i + len(x)] += np.stack([x * np.sqrt((1 - pan) / 2), x * np.sqrt((1 + pan) / 2)], 1) * 1.41 * g
def kick(t, g=1.): d = T(.34); add('drum', t, np.tanh(2.2 * np.sin(sweep(47 + 190 * np.exp(-d / .018) + 40 * np.exp(-d / .07))) * np.exp(-d / .13)) + .35 * filt(noise(.34), [2500, 9000], 'band') * np.exp(-d / .003), .95 * g); kicks.append((t / K, g))
def clap(t, g=1.): d = T(.26); e = sum(np.where(d >= o, np.exp(-np.maximum(0, d - o) / w), 0) for o, w in ((0, .006), (.011, .006), (.023, .07))); add('drum', t, filt(noise(.26), [900, 7500], 'band') * e, .55 * g, .05)
def hat(t, g=1., d=.045, pan=.2): q = T(d * 4); add('drum', t, filt(noise(d * 4), 7500, 'high') * np.exp(-q / d), .62 * g, pan)
def snare(t, g=1., f=190): d = T(.16); add('drum', t, .5 * np.sin(sweep(f + 90 * np.exp(-d / .01))) * np.exp(-d / .05) + filt(noise(.16), [1500, 9000], 'band') * np.exp(-d / .045), .5 * g)
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
def sub(t, m, d, g=1., slide=0): q = T(d / K); f = hz(m) * 2 ** (slide / 12 * np.exp(-q / .05)); x = np.tanh(2.6 * (np.sin(sweep(f)) + .28 * np.sin(2 * sweep(f)))); add('bass', t, fade(x * np.exp(-q / (d * .9)), .004, .03), .62 * g)
def string(m, d, bright=.5):  # a plucked gut string (Karplus-Strong), the voice of the hook
    p = max(2, int(SR / hz(m) + 1)); r = hz(m) * (p + .5) / SR; L = int(d * SR * r) + 2; b = rng.uniform(-1, 1, p); b = np.convolve(np.r_[b, b], np.ones(5) / 5, 'same')[:p] * (1 - bright) + b * bright; out = np.empty(L); i = 0
    while i < L: k = min(p, L - i); out[i:i + k] = b[:k]; i += k; b = .996 * (.5 * b + .5 * np.roll(b, 1))
    out = np.interp(np.arange(int(d * SR)) * r, np.arange(L), out); return fade(filt(out, [90, 9000], 'band'), .001, .05)  # resampled to the exact pitch
def lute(t, m, d=.6, g=1., pan=0.): add('hook', t, string(m, d, .55) + .5 * np.roll(string(m + 12, d, .3), 180), .8 * g, pan); add('hook', t + .375, string(m, d * .7, .2), .22 * g, -.5 if pan >= 0 else .5)
def saw(t, ms, d, g=1., lo=300, hi=5200):  # wide warm chord that breathes with the kick
    q = T(d / K); x = np.zeros((len(q), 2))
    for m in ms:
        for i, c in enumerate((-9, -4, 0, 5, 10)): ph = (hz(m) * 2 ** (c / 1200) * q + rng.uniform()) % 1; x[:, i % 2] += 2 * ph - 1; x[:, 1 - i % 2] += .45 * (2 * ph - 1)
    k = np.linspace(0, 1, len(q))[:, None]; x = filt(x, lo, 'high'); x = filt(x, 1100, 'low') * (1 - k) + filt(x, hi, 'low') * k; e = np.minimum(1, np.minimum(q / .02, (q[-1] - q) / .06))[:, None]; i = int(t / K * SR); x = (x * e)[:N - i]; syn['air'][i:i + len(x)] += .10 * g * x
def groove(a, z, root, g=1., hats=1, claps=1):  # one bar = 2 s; root: one note a bar
    for i in range(int(round((z - a) * 8))):
        t, k = a + i / 8, i % 16; r = root[min(len(root) - 1, i // 16)]
        if k in (0, 6, 10): kick(t, g)
        if claps and k in (4, 12): clap(t, g)
        if hats: hat(t + (.018 if i % 2 else 0), g * (1. if i % 4 == 2 else .5), .10 if k in (2, 10) else .035, .3 * (-1) ** i)
        if k in (0, 6, 10, 13): sub(t, r + (12 if k == 13 else 0), (.62, .42, .32, .3)[(0, 6, 10, 13).index(k)], g, 5 if k == 6 else 0)
SLY = [(0, 62, 1), (.25, 63, .7), (.375, 66, .9), (.75, 67, .8), (1, 66, 1), (1.25, 63, .8), (1.5, 62, .9), (1.75, 57, .7)]  # hijaz: a smile in the corner of the mouth
SUN = [(0, 74, 1), (.375, 78, .9), (.75, 81, 1), (1.125, 83, .9), (1.25, 81, .8), (1.5, 78, .9), (1.75, 76, .8)]; SUN2 = [(0, 83, 1), (.375, 81, .9), (.75, 78, 1), (1.125, 76, .9), (1.25, 78, .8), (1.5, 74, 1), (1.75, 69, .7)]
def hook(a, z, bars, g=1., up=0):
    for b in range(int((z - a) / 2 + .99)):
        for i, (o, m, v) in enumerate(bars[b % len(bars)]):
            if a + 2 * b + o < z - .02: lute(a + 2 * b + o, m + up, .7, v * g, .25 * (-1) ** i)
def drop(t, root=38, g=1.):  # the landing of a cut: kick, clap, deep note, crash, brass
    kick(t, 1.15 * g); clap(t, .8 * g); sub(t, root - 12 if root > 45 else root, 1., 1.1 * g, 12); add('drum', t, filt(noise(1.6), 5000, 'high') * np.exp(-T(1.6) / .38), .20 * g); n('horns', 'brass', t, (root + 12, root + 24, root + 31), .22, int(104 * g))
def lift(z, d=.5, g=1.):  # runs into a cut: a cymbal played backwards, a snare roll that climbs
    x = filt(noise(d / K), 3500, 'high') * (T(d / K) / (d / K)) ** 3; add('drum', z - d, x, .42 * g)
    for i in range(int(d * 16)): snare(z - d + i / 16, g * (.25 + .75 * i / (d * 16)), 170 + 14 * i)
iq = lambda a, z, v=72: iron(a, z, v)
# 0: why? the beat is there at once
drop(0); groove(0, 2.25, [38], .9); hook(0, 2.25, [SLY], .9); iq(0, 2.2, 66); lift(2.5, .375, .9)
drop(2.5, 38, .9); groove(2.5, 4.25, [38], .9); hook(2.5, 4.25, [SLY[::1]], .8, 12); iq(2.5, 4.2); lift(4.5, .25, .8)
drop(4.5, 34, .9); groove(4.5, 7.1, [34, 36], .9); hook(4.5, 7., [[(o, m - 4, v) for o, m, v in SLY], SLY], .85); iq(4.5, 7.); [kick(7.12 + i * .05, .6) for i in range(4)]; lift(7.5, .25, .9)
drop(7.5, 38, .9); groove(7.5, 8.75, [38], .85, 1, 0); hook(7.5, 8.75, [SLY], .7); lift(9, .25, 1.); drop(9, 37, 1.2); groove(9.5, 11, [37, 38], 1.); n('low', 'tbn', 9, (37, 44), .6, 92); n('str', 'trem', 9, (61, 64, 70), 2., 78); iq(9.5, 11, 78); lift(11.5, .5, 1.1)
# 11.5: nothing. a string, a breath, a door
saw(12.4, (50, 57), 4.4, .8, 120, 900); [lute(t, m, 1.6, .7, p) for t, m, p in ((12.5, 74, .3), (13.25, 69, -.3), (13.75, 78, .2), (14.5, 81, -.2), (15, 78, .3), (15.5, 74, 0))]; saw(14.5, (62, 66, 69), 2.4, 1.1, 250, 7000); [kick(t, .5 + .1 * i) for i, t in enumerate((14.5, 15, 15.5, 16, 16.25, 16.5))]; [lute(15.75 + i * .09, m, .7, .6 + .03 * i, -.6 + .13 * i) for i, m in enumerate((50, 57, 62, 66, 69, 74, 78, 81, 86, 90))]; lift(17, .75, 1.)
# 17: home. the same rhythm, in the sun
def sun(a, z, chords, g=1., h=(SUN, SUN2), hg=1.):
    groove(a, z, [c[0] for c in chords], g); hook(a, z, list(h), .95 * hg); iq(a, z - .05, 74)
    for i, c in enumerate(chords):
        t = a + 2 * i
        if t < z - .1: saw(t, c[1], min(2., z - t), .95 * g, 260, 3800); [n('lute', 'oud', t + o, c[1], .16, 82) for o in (.5, 1.25, 1.5) if t + o < z - .05]
cG, cA, cB, cD = (31, (62, 67, 71)), (33, (61, 64, 69)), (35, (62, 66, 71)), (38, (62, 66, 69))
drop(17, 31); sun(17, 21.25, [cG, cA, cB]); lift(21.5, .25, .9)
drop(21.5, 31, .9); sun(21.5, 23.25, [cG], .9); lift(23.5, .25, .8)
saw(23.5, (57, 61, 64, 69), 1.4, 1.6, 200, 9000); sub(23.5, 33, 1.4, .7); [kick(23.5 + q, .55 + .4 * q) for q in (0, .25, .5, .75, .875, 1., 1.125, 1.25, 1.3125)]; [snare(24 + i / 16, .3 + .05 * i, 180 + 16 * i) for i in range(13)]
drop(25, 38, 1.25); sun(25, 25.95, [cD], 1.1, (SUN,), 1.1); n('horns', 'brass', 25.5, (50, 62, 69), .2, 100)
saw(26, (58, 62, 65), 1.6, .8, 200, 1200); lute(26.1, 62, 1.4, .6); lute(26.85, 58, 1.2, .6); lift(27.76, .375, 1.)
drop(27.76, 38, 1.25); sun(28, 29.2, [cD], 1.1, (SUN,), 1.1); lift(29.5, .25, 1.)
drop(29.5, 31); sun(29.5, 34.1, [cG, cB, cA], .95); drop(33.35, 33, 1.1); lift(34.5, .5, 1.2)
# 34.5: the name is written, the music says it: At-la-ssi
drop(34.5, 38, 1.3); [(lute(t, m, 1.6, 1.3), dot(t, m, 118, 2), n('horns', 'brass', t, (m - 12, m - 24), .16, 106), kick(t, .8)) for t, m in zip((34.55, 34.8, 35.05), SIGN)]; saw(34.5, (62, 66, 69), 1., 1.2, 250, 6000)
sun(35.5, 37.4, [cD, cA], 1., (SUN,)); [snare(37.25 + i / 16, .6 + .1 * i) for i in range(4)]; drop(37.5, 38, 1.2); lute(37.5, 74, 1.4, 1.); lute(37.5, 66, 1.4, .8); saw(37.5, (62, 66, 69, 74), .9, 1.1, 250, 2500)
for k in stems: stems[k] = [(t / K, i, m, d / K, v, p) for t, i, m, d, v, p in stems[k]]
pump = np.ones(N)
for t, g in kicks: i = int(t * SR); q = T(.3); q = q[:N - i]; pump[i:i + len(q)] = np.minimum(pump[i:i + len(q)], 1 - .62 * min(1, g) * np.exp(-q / .085))
pump = np.convolve(pump, np.ones(90) / 90, 'same')[:, None]
lev = lambda x: x / loud(x); music = lev(syn['drum']) * 1.05 + lev(syn['bass']) * .72 * pump ** .6 + (lambda h: h + .8 * filt(h, 2500, 'high'))(lev(syn['hook'])) * .85 + reverb(lev(syn['hook']) * .16, 1.6) + lev(syn['air']) * .62 * pump + band() * .5 * pump ** .4
if os.environ.get('STEM'): print('pitch', [(m, round(1200 * np.log2((lambda x: np.argmax(np.abs(np.fft.rfft(x * np.hanning(len(x)), 1 << 20))[int(.8 * hz(m) * (1 << 20) / SR):int(1.2 * hz(m) * (1 << 20) / SR)]) + int(.8 * hz(m) * (1 << 20) / SR))(string(m, .7)) * SR / (1 << 20) / hz(m)))) for m in (57, 66, 74, 81, 86)])
# the bite swallows the record: it slows down and dies
i0, i1 = int(11.12 / K * SR), int(11.5 / K * SR); q = np.linspace(0, 1, i1 - i0); pos = i0 + (i1 - i0) * (q - q ** 2 * .5); music[i0:i1] = np.stack([np.interp(pos, np.arange(N), music[:, c]) for c in (0, 1)], 1) * (1 - q[:, None] ** 3)
# ================= effects =================
_put = put
def put(t, x, g=1., pan=0., wet=.15, pan2=None): _put(t / K, x, g, pan, wet, pan2)
jing = lambda t, g=1: [put(t + rng.uniform(0, .1), bell(f, .6), .07 * g, rng.uniform(-.4, .4), .4) for f in (2637, 3136, 3951, 4699)]
rattle = lambda t, d, g=.3: [put(t + q, bell(rng.uniform(1500, 3400), .09), .10 * g * 2, rng.uniform(-.4, .4), .15) for q in np.arange(0, d, .035)]
for C, a, b in ((2.5, .8, -.8), (4.5, 0, 0), (7.5, .8, -.8), (14.5, 0, 0), (21.5, .8, -.8), (23.5, 0, 0), (29.5, -.8, .8)): put(C - .26, whoosh(.62, .45), 1., a, .25, b); put(C + .02, thud(70, .2), .5)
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
put(26., boom(1., 44), .5); put(27.34, fade(filt(noise(.24), [1200, 6000], 'band'), .03, .08), .2, .4, .2, -.4); put(27.5, suck(.26), .7); put(27.76, click(2200, .05), 1.6); put(27.76, boom(2., 36), 1.4); [put(27.8 + i * .06, bell(f, 1.4), .06, rng.uniform(-.7, .7), .7) for i, f in enumerate((1175, 1480, 1760, 2349, 2960))]; put(28.66, whoosh(.24), .3); put(28.72, thud(120, .12), .7)
jing(29.35, 1.1); jing(29.8, .7); put(29.95, thud(75, .3), 1.1); put(29.95, bell(1480, 1.), .14, 0, .5); put(30.52, thud(120, .12), .7); jing(31.4, .8)
[put(31.75 + i * .11, bell(f, .9), .16, -.6 + .2 * i, .4) for i, f in enumerate((1175, 1319, 1480, 1568, 1760, 1976, 2349))]; put(33.05, whoosh(.36, .7), .7); put(33.35, thud(75, .3), 1.3); put(33.35, bell(1760, 1.2), .2, 0, .5); put(33.35, boom(1.2, 40), .7)
put(34.05, riser(.4), .6); put(34.1, whoosh(.7, .5), 1.); put(34.5, boom(1.8, 34), 1.3); put(35.1, whoosh(.36, .6), .5); put(37.13, whoosh(.24), .3); put(37.2, thud(120, .12), .7); put(37.75, click(1700, .03), 1.2); put(37.75, blip(620, .12, 930), .16)
fx += reverb(room, 1.4)
# ================= mix =================
hush = np.ones(N)
for a, b in ((11.52, 12.38), (24.88, 24.98), (27.64, 27.74), (34.42, 34.48)): hush[int(a / K * SR):int(b / K * SR)] = .08
hush = np.convolve(hush, np.hanning(600) / np.hanning(600).sum(), 'same'); say = np.zeros(N)
for at, d in VO: say[int(max(0, at - .05) * SR):int((at + d + .03) * SR)] = 1
e = np.convolve(say, np.hanning(4500) / np.hanning(4500).sum(), 'same')[:, None]
music = np.tanh(music / np.percentile(np.abs(music), 99.8) * 1.25) * hush[:, None]; fx = np.tanh(fx / np.percentile(np.abs(fx), 99.8)); music *= .125 / rms(music); fx *= .055 / rms(fx)
def under(x, cut):  # only the band where the voice lives steps aside: the bass and the shine keep driving
    lo, hi = filt(x, 190, 'low'), filt(x, 6000, 'high'); return lo * 10 ** (-1.5 * e / 20) + hi * 10 ** (-3 * e / 20) + (x - lo - hi) * 10 ** (-cut * e / 20)
bed = under(music, 8) + under(fx, 8); sp = np.stack([voice] * 2, 1) * 1.2; mid = lambda x: filt(filt(x, 300, 'high'), 4000, 'low')
gap = lambda at, d: (lambda q: 20 * np.log10(rms(mid(sp)[q]) / rms(mid(bed)[q])))(slice(int(at * SR), int((at + d) * SR)))
more = np.zeros(N)  # every sentence at least 10 dB over the bed
for at, d in VO: more[int(max(0, at - .06) * SR):int((at + d + .04) * SR)] = max(0, 11.6 - gap(at, d))
more = np.convolve(more, np.hanning(4500) / np.hanning(4500).sum(), 'same')[:, None]; lo = filt(bed, 190, 'low') + filt(bed, 6000, 'high'); bed = lo + (bed - lo) * 10 ** (-more / 20)
for at, d in VO: q = slice(int(at * SR), int((at + d) * SR)); print('voice over the bed %.2f: %.1f dB' % (at, 20 * np.log10(rms(mid(sp)[q]) / rms(mid(bed)[q]))))
if os.environ.get('STEM'): wavfile.write('case-music.wav', SR, (music / np.abs(music).max() * 30000).astype(np.int16))
mix = ((bed + sp) * np.clip((END - time) / .12, 0, 1)[:, None])[:int(END * SR)]
wavfile.write('case.raw.wav', SR, (np.tanh(mix / np.percentile(np.abs(mix), 99.95) * 1.1) * 30000).astype(np.int16))
ln = lambda f: float(re.findall(r'I:\s+(-[\d.]+) LUFS', subprocess.run(f'ffmpeg -hide_banner -i {f} -af ebur128 -f null -', shell=True, capture_output=True, text=True).stderr)[-1])
g = -14 - ln('case.raw.wav'); subprocess.run(f'ffmpeg -v error -y -i case.raw.wav -af volume={g:.2f}dB,alimiter=limit=.87:level=0 -ar 44100 case-mix.wav && rm case.raw.wav', shell=True, check=True); print('loudness', ln('case-mix.wav'))
