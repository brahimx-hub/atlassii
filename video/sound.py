"""Voiceover (voice.mp3), original score (Gnawa rhythm + orchestra) and effects for offer.html, on its 120 BPM grid -> offer.wav. Needs numpy, scipy, ffmpeg."""
import re, subprocess, numpy as np
from scipy.signal import butter, sosfilt, lfilter, fftconvolve
from scipy.io import wavfile
SR = 44100
html = open('offer.html').read()
END = float(re.search(r'END=([\d.]+)', html).group(1))
S = {k: float(v) for k, v in re.findall(r'(\w+):([\d.]+)', re.search(r'const S=\{(.*?)\}', html).group(1))}
N = int(SR * (END + .5)); rng = np.random.default_rng(7)
bus = {k: np.zeros((N, 2)) for k in ('drum', 'mus', 'fx')}
T = lambda d: np.arange(int(SR * d)) / SR
def filt(x, f, kind): return sosfilt(butter(2, np.array(f) / (SR / 2), kind, output='sos'), x)
def put(b, t, x, g=1., pan=0.):
    i = int(t * SR)
    if i < 0: x, i = x[-i:], 0
    x = x[:max(0, N - i)]
    bus[b][i:i + len(x), 0] += x * g * min(1, 1 - pan); bus[b][i:i + len(x), 1] += x * g * min(1, 1 + pan)
def whoosh(d=.7, peak=.45):
    t = T(d); n = rng.standard_normal(len(t)); env = np.where(t < peak * d, (t / (peak * d)) ** 2.5, np.exp(-(t - peak * d) / (d * .16)))
    lo, hi = filt(n, [250, 1100], 'band'), filt(n, [1200, 6000], 'band'); return (lo * 1.1 + hi * env) * env
def impact(d=1.6):
    t = T(d); return np.sin(2 * np.pi * (36 * t + 90 * .07 * (1 - np.exp(-t / .07)))) * np.exp(-t / .4) + .5 * filt(rng.standard_normal(len(t)), 2600, 'low') * np.exp(-t / .09)
def riser(d):
    t = T(d); f = 180 * (8 ** (t / d)); return (np.sin(2 * np.pi * np.cumsum(f) / SR) * .25 + filt(rng.standard_normal(len(t)), [900, 7000], 'band') * .5) * (t / d) ** 2.2
def pop(f=700):
    t = T(.12); return np.sin(2 * np.pi * (f * t + f * .5 * .02 * (1 - np.exp(-t / .02)))) * np.exp(-t / .03)
def bell(f):
    t = T(1.4); return sum(np.sin(2 * np.pi * f * k * t) * np.exp(-t * (2 + k)) / k for k in (1, 2.01, 3.02))
n2f = lambda m: 440 * 2 ** ((m - 69) / 12)
def saw(f, d, det=(-.006, -.0025, 0, .003, .0065), vib=0.):
    t = T(d); bend = vib * np.sin(2 * np.pi * 5.2 * t) * np.minimum(1, t / .5) / 5.2
    return sum(((f * (1 + k) * t + f * bend + rng.uniform()) % 1) * 2 - 1 for k in det) / len(det)
def env_(d, a, r): t = T(d); return np.minimum(1, t / a) * np.minimum(1, (d - t) / r)
def strings(m, d, bright, a=.35, vib=.004): return filt(filt(saw(n2f(m), d, vib=vib), bright, 'low'), 110, 'high') * env_(d, a, min(.5, d / 2))
def spic(m, bright): return filt(saw(n2f(m), .24), bright, 'low') * np.exp(-T(.24) / .075) * np.minimum(1, T(.24) / .006)
def brass(m, d, top):  # opens up like a horn section
    x = saw(n2f(m), d); w = np.minimum(1, T(d) / .25)[:len(x)]; return np.tanh(1.6 * (filt(x, top * .3, 'low') * (1 - w) + filt(x, top, 'low') * w)) * env_(d, .03, min(.6, d / 2))
def taiko(f=62, d=.9):
    t = T(d); return np.sin(2 * np.pi * (f * t + f * 1.1 * .03 * (1 - np.exp(-t / .03)))) * np.exp(-t / .2) + .35 * filt(rng.standard_normal(len(t)), [180, 1500], 'band') * np.exp(-t / .035)
def swell(d):  # reversed cymbal
    t = T(d); return filt(rng.standard_normal(len(t)), 4500, 'high') * (t / d) ** 3.5
def crash():
    t = T(2.6); return filt(rng.standard_normal(len(t)), 3800, 'high') * np.exp(-t / .7)
n2f = lambda m: 440 * 2 ** ((m - 69) / 12)
def kick():
    t = T(.34); return np.sin(2 * np.pi * (47 * t + 130 * .03 * (1 - np.exp(-t / .03)))) * np.exp(-t / .12) + .25 * filt(rng.standard_normal(len(t)), 3000, 'high') * np.exp(-t / .004)
def clap():
    t = T(.22); n = filt(rng.standard_normal(len(t)), [900, 5200], 'band'); return n * (np.exp(-t / .055) + .5 * np.exp(-((t - .014) / .004) ** 2))
def pluck(m, d=.9, bright=.5):
    f = n2f(m); n = int(SR / f); exc = np.zeros(int(SR * d)); exc[:n] = filt(rng.uniform(-1, 1, n), 1200 + 5000 * bright, 'low')
    a = np.zeros(n + 2); a[0] = 1; a[n] = a[n + 1] = -.4975
    y = lfilter([1], a, exc); return y / (np.abs(y).max() + 1e-9) * np.exp(-T(d) / (d * .45))
def guembri(m, d=.42):  # the bass lute: round pluck, skin thump, a little rattle
    t = T(d); x = pluck(m, d, .25) + .7 * np.sin(2 * np.pi * n2f(m) * t) * np.exp(-t / .16); return np.tanh(1.8 * x) * np.minimum(1, (d - t) / .04) + .3 * filt(rng.standard_normal(len(t)), [250, 900], 'band') * np.exp(-t / .012)
def qraqeb(open_=False):  # iron castanets
    t = T(.12); d = .035 if open_ else .014; return (filt(rng.standard_normal(len(t)), [2800, 9000], 'band') + .3 * sum(np.sin(2 * np.pi * f * t) for f in (3170, 4410, 6230))) * np.exp(-t / d)
RIFF = [(0, 0), (.25, 0), (.375, 12), (.75, 10), (1, 7), (1.25, 0), (1.375, 3), (1.625, 5), (1.75, 3)]  # guembri, semitones over the root
LEAD = [[(0, 12), (.375, 15), (.75, 17), (1, 19), (1.5, 17), (1.75, 15)], [(0, 17), (.375, 15), (.75, 12), (1, 10), (1.25, 12), (1.5, 7)]]
def groove(a, b, kick_=1., tbel=0., iron=1., claps=0., bass=1.):
    for i in range(int(round((b - a) * 8))):
        t = a + i / 8; s = i % 16
        if t >= b - .01: break
        if iron and s % 4 != 1: put('drum', t, qraqeb(s % 4 == 0), iron * (.3 if s % 4 == 0 else .17), .35 * (-1) ** i)
        if kick_ and s % 4 == 0: put('drum', t, kick(), kick_)
        if claps and s % 8 == 4: put('drum', t, clap(), claps)
        if tbel and s in (0, 3, 6, 10, 12, 14): put('drum', t, taiko(66), tbel * (1 if s in (0, 6, 12) else .55))
def guem(a, b, root=38, g_=.55):
    k = 0
    while a + 2 * k < b - .01:
        for o, m in RIFF:
            if a + 2 * k + o < b - .01: put('mus', a + 2 * k + o, guembri(root + m), g_, .08)
        k += 1
def lead(a, b, base=62, g_=.3):
    k = 0
    while a + 2 * k < b - .01:
        for o, m in LEAD[k % 2]:
            if a + 2 * k + o < b - .01: put('mus', a + 2 * k + o, pluck(base + m, .8, .8), g_, .3); put('mus', a + 2 * k + o + .1875, pluck(base + m, .5, .5), g_ * .35, -.4)
        k += 1
def fill_(b, n=8, g_=.6):  # drum roll into b
    for i in range(n): put('drum', b - (n - i) / 8, taiko(72 + 3 * i, .35), g_ * (.25 + .75 * (i + 1) / n)); put('drum', b - (n - i) / 8, clap(), .22 * (i + 1) / n)
def orch(t0, d, root, chord, lift, top=None):
    for n in chord: put('mus', t0 - .05, strings(n, d + .3, 900 + 3000 * lift), .08 + .09 * lift, .45 * (-1) ** n)
    seq = [0, 1, 2, 1, 2, 0, 1, 2]
    for i in range(int(round(d * 8))): put('mus', t0 + i / 8, spic(chord[seq[i % 8]] + (12 if i % 3 == 0 else 0), 1500 + 4000 * lift), (.16 + .22 * lift) * (1.35 if i % 4 == 0 else .75), .35 * (-1) ** i)
    if top: put('mus', t0, strings(top, d + .2, 2500 + 4500 * lift, .1, .006), .1 + .2 * lift, .1)
    if lift > .55:
        for o, l in ((0, .34), (.75, .2), (1, .34), (1.5, .4)):
            if o < d: [put('mus', t0 + o, brass(n, l, 700 + 1700 * lift), .13 + .1 * lift, .2 * (-1) ** n) for n in (root, root + 7, root + 12)]
# --- the voiceover, one sentence at a time: (start in voice.mp3, end, place in the film)
VO = [(0, .92, .1), (1.2, 2.02, 1.2), (2.27, 3.05, 2.2), (3.36, 5.14, 3.55), (5.33, 6.32, 5.45), (6.52, 9.11, 6.95), (9.35, 11.92, 9.55),
      (12.1, 13.42, 12.15), (13.67, 14.63, 13.6), (14.86, 16.21, 14.65), (16.39, 17.25, 16.1), (17.46, 18.77, 17.1), (18.99, 21.04, 18.55),
      (21.26, 22.98, 20.75), (23.2, 26.84, 23), (27.11, 27.69, 27.05), (27.96, 28.57, 27.8), (28.78, 30.84, 28.92), (31.06, 32.54, 31.05),
      (32.76, 35.03, 32.68), (35.29, 35.79, 35.25), (36.17, 39.39, 36.05), (39.6, 39.95, 39.6), (40.23, 42.28, 40.4), (42.5, 45.56, 42.9),
      (45.74, 48.38, 46.1), (48.56, 49.18, 48.9), (49.42, 50.01, 49.65), (50.23, 51.6, 51), (51.82, 52.7, 52.5)]
raw = subprocess.run('ffmpeg -v error -i voice.mp3 -af highpass=f=75,acompressor=threshold=-20dB:ratio=2.5:attack=8:release=120:makeup=3,equalizer=f=3500:t=q:w=1:g=2 -ac 1 -ar 44100 -f f32le -', shell=True, check=True, capture_output=True).stdout
raw = np.frombuffer(raw, np.float32).astype(float); voice = np.zeros(N)
for a, b, at in VO:
    a, b = max(0, a - .05), b + .09; x = raw[int(a * SR):int(b * SR)].copy(); f = int(.02 * SR)
    x[:f] *= np.linspace(0, 1, f); x[-f:] *= np.linspace(1, 0, f); i = int(max(0, at - .05) * SR); voice[i:i + len(x)] += x
# --- the score: it hits from the first frame, changes every few seconds, and never fades out
p, w, b = S['price'], S['win'], S['bye']
Dm, Bb, F, C, Gm, A = (38, (57, 62, 65)), (34, (58, 62, 65)), (41, (57, 60, 65)), (36, (55, 60, 64)), (43, (58, 62, 67)), (45, (57, 61, 64))
drop = lambda t, g_=1.: (put('fx', t, impact(1.8), g_), put('fx', t, crash(), .22 * g_))
# hook: guembri and iron alone, one hit per question
drop(0, .9); guem(0, 3.25, g_=.62); groove(0, 3.25, kick_=.55, iron=.9)
for t, m in ((1.13, 65), (2.13, 69)): put('fx', t, impact(.9), .6); put('mus', t, brass(m - 24, .5, 1500), .3)
# looking for a place: tension climbs with every closed door
groove(3.5, 6.5, kick_=.8, iron=1., claps=.2); guem(3.5, 6.5, 38)
for t, m in ((4, 50), (4.75, 51), (5.5, 53)): put('fx', t, impact(.7), .55); [put('mus', t, brass(m + o, .5, 1700), .2) for o in (0, 7)]
put('fx', 5.4, swell(1.6), .35); put('fx', 5.6, riser(1.4), .25); fill_(7, 8)
# drop 1: Atlassi
drop(7); groove(7, 12, .9, .35, 1., .35); guem(7, 12); lead(7, 12, g_=.32)
for i, ((r, c), top) in enumerate(((Dm, 69), (Bb, 70), (C, 72))): orch(7 + 2 * i, 2 if i < 2 else 1, r, c, .35, top)
fill_(12, 4, .4)
# the desk, the door, the two choices: the lute answers the orchestra
groove(12, 18, .9, .45, 1.1, .4); guem(12, 18)
for i, ((r, c), top) in enumerate(((Dm, 74), (F, 72), (C, 76))): orch(12 + 2 * i, 2, r, c, .5, top)
lead(14, 18, g_=.3); put('fx', 17.3, swell(1.2), .3)
# the bedroom: the drums step back for two seconds
groove(18.5, 20.5, 0, 0, .55); [put('mus', 18.5 + i / 4, pluck(m, 1.2, .7), .3, .3 * (-1) ** i) for i, m in enumerate((74, 77, 81, 86, 84, 81, 77, 74))]
[put('mus', 18.45, strings(n, 2.2, 1800, .4), .13, .4 * (-1) ** n) for n in (50, 58, 62, 65, 70)]
fill_(20.5, 4, .5)
# salon and equipment: back in, a stop and a hit for every card
drop(20.5, .8); groove(20.5, 23, 1., .5, 1.1, .45); guem(20.5, 23); orch(20.5, 2, *Dm, .6, 77); fill_(23, 4)
drop(23, .8); groove(23, 27, .8, 0, 1.2, .3); guem(23, 27, 38, .6)
for d, m in ((.02, 50), (.76, 53), (1.78, 55), (2.98, 57)): put('fx', 23 + d, impact(.7), .6); [put('mus', 23 + d, brass(m + o, .45, 2200), .24) for o in (0, 7, 12)]
fill_(27, 4); groove(27, 29, 1., .55, 1.1, .45); guem(27, 29, 34); orch(27, 2, *Bb, .65, 77); lead(27, 29, g_=.3)
put('fx', 27.8, swell(1.2), .3)
# the view: air, then the run to the price
groove(29, 31, 0, 0, .5, 0); [put('mus', 28.95, strings(n, 2.2, 2600, .5), .16, .4 * (-1) ** n) for n in (53, 57, 60, 65, 69, 77)]
[put('mus', 29 + i / 4, pluck(m, 1.4, .8), .32, .3 * (-1) ** i) for i, m in enumerate((77, 81, 84, 89, 88, 84, 81, 79))]; fill_(31, 4)
drop(31, .8); groove(31, 35, 1.05, .65, 1.2, .5); guem(31, 33, 43); guem(33, 34.5, 45); orch(31, 2, *Gm, .75, 79); orch(33, 2, *A, .85, 81); lead(31, 33, 67, .3)
put('fx', 33.5, swell(1.5), .4); put('fx', 33.6, riser(1.4), .3); fill_(35, 12, .8)
# the price: a clock that speeds up over a low note
put('fx', p, impact(2.), 1.); put('mus', p, strings(26, 5.6, 220, .1, 0), .45); put('mus', p, strings(38, 5.6, 420, .1, 0), .28)
for t, st in [(p + i * .5, .3) for i in range(6)] + [(p + 3 + i * .25, .34) for i in range(8)] + [(p + 5 + i * .125, .4) for i in range(7)]: put('drum', t, qraqeb(True), st * 1.1); put('drum', t, taiko(46, .4), st * .9)
for t, m in ((36.74, 57), (37.49, 58), (38.29, 60)):
    put('fx', t, impact(.8), .8); put('mus', t, brass(m - 24, .7, 1100), .34)
    for n in (m, m + 1): put('mus', t, strings(n + 12, 39.45 - t, 2600, .05), .11, .3 * (-1) ** n)
put('fx', w - 1.5, swell(1.4), .45); put('fx', w - 1.45, riser(1.4), .32)
# 400: major key, everyone plays, and it does not let go until the last frame
drop(w, 1.5); prog = ((38, (62, 66, 69)), (33, (61, 64, 69)), (35, (62, 66, 71)), (43, (62, 67, 71)), (45, (61, 64, 69)))
def big(t0, d, r, c, top, lift):
    orch(t0, d, r, c, lift, top); groove(t0, t0 + d, 1.15, .8, 1.35, .6)
    for i in range(int(d * 4)): put('mus', t0 + i / 4, guembri((r if r > 36 else r + 12) + (0, 0, 12, 7)[i % 4]), .5)
    for i in range(int(d * 4)): put('mus', t0 + i / 4, pluck(c[(0, 2, 1, 2)[i % 4]] + 12 + 12 * (i % 4 == 1), .7, .9), .3, .35 * (-1) ** i)
for i, ((r, c), top) in enumerate(zip(prog, (78, 81, 83, 86, 88))):
    big(w + 2 * i, 2 if i < 4 else 1.5, r, c, top, .85 + .03 * i)
    if i: put('fx', w + 2 * i, crash(), .16)
    if i in (0, 1, 3): fill_(w + 2 * i + 2, 4, .55)
fill_(b, 8, .8); put('fx', b - 1, swell(1.), .4)
end = b + .5  # the logo: the last hit is on the last beat, so the film loops straight into its first one
drop(end, 1.4); big(end, 2, 38, (62, 66, 69), 86, .9); big(end + 2, 1, 43, (62, 67, 71), 88, .95); fill_(54.5, 4, .8)
drop(54.5, 1.3); [put('mus', 54.5, brass(n, .45, 2600), .3) for n in (38, 45, 50, 57)]; [put('mus', 54.5, strings(n, .5, 6000, .01), .16) for n in (62, 66, 69, 74, 81, 86)]
# --- effects, kept small so the score leads
for k in ('hotel', 'desk', 'enter', 'types', 'bed', 'salon', 'wet', 'park', 'site'): put('fx', S[k] - .33, whoosh(), .32)
for t in (1.13, 2.13): put('fx', t - .3, whoosh(.6), .28, -.4 if t < 2 else .4)
for d in (.02, .76, 1.78, 2.98): put('fx', S['gear'] + d + .15, pop(220), .35)
put('fx', S['salon'] + 1.15, bell(n2f(81)), .14); put('fx', S['view'] - .4, whoosh(.8), .3)
for t in (36.74, 37.49, 38.29): put('fx', t + .36, whoosh(.22, .4), .45)
for i in range(7): put('fx', S['week'] + .57 + i * .09, pop(480 + 60 * i), .16)
put('fx', S['week'] + 2.05, impact(1.), .7); put('fx', S['site'] + 3.7, pop(900), .4); put('fx', b - .5, whoosh(.8, .6), .35)
# --- mix: a hall around the orchestra, drier for the effects
t = np.arange(N) / SR
hall = rng.standard_normal((int(2.4 * SR), 2)) * np.exp(-T(2.4) / .55)[:, None]; hall = sosfilt(butter(1, [250 / (SR / 2), 5000 / (SR / 2)], 'band', output='sos'), hall, axis=0); hall /= np.sqrt((hall ** 2).sum(0))
send = bus['mus'] * .5 + bus['drum'] * .28 + bus['fx'] * .12; wet = np.stack([fftconvolve(send[:, c], hall[:, c])[:N] for c in (0, 1)], 1)
score = bus['mus'] + bus['drum'] * .9 + bus['fx'] * .8 + wet
gate = np.ones(N); a0, a1 = int((w - .13) * SR), int(w * SR) - 40; gate[a0:a1] = 0; n_ = int(.02 * SR); gate[a0 - n_:a0] = np.linspace(1, 0, n_); score *= gate[:, None]  # a breath of silence before 400
music_ = np.tanh(score / np.percentile(np.abs(score), 99.7) * .95)
music_ *= np.interp(t, [0, 7, p - .01, p, w - .13, w, END], [.85, .9, 1.05, .9, 1, 1.2, 1.2])[:, None]  # still loudest at 400
# everything makes room for the voice: 40 ms down, 300 ms back up
level = np.convolve(np.abs(voice), np.ones(882) / 882, 'same') > .012; env = np.zeros(N); e = 0.; up, down = 1 - np.exp(-64 / (.04 * SR)), 1 - np.exp(-64 / (.3 * SR))
for i in range(0, N, 64):
    x = level[min(N - 1, i + 1300)]; e += (x - e) * (up if x else down); env[i:i + 64] = e
low = sosfilt(butter(2, 140 / (SR / 2), 'low', output='sos'), music_, axis=0); g = 10 ** (-10 * env / 20)[:, None]; gl = 10 ** (-5 * env / 20)[:, None]
rms = lambda x: np.sqrt((x ** 2).mean()); bed = low * gl + (music_ - low) * g
v = voice / rms(voice[env > .5]) * .16; talk = env > .8
bed *= .16 * 10 ** (-7 / 20) / rms(bed[talk])
print('music under the voice: %.1f dB, in the gaps: %.1f dB' % (20 * np.log10(rms(bed[talk]) / rms(v[talk])), 20 * np.log10(rms(bed[env < .2]) / rms(v[talk]))))
mid = lambda x: sosfilt(butter(2, [300 / (SR / 2), 4000 / (SR / 2)], 'band', output='sos'), x, axis=0)
bm, vm = mid(bed), mid(v); marks = [0, 3.5, 7, 14.5, 23, 29, 35, 41, 46, 51, 55]
for a, c in zip(marks, marks[1:]):
    s_ = slice(int(a * SR), int(c * SR)); k = talk[s_]; print('%5.1f-%4.1f  score %.1f dB   voice over score, speech band: %.1f dB' % (a, c, 20 * np.log10(rms(music_[s_])), 20 * np.log10(rms(vm[s_][k]) / rms(bm[s_][k]))))
fade = np.clip((END - t) / .06, 0, 1)
mix = ((bed + v[:, None]) * fade[:, None])[:int(END * SR)]
wavfile.write('offer.raw.wav', SR, (np.tanh(mix / np.abs(mix).max() * 1.3) * 32000).astype(np.int16))
subprocess.run('ffmpeg -v error -y -i offer.raw.wav -af loudnorm=I=-14:TP=-1.2:LRA=9 -ar 44100 offer.wav && rm offer.raw.wav', shell=True, check=True)
