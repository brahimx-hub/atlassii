"""Original music and effects for offer.html, on its 120 BPM grid -> offer.wav. Needs numpy, scipy, ffmpeg."""
import re, subprocess, numpy as np
from scipy.signal import butter, sosfilt, lfilter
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
def kick():
    t = T(.32); return np.sin(2 * np.pi * (48 * t + 110 * .035 * (1 - np.exp(-t / .035)))) * np.exp(-t / .11)
def clap():
    t = T(.22); n = filt(rng.standard_normal(len(t)), [900, 5200], 'band'); return n * (np.exp(-t / .055) + .5 * np.exp(-((t - .014) / .004) ** 2))
def hat(d=.03):
    t = T(.12); return filt(rng.standard_normal(len(t)), 7500, 'high') * np.exp(-t / d)
def pluck(f, d=1.1, bright=.5):
    n = int(SR / f); exc = np.zeros(int(SR * d)); exc[:n] = filt(rng.uniform(-1, 1, n), 1500 + 5000 * bright, 'low')
    a = np.zeros(n + 2); a[0] = 1; a[n] = -.4975; a[n + 1] = -.4975
    y = lfilter([1], a, exc); return y / (np.abs(y).max() + 1e-9) * np.exp(-T(d) / (d * .45))[:len(y)]
def bass(f, d):
    t = T(d); x = np.sin(2 * np.pi * f * t) + .35 * np.sin(4 * np.pi * f * t) + .15 * np.sin(6 * np.pi * f * t); return np.tanh(1.4 * x) * np.minimum(1, t / .008) * np.minimum(1, (d - t) / .04)
def pad(fs, d, a=.4):
    t = T(d); x = sum(np.sin(2 * np.pi * f * k * t + rng.uniform(0, 6)) / k ** 1.6 for f in fs for k in (1, 1.004, 2, 3)); return x / len(fs) * np.minimum(1, t / a) * np.minimum(1, (d - t) / .5)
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
D = 50  # D minor pentatonic, bass D2=38
kicks = []
def beat(a, b, full=True):
    for i in range(int(round((b - a) * 2))):
        t = a + i * .5; put('drum', t, kick(), .95); kicks.append(t)
        if i % 2: put('drum', t, clap(), .34)
        put('drum', t + .25, hat(.045), .16, .25)
        if full:
            for k in (.125, .375): put('drum', t + k, hat(.018), .07, -.3)
RIFF = [(0, 12), (.5, 15), (.75, 17), (1.25, 15), (1.5, 12), (2, 10), (2.5, 12), (3, 7), (3.25, 10), (3.5, 12)]
ROOT = [0, 0, 3, -2]
def music(a, b, lead=1.):
    bar = 0
    while a + bar * 2 < b - .01:
        t0 = a + bar * 2; r = ROOT[bar % 4]
        for q, l in ((0, .42), (.75, .2), (1., .3), (1.5, .4)):
            if t0 + q < b: put('mus', t0 + q, bass(n2f(D - 12 + r), l), .34)
        for q, m in RIFF:
            if t0 + q / 2 < b: put('mus', t0 + q / 2, pluck(n2f(D + 12 + m), .9), .26 * lead, .3 * (-1) ** int(q * 4))
        put('mus', t0, pad([n2f(D + r), n2f(D + r + 7), n2f(D + 12 + r)], min(2.3, b - t0)), .07); bar += 1
# --- hook and the search for a place
put('mus', 0, pad([n2f(38), n2f(45), n2f(50)], 5.6, .1), .16)
for t in (0, .85, 1.65): put('fx', t, impact(.9), .5)
for t in (.87, 1.65): put('fx', t - .3, whoosh(.6), .4, -.4 if t < 1 else .4)
hops = [2.75, 3.5, 4.25]
for i, t in enumerate(hops):
    put('drum', t, kick(), .8); put('fx', t, pop([620, 520, 430][i]), .5); put('fx', t + .04, clap(), .4); put('mus', t, pluck(n2f([74, 72, 69][i]), 1.), .4)
for i in range(12): put('drum', 2.5 + i * .25, hat(.02), .08, .3 * (-1) ** i)
put('fx', 5.0, bell(n2f(86)), .22); put('fx', 4.5, riser(1.), .3)
# --- the tour
beat(S['brand'], S['price']); music(S['brand'], S['price'])
put('fx', S['brand'], impact(), .8)
for k in ('hotel', 'desk', 'enter', 'types', 'bed', 'salon', 'wet', 'park', 'site'): put('fx', S[k] - .33, whoosh(), .5)
for t in (S['types'] + .3, S['types'] + 1.2): put('fx', t + .25, pop(300), .4)
put('fx', S['salon'] + 1.15, bell(n2f(81)), .25); put('fx', S['gear'] - .45, whoosh(.6, .7), .5)
for i in range(4): put('fx', S['gear'] + .28 + i * .5, clap(), .5); put('fx', S['gear'] + .28 + i * .5, pop(220), .5)
put('fx', S['view'] - .4, whoosh(.8), .45); put('fx', S['view'] + .3, bell(n2f(78)), .2)
put('fx', S['park'] + .15, filt(rng.standard_normal(int(SR * .9)), [1700, 2600], 'band') * np.sin(np.linspace(0, np.pi, int(SR * .9))) ** 2, .16); put('fx', S['park'] + 1.2, impact(.8), .5)
for i in range(3): put('fx', S['wifi'] + .3 + i * .25, pop(600 + 200 * i), .4)
for i in range(2): put('fx', S['desk'] + .5 + i * .16, bell(n2f(88)), .3)  # the desk bell
# --- the price: drums stop, three hits, silence, then the drop
p, w = S['price'], S['win']
put('fx', p, impact(), .6); put('mus', p, pad([n2f(38), n2f(39)], 2.4, .1), .12)
for i in range(8): put('fx', p + i * .25, hat(.012), .22)
for i in range(3):
    put('fx', p + 1 + i * .5, impact(.6), .75); put('fx', p + 1.2 + i * .5, whoosh(.22, .4), .55)
r = riser(1.); put('fx', w - 1.04, r * (np.arange(len(r)) < SR * .92), .55)
put('fx', w, impact(2.2), 1.15); put('fx', w, clap(), .7); put('fx', w + .02, bell(n2f(86)), .3)
beat(w, S['bye'] + 2); music(w, S['bye'] + 2, 1.15)
for i in range(7): put('fx', S['week'] + .32 + i * .1, pop(480 + 60 * i), .3)
for i in range(6): put('fx', S['week'] + 1.12 + i * .075, hat(.01), .25)
put('fx', S['week'] + 1.6, impact(1.), .7); put('fx', S['week'] + 1.6, bell(n2f(86)), .3)
for i in range(10): put('fx', S['site'] + .32 + i * .07, hat(.008), .28)
put('fx', S['site'] + 2.1, pop(900), .6); put('fx', S['site'] + 2.2, bell(n2f(81)), .3); put('fx', S['site'] + 2.5, whoosh(.8, .6), .45)
# --- goodbye
b = S['bye']; put('fx', b + .1, whoosh(.8), .4); put('fx', b + .85, pop(500), .5)
put('mus', b + 2, pad([n2f(38), n2f(50), n2f(57), n2f(62)], END - b - 2, .02), .2); put('fx', b + 2, impact(1.6), .7)
for i, m in enumerate((62, 65, 69, 74)): put('mus', b + 2 + i * .12, pluck(n2f(m), 1.8), .4)
# --- mix: the music breathes with the kick
t = np.arange(N) / SR; duck = np.ones(N)
for k in kicks:
    i = int(k * SR); m = min(N, i + int(.3 * SR)); duck[i:m] = np.minimum(duck[i:m], 1 - .5 * np.exp(-(t[i:m] - k) / .09))
mix = bus['drum'] + bus['mus'] * duck[:, None] + bus['fx'] * .8
mix = np.tanh(mix * .9); fade = np.clip((END - t) / .5, 0, 1); mix = (mix * fade[:, None])[:int(END * SR)]
wavfile.write('offer.raw.wav', SR, (mix / np.abs(mix).max() * .95 * 32767).astype(np.int16))
subprocess.run('ffmpeg -v error -y -i offer.raw.wav -af loudnorm=I=-14:TP=-1.2:LRA=9 -ar 44100 offer.wav && rm offer.raw.wav', shell=True, check=True)
