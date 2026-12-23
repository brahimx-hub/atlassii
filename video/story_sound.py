"""Sound of story.html -> story.wav and story/mouth.js. Three people have voices (voices/*.mp3): the owner and two visitors.
The others speak through instruments: driver = oud, clerk = muted trumpet, doors = oboe and bassoon. AD=1 makes story-ad.wav, the sound of the 30 s cut (story-ad.html).
The three notes of Atlassi (At-la-ssi) are missing until the billboard lights up."""
import os; os.environ['FILM'] = 'story'
from soundkit import *
W, FULL, OUT = float(re.search(r'WIN=([\d.]+)', html).group(1)), float(re.search(r'END=([\d.]+)', html).group(1)), 'story-ad' if CUT else 'story'
PAT.update(oboe=(0, 68), fag=(0, 70), mute=(0, 59), vib=(0, 11), wood=(0, 115)); stems['talk'] = []; stems['toy'] = []
LEVEL['toy'] = .7; HALL['toy'] = .3
SAY = []
def say(inst, a, b, notes, v=112):  # one note per syllable, slightly uneven like speech
    SAY.extend((u, u + b - a) for u, _ in moved(a)); d = (b - a) / len(notes)
    for i, m in enumerate(notes): n('talk', inst, a + d * i + rng.uniform(0, .02), m, d * (.8 if i < len(notes) - 1 else 1.15), v)
sq, do, pr, al, bo, li, of, ak, bk, ke, sa, by = (S[k] for k in ('sq', 'doors', 'price', 'alone', 'board', 'alive', 'offer', 'ask', 'book', 'key', 'salon', 'bye'))
say('oud', sq + .4, sq + 1.65, (50, 54, 57, 57, 62, 57, 62)); say('oboe', do + .55, do + 1, (76, 70)); say('fag', do + 2., do + 2.45, (50, 46, 45, 41))
say('mute', pr + .3, pr + 1.1, (65, 65, 67, 70)); say('mute', pr + 1.3, pr + 1.95, (70, 67, 67, 65))

# --- the three real voices (voices/*.mp3): who, start and end in the recording, place in the film, level in dB
VO = [('him', .04, 1.15, sq + 1.85, 0), ('him', 1.55, 3.46, sq + 3.02, 0), ('him', 3.81, 5.32, pr + 2.35, 0), ('me', .07, 1.44, li + .62, 0), ('him', 5.65, 6.14, li + 2.7, 0),
      ('me', 1.64, 3.49, li + 3.35, 0), ('me', 3.85, 4.7, li + 5.38, 0), ('me', 4.97, 6.32, of + .06, 0), ('me', 6.42, 7.99, of + 1.52, 0), ('me', 8.3, 9.25, of + 3.18, 0), ('me', 9.47, 10.44, of + 4.4, 0),
      ('him', 6.42, 6.98, ak + .35, -2), ('him', 7.33, 7.82, ak + 1.42, -3), ('me', 10.71, 11.91, W - .59, 4), ('him', 8.19, 8.82, bk + .1, 1),
      ('me', 12.13, 13.24, bk + 1.02, 0), ('me', 13.31, 14.88, bk + 2.3, 0), ('me', 15.09, 15.93, bk + 4.04, 0), ('me', 16.13, 16.91, ke + .16, 0), ('next', .12, 2.22, sa + 3.68, 0), ('me', 17.14, 18.94, by + .8, 0)]
load = lambda k: np.frombuffer(subprocess.run(f'ffmpeg -v error -i voices/{k}.mp3 -af highpass=f=80,acompressor=threshold=-22dB:ratio=2.5:attack=8:release=120:makeup=2,equalizer=f=3500:t=q:w=1:g=2 -ac 1 -ar 44100 -f f32le -', shell=True, check=True, capture_output=True).stdout, np.float32).astype(float)
VO = [(k, a, b, u, db) for k, a, b, at, db in VO for u, _ in moved(at)]
raw = {k: load(k) for k in ('me', 'him', 'next')}; voice = {k: np.zeros(N) for k in raw}
for k, a, b, at, db in VO:
    a, b = a - .04, b + .07; x = raw[k][max(0, int(a * SR)):int(b * SR)].copy(); f = int(.02 * SR); x[:f] *= np.linspace(0, 1, f); x[-f:] *= np.linspace(1, 0, f)
    x *= .16 * 10 ** (db / 20) / loud(x[:, None]); i = int((at - .04) * SR); voice[k][i:i + len(x)] += x
mouth = {}  # one value a frame: how open the mouth is
for k, x in ([] if CUT else voice.items()):
    f = SR // 30; y = filt(x, [250, 3000], 'band'); e = np.array([rms(y[i * f:(i + 1) * f + f // 2]) for i in range(int(END * 30) + 1)])
    ref = np.percentile(e[e > 1e-3], 90); e = np.where(e < ref * .12, 0, np.clip(e / ref, 0, 1) ** .75); e = np.convolve(e, (.2, .6, .2), 'same'); mouth[k] = e
if not CUT: open('story/mouth.js', 'w').write('// written by story_sound.py from the voices\nconst MOUTH={' + ','.join(k + ':[' + ','.join('%g' % round(float(q), 2) for q in v) + ']' for k, v in mouth.items()) + '};\n')

# ================= score =================
def bounce(a, z, chords, v=84, step=2):  # comedy walk: low pluck on the beat, chord off the beat
    for i in range(int(round((z - a) * 2))):
        r, c = chords[int(i / 2 // step) % len(chords)]; t = a + i / 2
        n('toy', 'cbpizz', t, (r if r >= 36 else r + 12) + (7 if i % 2 else 0), .3, v + 14); n('toy', 'pizz', t + .25, c, .15, v)
def ticks(a, z, v=70):
    for i in range(int(round((z - a) * 2))): n('toy', 'wood', a + i / 2, (76, 71)[i % 2], .1, v)
# landing: sun, claps, an oud that is happy too early
hit(0, D, 100); guembri(0, 5.5, 38, -4); iron(0, 5.5, 78); drums(0, 3.5, 84, 80); tune(MAJOR[:2], 0, 104, 0, ('oud', 'mand'), 'lute', 3.5); bounce(0, 3.5, [D, G], 74)
# the gate: everything opens
hit(3.5, G, 110); orch(3.5, 1, G, 88, 90, 84); orch(4.5, 1, A7, 92, 96, 84); drums(3.5, 5.5, 98, 90); tune([[(0, 83, .5), (.5, 86, .5), (1, 85, .5), (1.5, 88, .5)]], 3.5, 108, 0, ('vln', 'horn'))
# the square: friendly, and then the taxi is gone and so is the band
bounce(5.5, 7.5, [D, G], 80, 1); iron(5.5, 7.5, 60); [n('lute', 'harp', sq + 2 + i * .12, m, .8, 74) for i, m in enumerate((74, 69, 66, 62, 57))]; n('str', 'trem', sq + 2.9, (62, 65), 2.1, 48)
# three doors: tiptoe, one step higher each time, a wrong chord when it shuts
for k in range(3):
    a = do + 1.45 * k; shut = a + (.95 if k == 2 else 1.)
    for i in range(3 if k < 2 else 2): n('toy', 'pizz', a + .02 + i * .16, (50 + 2 * k + i, 62 + 2 * k + i), .12, 92)
    n('horns', 'brass', shut, (50 - k, 56 - k, 62 - k), .3, 100); n('drum', 'taiko', shut, 48, .6, 108); n('drum', 'timp', shut, 41 - k, .8, 100); n('dot', 'cel', shut + .1, (74 - 2 * k, 73 - 2 * k), .5, 70)
n('horns', 'tbn', do + 4, 45, .5, 80)
# the clerk: hotel-lounge music that thinks a lot of itself; the number cuts it dead
for t, m in ((0, (62, 65, 69, 72)), (.5, (62, 65, 69, 72)), (.83, (60, 64, 67, 70))): n('toy', 'vib', pr + t, m, .4, 88)
for i in range(4): n('toy', 'cbpizz', pr + i * .25, (38, 41, 45, 48)[i], .25, 96)
hit(pr + 1.15, None, 127); n('horns', 'tuba', pr + 1.15, (26, 27), 1., 116); n('horns', 'tbn', pr + 1.15, (38, 39), .8, 110); n('str', 'trem', pr + 1.3, (62, 63, 68), 1.7, 54)
for i, m in enumerate((58, 57, 56, 55)): n('horns', 'tbn', pr + 3.2 + .3 * i + (.05 if i == 3 else 0), m - 6, .28 if i < 3 else .6, 88)  # the sad trombone
# alone: a piano far away, one note at a time, and then the first note of the melody
for t, m in ((.2, 74), (.9, 72), (1.6, 69)): n('toy', 'piano', al + t, m, 1.4, 62)
n('str', 'vln2', al, (57, 62, 65), 2.2, 46); n('str', 'cb', al, 38, 2.2, 60); dot(al + 2.1, SIGN[0], 104, 2.4); dot(al + 2.75, SIGN[1], 108, 2.4)
for i in range(6): n('str', 'vla', al + 2.1 + i * .23, (57, 62, 64, 66, 69, 74)[i], 1.4 - i * .2, 58 + 6 * i)
# the billboard: the camera climbs, the melody is found
n('str', 'vc', bo, (38, 50), 1.5, 86); n('str', 'vln2', bo, (62, 66, 69), 1.5, 80); n('horns', 'choir', bo + .3, (62, 66, 69, 74), 2.2, 84); [n('lute', 'harp', bo + .1 + i * .11, m, 2, 84) for i, m in enumerate((50, 57, 62, 66, 69, 74, 78, 81, 86, 90))]
sign(bo + 1.45, .2, 122); n('horns', 'horn', bo + 1.5, (57, 62, 66), 1., 88); n('str', 'vln', bo + 1.5, (74, 78, 81), 1., 88)
# he moves! held breath, then the comedy walk with the Gnawa bass under it
n('str', 'trem', li, (69, 70), .6, 72); bounce(li + 1, li + 2.5, [D, A], 70, 1); hit(li + 4.4, None, 90); bounce(li + 4.5, li + 6.5, [G, A], 78, 1); guembri(li + 4.5, li + 6.5, 38, -14); iron(li + 4.5, li + 6.5, 62); roll(of, 4, 86)
# the offer: each thing he gives is a bigger band
guembri(of, ak, 38); iron(of, ak, 84); drums(of, of + 1, 84); hit(of + 1.5, D, 104); drums(of + 1.5, ak, 100, 90)
for i, c in enumerate((D, G, Bm, A, A7)): orch(of + i, 1 if i < 4 else 1.5, c, 72 + 5 * i, 0 if i < 2 else 74 + 5 * i, 80 if i > 2 else 0)
hit(of + 3, G, 110); hit(of + 4.25, A, 114); tune(MAJOR[:2], of + 1.5, 104, 0, ('vln', 'mand'), stop=ak)
# "and how much?": his heart. Then nothing
n('str', 'trem', ak, (57, 58), 2.2, 56); n('str', 'cb', ak, 33, 2.2, 70); ticks(ak, ak + 2, 84); [n('str', 'vln', ak + 1.2 + i * .11, 69 + i, .1, 60 + 5 * i) for i in range(10)]
# 400
hit(W, D, 127); n('horns', 'choir', W, (62, 66, 69, 74, 78), 2, 112); roll(W + 2, 4, 100)
for i, c in enumerate((D, A, Bm, G)): t0, d = W + 2 * i, 2 if i < 3 else ke - W - 6; orch(t0, d, c, 92, 96 if i < 1 else 74, 90 if i < 1 else 0); guembri(t0, t0 + d, c[0] if c[0] > 35 else c[0] + 12); drums(t0, t0 + d, 110 if i < 1 else 94, 100)
iron(W, ke, 92); tune(MAJOR[:1], W, 116, 0, ('vln', 'horn', 'brass')); tune(MAJOR[1:4], W + 2, 92, 0, ('oud', 'mand'), 'lute', ke); sign(bk + 4.85, .14, 120)
# the key in the air: time stops, one long climb, and the catch
n('str', 'trem', ke + .5, (69, 73, 76), 1.25, 84); [n('lute', 'harp', ke + .5 + i * .078, 57 + (0, 4, 7, 12, 16, 19, 24, 28, 31, 36, 33, 36, 40, 43, 48, 45)[i] - 2, .8, 82) for i in range(16)]; roll(ke + 1.75, 8, 100); hit(ke + 1.75, D, 124); dot(ke + 1.85, 86); drums(ke + 2, sa, 100, 90)
# home: the same tune, sitting down
n('str', 'vln2', sa, (62, 66, 69), 3, 74); n('str', 'vc', sa, 50, 1.5, 78); n('str', 'vc', sa + 1.5, 43, 1.5, 76); n('horns', 'choir', sa, (66, 69), 2.8, 56); tune([[(0, 69, .5), (.5, 74, .5), (1, 78, 1)], [(0, 76, .5), (.5, 74, .5)]], sa, 92, 0, ('oud', 'harp'), 'lute'); bounce(sa, sa + 3, [D, G], 62, 1)
# and outside, the same story starts again
n('str', 'trem', sa + 3.4, (62, 65), 2.4, 50); [n('toy', 'pizz', sa + 5.8 + i * .125, m, .12, 96) for i, m in enumerate((57, 61, 64, 69, 73, 76, 81))]; roll(by, 4, 100)
# the name
hit(by, D, 122); sign(by + .3, .2, 126); orch(by, 2, D, 96, 102, 96); orch(by + 2, 1.5, A7, 98, 104, 90); guembri(by, FULL); drums(by, FULL, 108, 104); iron(by, FULL, 94); tune(MAJOR[:1], by + .5, 100, 0, ('vln', 'horn'), stop=by + 2); tune([[(0, 81, .25), (.25, 83, .25), (.5, 85, .25), (.75, 88, .25)]], by + 2.5, 116, 0, ('vln', 'horn', 'brass')); roll(FULL, 6, 112)
speech = render('talk')[1]; del stems['talk']; music = band()

# ================= effects =================
def engine(d, r0, r1, g=1): rpm = np.linspace(r0, r1, int(SR * d)); ph = sweep(rpm); return fade(filt(np.tanh(2.5 * (np.sin(ph) + .6 * np.sin(2 * ph + 1) + .4 * np.sin(3 * ph))) + .3 * noise(d), [50, 1300], 'band'), .15, .25)
def horn(d=.12): t = T(d); return fade(np.tanh(2 * (np.sin(2 * np.pi * 440 * t) + np.sin(2 * np.pi * 554 * t))), .008, .02)  # small car
squeak = lambda d=.4: fade(filt(noise(d), [1500, 2500], 'band') * (1 + .5 * np.sin(sweep(np.linspace(1100, 800, int(d * SR))))), .05, .2)
def slam(t, x=0, g=1): put(t, thud(70, .4), 1.2 * g, x, .5); put(t, click(900, .12), 1.1 * g, x, .5)
def stamp(t, x=0): put(t, boom(.7, 44), .8); put(t, click(1700, .05), 1., x)
# airport
j = filt(noise(1.9), [120, 2600], 'band') * np.sin(np.pi * T(1.9) / 1.9) ** 2; put(0, j, 1.5, .8, .3, -.9)
for i in range(7): put(.2 + i * .35, thud(120, .08), .3, .4 - .08 * i, .2); put(.2 + i * .35, fade(filt(noise(.3), [900, 2600], 'band') * slow(.3, 40), .05, .1), .13, .4 - .08 * i)  # steps and the suitcase wheels
put(1.7, engine(1.5, 110, 45), .5, -.9, .1, .4); put(2.75, squeak(), .28, .4, .3); [put(3.0 + o, horn(), .22, .4, .3) for o in (0, .17)]
# gate, square
put(3.2, whoosh(.65), .5, -.7, .15, .7); put(3.5, engine(2., 85, 130), .3); put(4.6, whoosh(1., .7, 150, 6000), .75); put(5.25, whoosh(.6), .4)
put(5.6, engine(1.6, 42, 42), .22, .3); put(7.8, engine(1.3, 45, 150), .5, .3, .15, 1.); put(7.9, squeak(.25), .2, .5); put(8.3, wind(2.7), .5)
# doors: three knocks, a lock, a slam, a stamp
for k, x in enumerate((-.3, -.3, -.3)):
    a = do + 1.45 * k; shut = a + (.95 if k == 2 else 1.)
    [put(a + .02 + o, thud(210, .1), .6, x, .5) for o in (0, .13, .26)]; put(a + .4, click(2200, .05), .6, x, .4); put(a + .45, blip(190 + 30 * k, .22, 300), .06, x, .5); slam(shut - .02, x, (1, 1.1, 1.4)[k]); stamp(shut + .12, .1)
# reception
put(pr - .3, whoosh(.65), .45, .8, .15, -.8); put(pr + .05, bell(2093), .2, -.4, .4); tt = T(.32); put(pr + .85, fade(np.sin(sweep(1500 * (.25 ** (tt / .32)))), .02, .02), .2); slam(pr + 1.15, 0, 1.6); put(pr + 1.15, boom(2.2, 32), 1.5); put(pr + 1.2, fade(filt(noise(.6), [1800, 8000], 'band') * slow(.6, 45), .005, .4), .5, -.2, .4)
put(pr + 1.16, blip(400, .3, 1500), .16, .4); put(pr + 1.72, thud(160, .1), .5, .4); put(al - .35, suck(.35), .3)
# night: wind, a cat, crickets, a paper; the light clicks on
put(al, wind(3.4), .6); ck = T(2.); crick = lambda: fade(np.sin(2 * np.pi * 4300 * ck) * (np.sin(2 * np.pi * 28 * ck) > 0) * (np.sin(2 * np.pi * 2.3 * ck) > .2), .4, .3); put(al + .1, crick(), .03, .6, .3); put(li + .1, crick(), .012, -.6, .3)
mt = T(.55); meow = np.sin(sweep(np.interp(mt, [0, .15, .55], [520, 760, 430]) + 12 * np.sin(40 * mt))); meow += .5 * np.sin(2 * sweep(np.interp(mt, [0, .15, .55], [520, 760, 430]))); put(al + 1.35, fade(meow, .08, .25), .13, .5, .6)
for i, o in enumerate((2.05, 2.2, 2.32)): put(al + o, click(2400, .04), .7, -.4 + .4 * i, .4); put(al + o, thud(70, .2), .5, -.4 + .4 * i, .4)
bz = T(4.2); put(al + 2.3, fade(np.sin(2 * np.pi * 100 * bz) + .4 * np.sin(2 * np.pi * 200 * bz), .1, .8), .05); put(bo - .2, whoosh(1.7, .6, 150, 4000), .5); put(bo + 1.45, boom(2, 36), .8)
# alive: the paper print crackles and lets go of him
for o in (0, .07, .15, .28, .36): put(li + o, click(3400, .03), .9, rng.uniform(-.5, .5)); put(li + o, thud(100, .06), .4)
put(li + .35, blip(300, .22, 900), .2, 0, .4); put(li + 3.05, whoosh(.3), .25, .3); put(li + 4.35, whoosh(.3), .3)
# the slats
for o in (1.5, 3, 4.25):
    for i in range(9): put(of + o - .08 + i * .03, click(1500 + 90 * i, .03), .75, -.6 + .15 * i, .3)
    put(of + o - .1, whoosh(.5), .35, -.5, .15, .5)
put(of + 3.15, bell(2093), .18, 0, .4); put(of + 4.3, engine(.9, 80, 45), .3, -.4); [put(of + 5.25 + o, horn(), .06, 0, .3) for o in (0, .16)]
# the heart; the breath; 400
put(ak - .25, whoosh(.6), .4)
for i in range(6): t = ak + .3 + i * (.42 - .012 * i); put(t, thud(54, .25), .8 + .1 * i); put(t + .13, thud(47, .2), .5 + .06 * i)
put(W - .012, click(2000, .02), .8); put(W, boom(3., 32), 1.5); put(W, whoosh(1.2, .05, 200, 9000), .7)
for i in range(26): put(W + .05 + rng.uniform(0, .5), filt(noise(.03), 2500, 'high') * np.exp(-T(.03) / .006), .4, rng.uniform(-.9, .9), .3)
for i in range(4): put(W + .42 + i * .449, thud(110, .15), .55, .4)
# phone
put(bk, boom(1., 42), .7); put(bk + .9, whoosh(.5), .4); [put(bk + 1.3 + i * .055 + rng.uniform(0, .012), click(rng.uniform(2200, 3600), .022), rng.uniform(.8, 1.2), .2, .05) for i in range(15)]
put(bk + 2.1, blip(620, .12, 930), .16, .2, .3); put(bk + 4.8, click(1600, .03), 1.); put(bk + 4.8, thud(140, .1), .7)
# the key
put(ke + .35, whoosh(.4, .4), .5, -.2, .2, .3); jing = lambda t, g=1: [put(t + rng.uniform(0, .1), bell(f, .5), .07 * g, rng.uniform(-.4, .4), .4) for f in (2637, 3136, 3951, 4699)]
for i in range(5): jing(ke + .5 + i * .25, .5 + .15 * i); put(ke + .5 + i * .25, whoosh(.22, .5, 300, 3000), .12 + .05 * i, (-1) ** i * .4)
slam(ke + 1.75, 0, 1.1); jing(ke + 1.77, 2.2); put(ke + 1.75, boom(1.4, 40), .9)
# home, tea, and the taxi outside, heard through the glass
glass = lambda x: filt(x, 700, 'low'); put(sa - .3, whoosh(.65), .4, .8, .15, -.8); put(sa + .3, fade(filt(noise(1.), [700, 3500], 'band') * slow(1., 25), .1, .3), .16, -.6); put(sa + 1.4, glass(engine(1.3, 95, 45)), .5, -.6, .2, -.3); [put(sa + 2.5 + o, glass(horn()), .25, -.3, .4) for o in (0, .17)]
put(sa + 2.5, whoosh(1., .6, 150, 3000), .3); put(sa + 3.05, engine(1.1, 50, 150), .32, 0, .15, .9); put(sa + 5.75, blip(330, .16, 760), .2, .4, .3)
put(by - .4, suck(.38), .5); put(by, boom(2, 34), 1.); put(by + .3, boom(1, 40), .5); put(by + .95, click(1700, .03), .6); put(by + 2.5, boom(1., 38), .7); put(FULL - .6, suck(.58), .4)
fx += reverb(room, 1.3)

# ================= mix =================
(W, _), = moved(W); li = moved(li)[0][0]; ak = moved(ak)[0][0]
duck = np.ones(N); say_ = np.zeros(N)
for t, k, *_ in stems['drum']:
    if k == 'gran': i = int(t * SR); m = min(N, i + int(.25 * SR)); duck[i:m] = np.minimum(duck[i:m], 1 - .25 * np.exp(-(time[i:m] - t) / .07))
for a, b in SAY: say_[int((a - .05) * SR):int((b + .1) * SR)] = 1
inst = speech.mean(1); inst = inst / rms(inst[say_ > 0]) * .12; people = sum(voice.values()); level = np.convolve(np.abs(people), np.ones(882) / 882, 'same') > .012
real = np.convolve(level, np.ones(int(.12 * SR)), 'same') > 0; say_[real] = 1; talk = say_ > 0
e = np.convolve(say_, np.hanning(6615) / np.hanning(6615).sum(), 'same'); e *= np.interp(time, [W - .03, W - .02, W + .06, W + .14], [1, .15, .15, 1.25]); e = e[:, None]  # "four hundred" lands together with the hit
speech = np.stack([inst + people] * 2, 1); near = np.interp(time, [0, li, li + .1, ak - .1, ak], [.1, .1, .16, .16, .06])[:, None]; speech += near * reverb(speech, .7)
music = np.tanh(music / np.percentile(np.abs(music), 99.8) * 1.1) * duck[:, None]; fx = np.tanh(fx / np.percentile(np.abs(fx), 99.8))
hush = np.ones(N); a0, a1 = int((W - .9) * SR), int(W * SR) - 600; hush[a0:a1] = 0; hush[a0 - 6000:a0] = np.linspace(1, 0, 6000)  # only his voice before 400
def under(x, cut): lo = filt(x, 160, 'low'); return lo * 10 ** (-3 * e / 20) + (x - lo) * 10 ** (-cut * e / 20)
music *= .1 / rms(music); fx *= .075 / rms(fx); bed = (under(music, 11) + under(fx, 8)) * hush[:, None]
dB = lambda x: 20 * np.log10(rms(x)); mid = lambda x: filt(filt(x, 300, 'high'), 4000, 'low'); bm, sm = mid(bed), mid(speech)
for k, a, b, at, _ in VO: s_ = slice(int(at * SR), int((at + b - a) * SR)); print('%5.2f-%5.2f %-4s over the bed: %5.1f dB' % (at, at + b - a, k, dB(sm[s_]) - dB(bm[s_])))
for k, x in (('music', music), ('effects', fx), ('bed', bed), ('voice', speech)): print('  400, the word itself: %-8s %6.1f dB' % (k, dB(mid(x)[int((W + .1) * SR):int((W + .55) * SR)])))
mix = ((bed + speech) * np.clip((END - time) / .06, 0, 1)[:, None])[:int(END * SR)]
wavfile.write(OUT + '.raw.wav', SR, (np.tanh(mix / np.percentile(np.abs(mix), 99.95) * 1.1) * 30000).astype(np.int16))
subprocess.run(f'ffmpeg -v error -y -i {OUT}.raw.wav -af loudnorm=I=-14:TP=-1.2:LRA=11 -ar 44100 {OUT}.wav && rm {OUT}.raw.wav', shell=True, check=True)
