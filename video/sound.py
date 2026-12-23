"""Voiceover (voice.mp3), original rising cinematic score and effects for offer.html, on its 120 BPM grid -> offer.wav. Needs numpy, scipy, ffmpeg."""
import re, subprocess, numpy as np
from scipy.signal import butter, sosfilt, fftconvolve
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
def piano(m, d=2.6):
    t = T(d); f = n2f(m); return sum(np.sin(2 * np.pi * f * k * np.sqrt(1 + .0004 * k * k) * t) * np.exp(-t * (1.1 + .55 * k)) / k ** 1.25 for k in range(1, 9)) * np.minimum(1, t / .004)
def taiko(f=62, d=.9):
    t = T(d); return np.sin(2 * np.pi * (f * t + f * 1.1 * .03 * (1 - np.exp(-t / .03)))) * np.exp(-t / .2) + .35 * filt(rng.standard_normal(len(t)), [180, 1500], 'band') * np.exp(-t / .035)
def swell(d):  # reversed cymbal
    t = T(d); return filt(rng.standard_normal(len(t)), 4500, 'high') * (t / d) ** 3.5
def crash():
    t = T(2.6); return filt(rng.standard_normal(len(t)), 3800, 'high') * np.exp(-t / .7)
n2f = lambda m: 440 * 2 ** ((m - 69) / 12)
def bar(t0, d, bass_, chord, lift, top=None):
    """one bar of the orchestra; lift 0..1 is how much of it plays, and how bright it is"""
    for n in chord: put('mus', t0 - .05, strings(n, d + .35, 700 + 3200 * lift), .1 + .09 * lift, .45 * (-1) ** n)
    put('mus', t0, strings(bass_, d + .2, 500 + 700 * lift, .08, 0), .3 + .15 * lift); put('mus', t0, strings(bass_ - 12, d + .1, 260, .08, 0), .3)
    seq = [chord[0], chord[1], chord[2], chord[1], chord[0] + 12, chord[2], chord[1], chord[2]]; step = .25 if lift < .55 else .125
    for i in range(int(round(d / step))): put('mus', t0 + i * step, spic(seq[i % 8] + (12 if lift > .75 and i % 4 == 0 else 0), 1300 + 4200 * lift), (.2 + .2 * lift) * (1.25 if i % 4 == 0 else .8), .35 * (-1) ** i)
    if top: put('mus', t0, strings(top, d + .3, 2500 + 4500 * lift, .18, .006), .1 + .22 * lift, .1); put('mus', t0, piano(top), .22)
    if lift > .3:
        for k, g_ in ((0, 1.), (1.5, .55)) if lift < .6 else ((0, 1.), (.75, .5), (1.5, .75), (1.75, .5)): put('drum', t0 + k, taiko(), g_ * (.35 + .6 * lift))
    if lift > .6:
        for n in (bass_, bass_ + 7, bass_ + 12): put('mus', t0, brass(n, d, 500 + 1500 * lift), .1 + .12 * lift, .2 * (-1) ** n)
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
# --- the score: every bar adds something
p, w, b = S['price'], S['win'], S['bye']
for t, m in ((0, 62), (1.13, 65), (2.13, 69)): put('mus', t, piano(m, 3.4), .55); put('mus', t, piano(m - 12, 3.4), .3); put('fx', t, impact(.9), .3)
put('mus', 0, strings(38, 3.9, 300, .8, 0), .35); put('mus', 0, strings(50, 3.9, 500, 1.2), .12)
for t0, m, c in ((3.5, 34, (58, 62, 65)), (5.25, 36, (60, 64, 67))):
    put('mus', t0, strings(m, 1.95, 420, .3, 0), .4)
    for n in c: put('mus', t0, strings(n, 1.95, 1100, .6), .12, .4 * (-1) ** n)
for t, m in ((4, 65), (4.75, 67), (5.5, 69), (6.5, 72)): put('mus', t, piano(m), .5); put('drum', t, taiko(55), .4)
put('fx', 5.4, swell(1.6), .3); put('fx', 5.6, riser(1.4), .2)
# D minor climbing: the top line goes up a step with nearly every bar
Dm, Bb, F, C, Gm, A = (38, (57, 62, 65)), (34, (58, 62, 65)), (41, (57, 60, 65)), (36, (55, 60, 64)), (43, (58, 62, 67)), (45, (57, 61, 64))
tour = list(zip((Dm, Bb, F, C, Dm, Bb, F, C, Dm, Bb, F, C, Gm, A), (69, 70, 72, 72, 74, 74, 76, 76, 77, 77, 79, 79, 81, 81)))
for i, ((r, c), top) in enumerate(tour): bar(S['brand'] + 2 * i, 2, r, c, .12 + .68 * i / 13, top)
put('fx', S['brand'], impact(), .7); put('fx', S['brand'], crash(), .12)
for t in (S['bed'], S['gear'], S['view']): put('fx', t - 1.2, swell(1.2), .16); put('fx', t, crash(), .08)
for i in range(16): put('drum', p - 2 + i * .125, taiko(70, .4), .12 + .5 * (i / 15) ** 1.5)
put('fx', p - 1.6, swell(1.6), .32)
# the price: everything stops but a low note and a heartbeat, then the climb
put('fx', p, impact(2.), .8); put('mus', p, strings(26, 5.4, 220, .1, 0), .45); put('mus', p, strings(38, 5.4, 380, .1, 0), .25)
for i in range(5): put('drum', p + i, taiko(46), .5); put('drum', p + i + .22, taiko(44), .3)
for t, m in ((36.74, 57), (37.49, 58), (38.29, 60)):
    put('fx', t, impact(.8), .7); put('mus', t, brass(m - 24, .7, 900), .3)
    for n in (m, m + 1): put('mus', t, strings(n + 12, 39.45 - t, 2400, .05), .1, .3 * (-1) ** n)
put('fx', w - 1.5, swell(1.4), .4); r = riser(1.4); put('fx', w - 1.45, r, .28)
for i in range(10): put('drum', w - 1.4 + i * .125, taiko(70, .4), .1 + .5 * (i / 9) ** 2)
# 400: D major, the whole orchestra, and it keeps climbing to the logo
put('fx', w, impact(2.4), 1.2); put('fx', w, crash(), .34)
for i, ((r, c), top) in enumerate(zip(((38, (62, 66, 69)), (33, (61, 64, 69)), (35, (62, 66, 71)), (43, (62, 67, 71)), (45, (61, 64, 69))), (78, 81, 83, 86, 88))):
    bar(w + 2 * i, 2, r, c, .86 + .035 * i, top); put('fx', w + 2 * i, crash(), .14)
put('fx', b - .7, swell(1.2), .34)
end = b + .5  # the logo
put('fx', end, impact(2.4), 1.1); put('fx', end, crash(), .3); put('drum', end, taiko(50, 1.4), 1.)
for n in (38, 45, 50): put('mus', end, brass(n, 2.6, 1900), .2, .2 * (-1) ** n)
for n in (26, 38, 57, 62, 66, 69, 74, 78, 86, 90): put('mus', end, strings(n, END - end, 420 if n < 45 else 5200, .06), .3 if n < 45 else .15, .4 * (-1) ** (n // 2))
for i, m in enumerate((74, 78, 81, 86)): put('mus', end + 1.5 + i * .25, piano(m), .4)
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
music_ *= np.interp(t, [0, 6.8, 7, p, p + .1, w - .1, w, b, END], [.42, .55, .8, 1.15, .95, 1, 1.25, 1.25, 1])[:, None]  # quiet start, loudest at 400
# everything makes room for the voice: 40 ms down, 300 ms back up
level = np.convolve(np.abs(voice), np.ones(882) / 882, 'same') > .012; env = np.zeros(N); e = 0.; up, down = 1 - np.exp(-64 / (.04 * SR)), 1 - np.exp(-64 / (.3 * SR))
for i in range(0, N, 64):
    x = level[min(N - 1, i + 1300)]; e += (x - e) * (up if x else down); env[i:i + 64] = e
low = sosfilt(butter(2, 140 / (SR / 2), 'low', output='sos'), music_, axis=0); g = 10 ** (-10 * env / 20)[:, None]; gl = 10 ** (-5 * env / 20)[:, None]
rms = lambda x: np.sqrt((x ** 2).mean()); bed = low * gl + (music_ - low) * g
v = voice / rms(voice[env > .5]) * .16; talk = env > .8
bed *= .16 * 10 ** (-10 / 20) / rms(bed[talk])
print('music under the voice: %.1f dB, in the gaps: %.1f dB' % (20 * np.log10(rms(bed[talk]) / rms(v[talk])), 20 * np.log10(rms(bed[env < .2]) / rms(v[talk]))))
mid = lambda x: sosfilt(butter(2, [300 / (SR / 2), 4000 / (SR / 2)], 'band', output='sos'), x, axis=0)
bm, vm = mid(bed), mid(v); marks = [0, 3.5, 7, 14.5, 23, 29, 35, 41, 46, 51, 55]
for a, c in zip(marks, marks[1:]):
    s_ = slice(int(a * SR), int(c * SR)); k = talk[s_]; print('%5.1f-%4.1f  score %.1f dB   voice over score, speech band: %.1f dB' % (a, c, 20 * np.log10(rms(music_[s_])), 20 * np.log10(rms(vm[s_][k]) / rms(bm[s_][k]))))
fade = np.clip((END - t) / .5, 0, 1)
mix = ((bed + v[:, None]) * fade[:, None])[:int(END * SR)]
wavfile.write('offer.raw.wav', SR, (np.tanh(mix / np.abs(mix).max() * 1.3) * 32000).astype(np.int16))
subprocess.run('ffmpeg -v error -y -i offer.raw.wav -af loudnorm=I=-14:TP=-1.2:LRA=9 -ar 44100 offer.wav && rm offer.raw.wav', shell=True, check=True)
