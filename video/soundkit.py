"""Instruments, effects and helpers shared by sound.py (offer.html) and story_sound.py (story.html). FILM picks the film.
Needs numpy, scipy, mido, ffmpeg, and: apt install fluidsynth musescore-general-soundfont-lossless (MIT / CC0 samples)."""
import os, re, subprocess, tempfile, warnings, numpy as np, mido
from concurrent.futures import ThreadPoolExecutor
from scipy.signal import butter, sosfilt, fftconvolve
from scipy.io import wavfile
warnings.simplefilter('ignore', wavfile.WavFileWarning)
SR = 44100; SF = '/usr/share/sounds/sf2/MuseScore_General_Full.sf2'
FILM = os.environ.get('FILM', 'offer'); html = open(FILM + '.html').read()
END = float(re.search(r'END=([\d.]+)', html).group(1))
S = {k: float(v) for k, v in re.findall(r'(\w+):([\d.]+)', re.search(r'const S=\{(.*?)\}', html).group(1))}
N = int(SR * (END + .5)); rng = np.random.default_rng(7); time = np.arange(N) / SR
CUT = None  # AD=1: the short cut; every note, effect and voice of the long film moves to its place in it, or goes
if os.environ.get('AD'):
    ad = open(FILM + '-ad.html').read(); CUT = [tuple(map(float, q)) for q in re.findall(r'\[([\d.]+),([\d.]+)\]', re.search(r'CUT=\[(.*?)\];', ad).group(1))]
    END = sum(b - a for a, b in CUT); N = int(SR * (END + .5)); time = np.arange(N) / SR
def moved(t, pre=.02):  # -> [(new time, how long until the picture cuts away)]; pre: sounds that lead into a scene
    if not CUT: return [(t, 1e9)]
    out, o = [], 0.
    for a, b in CUT:
        if a - pre <= t < b - .02 and o + t - a > -.02: out.append((max(0., o + t - a), b - t))
        o += b - a
    return out
def when(t): return sum(min(max(t - a, 0), b - a) for a, b in CUT) if CUT else t  # a moment of the long film, on this film's clock
T = lambda d: np.arange(int(SR * d)) / SR
def filt(x, f, kind): return sosfilt(butter(2, np.array(f) / (SR / 2), kind, output='sos'), x, axis=0)
noise = lambda d: rng.standard_normal(int(SR * d))
sweep = lambda f: 2 * np.pi * np.cumsum(f) / SR
# ================= score =================
PAT = dict(vln=(20, 48), vln2=(20, 49), trem=(20, 44), vla=(30, 48), vc=(40, 48), cb=(50, 48), pizz=(0, 45), cbpizz=(50, 45), horn=(0, 60), brass=(0, 61), tbn=(0, 57), tuba=(0, 58), choir=(0, 52),
           bass=(0, 32), oud=(0, 24), mand=(16, 25), harp=(0, 46), kal=(0, 108), glock=(0, 9), cel=(0, 8), taiko=(0, 116), gran=(8, 116), timp=(0, 47), cast=(8, 115), piano=(0, 0))
stems = {k: [] for k in ('str', 'horns', 'low', 'lute', 'drum', 'iron', 'dot', 'kit')}
def n(stem, inst, t, notes, d=.4, v=90, pan=64):
    for m in np.atleast_1d(notes):
        o, vel = rng.uniform(0, .006), int(np.clip(v + rng.integers(-6, 7), 1, 127))
        for u, left in moved(float(t), .5 if stem == 'drum' else .02): stems[stem].append((u + o, inst, int(m), min(float(d), left + .05), vel, pan))
kit = lambda t, m, v=100: n('kit', 'kit', t, m, .3, v)  # 36 kick, 39 clap, 49 crash, 46 open hat
def render(name):
    ev = stems[name]; insts = sorted({e[1] for e in ev}); ch = {k: 9 if k == 'kit' else i + (i > 8) for i, k in enumerate(insts)}
    msgs = [(0, 0, mido.Message('control_change', channel=ch[k], control=0, value=PAT[k][0])) for k in insts if k != 'kit'] + [(0, 1, mido.Message('program_change', channel=ch[k], program=PAT[k][1] if k != 'kit' else 16)) for k in insts]
    msgs += [(0, 2, mido.Message('control_change', channel=ch[e[1]], control=10, value=e[5])) for e in {x[1]: x for x in ev}.values()]
    for t, k, m, d, v, _ in ev: msgs += [(t, 4, mido.Message('note_on', channel=ch[k], note=m, velocity=v)), (t + d, 3, mido.Message('note_off', channel=ch[k], note=m))]
    msgs.sort(key=lambda x: (x[0], x[1])); tr = mido.MidiTrack(); last = 0
    for t, _, m in msgs: k = round(t * 960); tr.append(m.copy(time=k - last)); last = k
    tr.append(mido.MetaMessage('end_of_track', time=960)); f = mido.MidiFile(ticks_per_beat=480); f.tracks.append(tr)
    with tempfile.TemporaryDirectory() as d:
        f.save(d + '/a.mid'); r = subprocess.run(['fluidsynth', '-ni', '-R', '0', '-C', '0', '-g', '.5', '-r', str(SR), '-O', 'float', '-T', 'wav', '-F', d + '/a.wav', SF, d + '/a.mid'], capture_output=True, text=True)
        assert 'not found' not in r.stderr, r.stderr
        x = wavfile.read(d + '/a.wav')[1].astype(float)[:N]
    return name, np.pad(x, ((0, N - len(x)), (0, 0)))
Dm, Bb, F, C, Gm, A7 = (38, (57, 62, 65)), (34, (58, 62, 65)), (41, (57, 60, 65)), (36, (55, 60, 64)), (43, (58, 62, 67)), (45, (57, 61, 64))
D, A, Bm, G = (38, (57, 62, 66)), (33, (57, 61, 64)), (35, (59, 62, 66)), (31, (59, 62, 67))
MINOR = [[(0, 69, .5), (.5, 74, .5), (1, 77, .5), (1.5, 76, .5)], [(0, 74, 1), (1, 77, .5), (1.5, 81, .5)], [(0, 84, 1), (1, 81, .5), (1.5, 79, .5)], [(0, 79, 1), (1, 76, 1)]]
MAJOR = [[(0, 69, .5), (.5, 74, .5), (1, 78, 1)], [(0, 76, 1), (1, 81, 1)], [(0, 83, 1), (1, 81, .5), (1.5, 78, .5)], [(0, 86, 1), (1, 83, .5), (1.5, 81, .5)], [(0, 85, .75), (.75, 88, .75)]]
SIGN = (69, 74, 78)  # At-la-ssi
RIFF = [(0, 0, 112), (.25, 0, 70), (.375, 12, 95), (.75, 10, 90), (1, 7, 104), (1.25, 0, 72), (1.375, 3, 88), (1.625, 5, 92), (1.75, 3, 80)]
def tune(bars, t0, v=95, up=0, parts=('vln',), stem='str', stop=1e9):
    for i, bar in enumerate(bars):
        for o, m, d in bar:
            if t0 + 2 * i + o < stop - .01: [n(stem, k, t0 + 2 * i + o, m + up - (12 if k in ('horn', 'tbn', 'oud', 'vc') else 0), d * 1.02, v) for k in parts]
def guembri(a, z, root=38, v=0):  # double bass pizzicato + plucked bass, the riff of the whole film
    for k in range(int((z - a) / 2 + .99)):
        for o, m, vel in RIFF:
            t = a + 2 * k + o
            if t < z - .01: n('low', 'cbpizz', t, root + m, .3, vel + v); n('low', 'bass', t, root + m, .28, vel + v - 8)
def iron(a, z, v=80):  # qraqeb, from castanets, in the Gnawa gallop
    for i in range(int(round((z - a) * 8))):
        if i % 4 != 1: n('iron', 'cast', a + i / 8, (60, 67)[i % 2], .1, v if i % 4 == 0 else v - 26, 64)
def drums(a, z, v=95, claps=0, kick=1):
    for i in range(int(round((z - a) * 8))):
        t, s = a + i / 8, i % 16
        if s in (0, 6, 12): n('drum', 'taiko', t, 48, .6, v)
        elif s in (3, 10, 14): n('drum', 'taiko', t, 55, .4, v - 25)
        if s == 0: n('drum', 'gran', t, 48, 1.2, v)
        if kick and s % 4 == 0: kit(t, 36, v)
        if claps and s % 8 == 4: kit(t, 39, claps)
def roll(z, k=8, v=100):
    for i in range(k): n('drum', 'taiko', z - (k - i) / 8, 52 + i % 3 * 2, .2, v * (.45 + .55 * (i + 1) / k)); n('drum', 'timp', z - (k - i) / 8, 45, .2, v * (.3 + .6 * (i + 1) / k))
def orch(t0, d, ch, v=80, horns=0, cho=0):  # driving low strings, inner strings, held horns
    r, c = ch; r2 = r if r >= 36 else r + 12
    for i in range(int(round(d * 8))): n('str', 'vc', t0 + i / 8, (r2, r2 + 12, r2 + 7, r2 + 12)[i % 4], .11, v + (18 if i % 4 == 0 else -8), 80)
    for i in range(int(round(d * 4))): n('str', 'vla', t0 + i / 4, c[(0, 2, 1, 2)[i % 4]], .2, v, 48)
    n('str', 'cb', t0, max(r, 28), d, v)
    if horns: n('horns', 'horn', t0, c, d, horns); n('horns', 'tbn', t0, r2, d, horns - 5); n('horns', 'tuba', t0, max(r, 28), d, horns)
    if cho: n('horns', 'choir', t0, [m + 12 for m in c], d + .1, cho)
def hit(t, ch=None, v=112):
    n('drum', 'gran', t, 45, 2, v); n('drum', 'taiko', t, 45, 1, v); kit(t, 49, v - 25)
    if ch: r = ch[0] if ch[0] >= 36 else ch[0] + 12; n('horns', 'brass', t, [r, r + 12] + list(ch[1]), .35, v - 8); n('str', 'vc', t, r, .3, v); n('str', 'vln', t, [m + 12 for m in ch[1]], .3, v)
dot = lambda t, m, v=100, d=1.2: (n('dot', 'kal', t, m, d, v), n('dot', 'cel', t, m, d, v - 25))
def sign(t, gap=.17, v=110):  # the found melody
    for i, m in enumerate(SIGN): dot(t + i * gap, m, v, 2); n('dot', 'glock', t + i * gap, m + 12, 2, v - 22); n('dot', 'oud', t + i * gap, m - 12, 1.5, v)

rms = lambda x: np.sqrt((x ** 2).mean()) + 1e-12; loud = lambda x: rms(x[np.abs(x).max(1) > .02 * np.abs(x).max()])
LEVEL = dict(str=1., horns=.75, low=.95, lute=.65, drum=1.25, iron=.28, dot=.6, kit=.7); HALL = dict(str=.4, horns=.5, low=.08, lute=.3, drum=.25, iron=.15, dot=.45, kit=.08)
def reverb(x, d, lo=250, hi=5500):
    h = rng.standard_normal((int(d * 2.4 * SR), 2)) * np.exp(-T(d * 2.4) / (d * .42))[:, None]; h = filt(filt(h, lo, 'high'), hi, 'low'); h /= np.sqrt((h ** 2).sum(0)); return np.stack([fftconvolve(x[:, c], h[:, c])[:N] for c in (0, 1)], 1)
def band():  # plays every note written so far, in the hall
    with ThreadPoolExecutor(4) as ex: snd = dict(ex.map(render, [k for k in stems if stems[k]]))
    for k in snd: snd[k] *= LEVEL[k] / loud(snd[k])
    return sum(snd.values()) + reverb(sum(snd[k] * HALL[k] for k in snd), 1.9)
# ================= effects =================
fx = np.zeros((N, 2)); room = np.zeros((N, 2))
def put(t, x, g=1., pan=0., wet=.15, pan2=None):
    if CUT:
        for u, left in moved(t, .45): y = x[:int((left + .25) * SR)].copy(); k = min(len(y), int(.2 * SR)); y[-k:] *= np.linspace(1, 0, k) if len(y) < len(x) else 1; lay(u, y, g, pan, wet, pan2)
    else: lay(t, x, g, pan, wet, pan2)
def lay(t, x, g, pan, wet, pan2):
    i = int(max(0, t) * SR); x = x[:max(0, N - i)]; q = np.linspace(pan, pan if pan2 is None else pan2, len(x)); s = np.stack([x * g * np.sqrt((1 - q) / 2), x * g * np.sqrt((1 + q) / 2)], 1) * 1.41; fx[i:i + len(x)] += s; room[i:i + len(x)] += s * wet
def whoosh(d=.7, peak=.5, lo=250, hi=5000):  # passes by: brightens until the peak, then falls away
    t = T(d); x = noise(d); e = np.where(t < peak * d, (t / (peak * d)) ** 2.2, np.exp(-(t - peak * d) / (d * .15))); return (filt(x, [lo, 900], 'band') + filt(x, [1000, hi], 'band') * e * .8) * e
def boom(d=2., f=34): t = T(d); return np.sin(sweep(f + 80 * np.exp(-t / .06))) * np.exp(-t / (d * .25)) * np.minimum(1, (d - t) / .1)
def suck(d): t = T(d); return filt(noise(d), [600, 9000], 'band') * (t / d) ** 4
def riser(d): t = T(d); return (.3 * np.sin(sweep(160 * 6 ** (t / d))) + .5 * filt(noise(d), [900, 8000], 'band')) * (t / d) ** 2.4
def click(f=2500, d=.03): t = T(d); return filt(noise(d), [f * .6, min(f * 1.7, 15000)], 'band') * np.exp(-t / (d * .2))
def thud(f=90, d=.25): t = T(d); return np.sin(sweep(f + f * np.exp(-t / .012))) * np.exp(-t / (d * .25)) + .3 * filt(noise(d), [200, 1200], 'band') * np.exp(-t / .012)
def blip(f, d=.09, f2=None): t = T(d); return np.sin(sweep(np.linspace(f, f2 or f, len(t)))) * np.sin(np.pi * t / d) ** .6
def drip(f): t = T(.16); return np.sin(sweep(f * (1 + 1.1 * (t / .16) ** 2))) * np.exp(-t / .035)
def bell(f, d=1.6): t = T(d); return sum(np.sin(2 * np.pi * f * k * t) * np.exp(-t * (2.2 + 1.1 * k)) * a for k, a in ((1, 1), (2.76, .5), (5.4, .25), (8.9, .12)))
def slow(d, rate): k = max(3, int(d * rate) + 3); return np.interp(np.linspace(0, k - 1, int(SR * d)), np.arange(k), rng.uniform(.3, 1, k))
fade = lambda x, a=.3, z=.3: x * np.minimum(1, np.minimum(np.arange(len(x)) / (a * SR), (len(x) - np.arange(len(x))) / (z * SR)))
wind = lambda d: fade(filt(noise(d), [180, 900], 'band') * slow(d, 1.5))
