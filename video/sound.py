"""Sound of offer.html -> offer.wav: voiceover (voice.mp3), score played on recorded instruments, and sound effects.
The idea: the saffron dot is looking for its melody. Every closed door gives it a wrong note; at Atlassi it finds the
three notes (At-la-ssi), and they come back with the booking and with the logo.
Instruments and effects are in soundkit.py. AD=1 makes offer-ad.wav, the sound of the 30 s cut (offer-ad.html)."""
from soundkit import *
p, w, b, end = S['price'], S['win'], S['bye'], S['bye'] + .5

# --- the voiceover, one sentence at a time: (start in voice.mp3, end, place in the film)
VO = [(0, .92, .1), (1.2, 2.02, 1.2), (2.27, 3.05, 2.2), (3.36, 5.14, 3.55), (5.33, 6.32, 5.45), (6.52, 9.11, 6.95), (9.35, 11.92, 9.55),
      (12.1, 13.42, 12.15), (13.67, 14.63, 13.6), (14.86, 16.21, 14.65), (16.39, 17.25, 16.1), (17.46, 18.77, 17.1), (18.99, 21.04, 18.55),
      (21.26, 22.98, 20.75), (23.2, 26.84, 23), (27.11, 27.69, 27.05), (27.96, 28.57, 27.8), (28.78, 30.84, 28.92), (31.06, 32.54, 31.05),
      (32.76, 35.03, 32.68), (35.29, 35.79, 35.25), (36.17, 39.39, 36.05), (39.6, 39.95, 39.6), (40.23, 42.28, 40.4), (42.5, 45.56, 42.9),
      (45.74, 48.38, 46.1), (48.56, 49.18, 48.9), (49.42, 50.01, 49.65), (50.23, 51.6, 51), (51.82, 52.7, 52.5)]
raw = subprocess.run('ffmpeg -v error -i voice.mp3 -af highpass=f=75,acompressor=threshold=-20dB:ratio=2.5:attack=8:release=120:makeup=3,equalizer=f=3500:t=q:w=1:g=2 -ac 1 -ar 44100 -f f32le -', shell=True, check=True, capture_output=True).stdout
raw = np.frombuffer(raw, np.float32).astype(float); voice = np.zeros(N)
if CUT:  # the lines that are kept, never one over the other
    kept, free = [], 0.
    for a, b, at in VO:
        for u, left in moved(at, .06):
            if left < (b - a) / 2: continue  # belongs to the next scene, which is not here
            u = max(u, free); kept.append((a, b, u)); free = u + b - a + .03
    VO = kept
for a, b, at in VO:
    a, b = max(0, a - .05), b + .09; x = raw[int(a * SR):int(b * SR)].copy(); f = int(.02 * SR)
    x[:f] *= np.linspace(0, 1, f); x[-f:] *= np.linspace(1, 0, f); i = int(max(0, at - .05) * SR); voice[i:i + len(x)] += x


# ================= score =================
# hook: the riff alone, a drum under each question; the dot asks with two notes and does not finish
hit(0, None, 105); guembri(0, 3.2); iron(0, 3.2, 74); dot(0, 69); dot(.5, 74)
for t, m in ((1.13, 74), (2.13, 77)): n('drum', 'gran', t, 48, 1, 90); n('drum', 'taiko', t, 48, .6, 92); dot(t, m)
# looking for a place: tiptoe strings, and a wrong note at every door
for i in range(12):
    m = (50, 57, 53, 57, 51, 57, 54, 57, 55, 58, 56, 61)[i]; n('str', 'pizz', 3.5 + i / 4, [m, m + 12], .2, 80 + 2 * i)
iron(4, 6.5, 58)
for t, m in ((4, (74, 73)), (4.75, (72, 71)), (5.5, (70, 69))): dot(t, m[0]); dot(t + .06, m[1], 70)
n('str', 'trem', 5.5, (62, 65, 69), 1.4, 62); n('str', 'trem', 6.2, (64, 69, 73), .75, 84); roll(7, 6, 92)
# found
hit(7, Dm); sign(7.02); guembri(7, 12); iron(7, 12, 80); drums(7, 12, 92, 78)
for i, c in enumerate((Dm, Bb, F)): orch(7 + 2 * i, 2 if i < 2 else 1, c, 74)
tune(MINOR, 7.0 + 2, 84, 0, ('vln',), stop=12); roll(12, 4, 80)
# the desk, the door, the two choices
guembri(12, 18.4); iron(12, 18.4, 84); drums(12, 18.4, 96, 84)
for i, c in enumerate((Dm, F, C, Gm)): orch(12 + 2 * i, min(2, 18.4 - 12 - 2 * i), c, 80, 62 if i > 1 else 0)
tune(MINOR[:2], 12, 100, 0, ('oud', 'mand'), 'lute', 14.5); tune(MINOR, 14.5, 92, 0, ('vln', 'horn'), stop=18.4)
# the bedroom and the living room: the same music, heard through the wall (see MUFFLE), until the TV goes on
guembri(18.5, 23, 34); drums(18.5, 23, 84, 60)
for i, c in enumerate((Bb, C)): orch(18.5 + 2 * i, 2, c, 72)
n('lute', 'harp', 18.6, 62, 1.5, 70); [n('lute', 'harp', 18.6 + .25 * i, m, 1.5, 72) for i, m in enumerate((62, 65, 70, 74, 77, 74, 70))]
roll(23, 4, 100)
# equipment: a stab for every card, the riff in between
guembri(23, 27); iron(23, 27, 88); drums(23, 27, 90, 86)
for o, c in ((.02, Dm), (.76, F), (1.78, Gm), (2.98, A7)): hit(23 + o, c, 104)
for i, c in enumerate((Dm, A7)): orch(23 + 2 * i, 2, c, 66)
guembri(27, 29, 34); iron(27, 29, 78); drums(27, 29, 88, 80); orch(27, 2, Bb, 76, 60); tune(MINOR[1:2], 27, 92, 0, ('oud', 'mand'), 'lute')
# the view: the drums leave, the sky opens
for i, m in enumerate((53, 60, 65, 69, 72, 77, 81, 84)): n('lute', 'harp', 29 + i / 8, m, 2, 86)
n('str', 'vln2', 28.95, (69, 72, 77), 2.1, 80); n('str', 'vc', 28.95, (41, 53), 2.1, 72); n('horns', 'choir', 28.95, (65, 69, 72), 2.1, 74); dot(30, 81); dot(30.5, 84); roll(31, 4, 92)
# parking and wifi: the run to the question
hit(31, Gm); guembri(31, 33, 43); guembri(33, 34.9, 45); iron(31, 34.9, 94); drums(31, 34.9, 104, 96); orch(31, 2, Gm, 88, 78); orch(33, 1.9, A7, 96, 90, 60)
tune([[(0, 79, .5), (.5, 82, .5), (1, 86, 1)], [(0, 85, .5), (.5, 88, .5), (1, 91, .9)]], 31, 100, 0, ('vln', 'horn'))
[n('str', 'vln', 34 + i / 8, 81 + (0, 2, 4, 5, 7, 8, 10)[i], .11, 90 + 4 * i) for i in range(7)]; roll(34.9, 8, 112)
# the price: the band stops dead. One low note and rivals falling, each lower than the one before
hit(p + .02, None, 118); n('str', 'cb', p, 38, 4.4, 62); n('str', 'cb', p, 33, 4.4, 50); n('str', 'trem', 36.05, (57, 58), 3.4, 46)
for t, r in ((36.74, 45), (37.49, 43), (38.29, 41)): n('horns', 'tbn', t, (r, r + 1), .5, 98); n('horns', 'tuba', t, r - 12, .6, 104); n('drum', 'gran', t, 43, 1.5, 116); n('drum', 'timp', t, r, .8, 100)
dot(39.62, 69, 96)  # "and us?" - the first note of the melody; then nothing at all until 400
# 400
hit(w, D, 127); n('horns', 'choir', w, (62, 66, 69, 74, 78), 2, 112)
for i, c in enumerate((D, A, Bm, G, A)):
    t0, d = w + 2 * i, 2 if i < 4 else 1.5; orch(t0, d, c, 100, 104, 96); guembri(t0, t0 + d, c[0] if c[0] > 35 else c[0] + 12); drums(t0, t0 + d, 114, 108)
    for k in range(int(d * 8)): n('str', 'vln2', t0 + k / 8, c[1][k % 3] + 24, .12, 70)
    if i: kit(t0, 49, 88)
iron(w, b - .25, 100); tune(MAJOR, w, 116, 0, ('vln', 'horn', 'brass')); tune(MAJOR, w, 92, 12, ('vln2',)); tune(MAJOR, w, 100, 0, ('mand',), 'lute')
for t in (43, 45, 49): roll(t, 4, 96)
roll(b, 8, 116); hit(49.85, D, 112)
# the logo says its name, then one last round, and the final hit throws you back to the first one
sign(51.02, .2, 124); n('str', 'vln2', b, (62, 66, 69), 2, 76); n('horns', 'choir', b, (62, 66, 69), 2, 78); n('str', 'cb', b, 38, 2, 90); roll(52.5, 4, 104)
hit(52.5, D, 122); orch(52.5, 2, D, 104, 108, 98); guembri(52.5, 54.4); drums(52.5, 54.4, 116, 110); iron(52.5, 54.4, 100); tune([[(0, 81, .5), (.5, 83, .5), (1, 85, .5), (1.5, 88, .5)]], 52.5, 118, 0, ('vln', 'horn', 'brass')); roll(54.5, 6, 116)
hit(54.5, D, 127); sign(54.5, .0, 118)
music = band()
# MUFFLE: bedroom = behind a wall, TV = small speaker, then the full room again
def cross(x, y, a, z, f=.12): m = np.clip(np.minimum((time - a) / f, (z - time) / f + 1), 0, 1)[:, None]; return x * (1 - m) + y * m
wall = filt(filt(music, 420, 'low'), 700, 'low') * 1.5; tv = np.tanh(filt(filt(music, 500, 'high'), 3200, 'low') * .9) * .8
music = cross(music, wall, when(S['bed'] - .1), when(S['salon'] + 1.1))
if not CUT: music = cross(music, tv, S['salon'] + 1.15, S['gear'] - .2, .06)


# ================= effects =================
# the city, the questions wiped away by the dot
put(0, wind(3.9), .5); put(.85, whoosh(.6), .55, .7, .2, -.7); put(1.85, whoosh(.6), .55, -.7, .2, .7); put(3.1, blip(1500, .8, 240), .1, 0, .4)
# three doors: bounce, two knocks, a dead lock. The fourth one opens
for t, x in ((4, -.3), (4.75, 0), (5.5, .3)):
    put(t, thud(120, .2), .5, x); [put(t + .2 + o, thud(210, .12), .55, x, .5) for o in (0, .13)]; put(t + .43, click(1500, .06), .8, x, .4); put(t + .45, thud(80, .3), .5, x, .4)
put(6.25, click(2600, .04), .8, 0, .5); put(6.32, click(1700, .05), .8, 0, .5); put(6.35, blip(260, .5, 420), .06, 0, .6); put(5.6, riser(1.38), .28); put(6.4, suck(.58), .5)
put(7, boom(), 1.)
# cuts that move get air, in the direction they move
for k, x in (('hotel', 0), ('desk', 0), ('enter', .8), ('types', 0), ('bed', .8), ('salon', .8), ('wet', 0), ('park', 0), ('site', 0)): put(S[k] - .32, whoosh(.65), .42, x, .15, -x)
put(12.5, bell(2093), .22, -.3, .4); put(12.72, bell(2093), .16, -.3, .4)  # the desk bell
for i, t in enumerate((13.62, 14.04, 14.4)): put(t, thud(95, .14), .45, -.2 + .15 * i, .7); put(t, click(1900, .03), .5, -.2 + .15 * i, .8)  # steps on marble
put(14.2, bell(1318, 1.2), .1, .4, .6)  # the lift
for t, x in ((15.25, .4), (16.4, -.4)): put(t - .25, whoosh(.45), .3, x); put(t + .1, thud(75, .3), .7, x); put(t + .12, click(900, .1), .5, x)
put(18.45, thud(60, .4), .7, .4, .4); put(18.7, fade(filt(noise(.9), [900, 5000], 'band') * slow(.9, 6), .3, .4), .1)  # the door closes, sheets
put(21.0, blip(500, .6, 1400), .07, .5, .3, .2); put(21.63, click(3200, .04), 1., .2); put(21.65, fade(filt(noise(.35), 3000, 'high'), .005, .3), .2); put(21.65, blip(90, .3, 60), .4)  # the TV
put(22.55, suck(.45), .5)
for o, x in ((.02, .4), (.76, -.4), (1.78, .4), (2.98, -.4)): put(23 + o - .12, whoosh(.35, .4), .35, x, .1, 0); put(23 + o + .12, thud(110, .16), .6); put(23 + o + .12, click(1300, .07), .7)
put(23.95, fade(filt(noise(.9), [1500, 7000], 'band'), .15, .5), .11); put(23.9, blip(1760, .08), .12)  # cold air
put(25.05, thud(65, .3), .7); put(25.15, fade(np.sin(sweep(np.full(int(.7 * SR), 100.))), .1, .3), .12)  # fridge door and hum
put(26.1, fade(filt(noise(.8), [250, 1100], 'band') * slow(.8, 22), .1, .3), .5)  # water warming up
put(27.15, fade(filt(noise(.75), 4200, 'high') * slow(.75, 40), .05, .3), .2, -.2); put(27.3, bell(3100, .5), .06, -.4)  # the pan
for t, f, x in ((27.78, 700, .3), (27.98, 950, -.2), (28.2, 780, .4), (28.42, 1100, 0), (28.6, 860, .2)): put(t, drip(f), .3, x, 1.4)
put(28.7, wind(2.5), .45); ck = T(2.2); put(28.9, fade(np.sin(2 * np.pi * 4300 * ck) * (np.sin(2 * np.pi * 28 * ck) > 0) * (np.sin(2 * np.pi * 2.3 * ck) > .2), .4, .3), .028, .6, .3)  # night
d = 1.05; tt = T(d); rpm = np.interp(tt, [0, .5, .9, d], [105, 80, 42, 36]); ph = sweep(rpm); put(30.95, fade(filt(np.tanh(2.5 * (np.sin(ph) + .6 * np.sin(2 * ph + 1) + .4 * np.sin(3 * ph))) + .3 * noise(d), [50, 1300], 'band'), .05, .1), .5, -.9, .1, 0)
put(31.45, fade(filt(noise(.5), [1500, 2500], 'band') * (1 + .5 * np.sin(sweep(np.linspace(1100, 800, int(.5 * SR))))), .05, .25), .22, -.4, .3, 0)  # tyres
for o in (0, .13): put(32.12 + o, blip(2350, .07), .2, .1, .3)  # locked
for i, m in enumerate((74, 78, 81)): put(32.8 + i * .25, blip(440 * 2 ** ((m - 69) / 12) * 2, .16), .16, 0, .5)
put(33.4, riser(1.5), .38); put(34.3, suck(.62), .7)
# the price: a clock; each rival is stamped, struck out with a pen, and drops
put(p, boom(2.4, 30), 1.1)
for i in range(9): put(p + .5 + i * .5, click((2600, 1900)[i % 2], .03), .55, .2 * (-1) ** i, .5)
for t in (36.74, 37.49, 38.29): put(t, boom(.8, 42), .8); put(t + .34, fade(filt(noise(.18), [2200, 7000], 'band') * slow(.18, 60), .02, .05), .5, .6, .1, -.6); put(t + .72, whoosh(.5, .2, 150, 1500), .3, 0, .1)
for t in (39.6, 40.0): put(t, thud(52, .3), .9); put(t + .14, thud(46, .25), .55)  # the heart
put(w - .012, click(2000, .02), .8); put(w, boom(3., 32), 1.5); put(w, whoosh(1.2, .05, 200, 9000), .7)
# seven nights, and the price runs down
for i in range(7): put(43.57 + i * .09, blip(587.3 * 2 ** ((0, 2, 4, 7, 9, 12, 14)[i] / 12), .09), .22, .6 - .2 * i, .3)
for i in range(11): put(44.5 + .55 * (i / 11) ** 1.0, click(3000 - 130 * i, .025), .7, 0, .1)
put(45.05, boom(1.2, 40), 1.); put(45.05, bell(1174.7), .16, 0, .4)
# the phone
for i in range(16): put(47.12 + i * .068 + rng.uniform(0, .015), click(rng.uniform(2200, 3600), .022), rng.uniform(.9, 1.4), -.1, .05)
put(48.3, whoosh(.4, .4), .25); put(49.65, click(1600, .03), 1.); put(49.65, thud(140, .1), .7)
put(b - .75, suck(.72), .55); put(b, whoosh(1., .2), .6); put(b + .5, thud(70, .4), .8, 0, .5); put(51.02, boom(1.6, 36), .8); put(52.5, boom(1.4, 36), .9); put(52.55, click(1800, .03), .5); put(53.9, suck(.58), .5); put(54.5, boom(.5, 38), 1.2)
fx += reverb(room, 1.3)

# ================= mix =================
duck = np.ones(N)  # the band breathes with the big drum
for t, k, *_ in stems['drum']:
    if k == 'gran': i = int(t * SR); m = min(N, i + int(.25 * SR)); duck[i:m] = np.minimum(duck[i:m], 1 - .25 * np.exp(-(time[i:m] - t) / .07))
level = np.convolve(np.abs(voice), np.ones(882) / 882, 'same') > .012; env = np.zeros(N); e = 0.; up, down = 1 - np.exp(-64 / (.04 * SR)), 1 - np.exp(-64 / (.25 * SR))
for i in range(0, N, 64):
    x = level[min(N - 1, i + 1300)]; e += (x - e) * (up if x else down); env[i:i + 64] = e
talk = env > .8; v = voice / rms(voice[env > .5]) * .16
def under(x, cut):  # makes room for the voice: a lot in the speech band, little in the bass
    lo = filt(x, 160, 'low'); return lo * 10 ** (-4 * env / 20)[:, None] + (x - lo) * 10 ** (-cut * env / 20)[:, None]  # cut can change over time
music = np.tanh(music / np.percentile(np.abs(music), 99.8) * 1.1) * duck[:, None]
music *= np.interp(time, [when(q) for q in (0, 7, p - .02, p, w - .02, w)] + [END], [1.35, 1.1, 1.05, 1.1, 1.1, 1.25, 1.2])[:, None]
fx = np.tanh(fx / np.percentile(np.abs(fx), 99.8) * 1.0)
hush = np.ones(N); a0, a1 = int(when(40.36) * SR), int(when(w) * SR) - 600; hush[a0:a1] = 0; hush[a0 - 4000:a0] = np.linspace(1, 0, 4000)  # only her voice before 400
m_, f_ = under(music * hush[:, None], np.interp(time, [when(q) for q in (0, 26.9, 27.1, 32.4, 32.6, 34.9, 35, w - .1, w)] + [END], [7, 7, 11, 11, 13, 13, 8, 8, 16, 16])), under(fx * hush[:, None], np.interp(time, [when(q) for q in (w - .1, w, 42.9, 43)], [5, 9, 9, 5]))
m_ *= .16 * 10 ** (-8 / 20) / rms(m_[talk]); f_ *= .16 * 10 ** (-10 / 20) / rms(f_[talk])
bed = m_ + f_; mid = lambda x: filt(filt(x, 300, 'high'), 4000, 'low'); bm, vm = mid(bed), mid(v); marks = sorted({when(q) for q in [*S.values(), 39.55, 40.4, 52.5]} | {END})
for a, z in zip(marks, marks[1:]):
    s_ = slice(int(a * SR), int(z * SR)); k = talk[s_]; k = k if k.any() else ~k; dB = lambda x: 20 * np.log10(rms(x)); print('%5.1f-%4.1f  music %6.1f  effects %6.1f   voice over both, speech band: %5.1f dB' % (a, z, dB(m_[s_]), dB(f_[s_]), dB(vm[s_][k]) - dB(bm[s_][k])))
mix = ((bed + v[:, None]) * np.clip((END - time) / .06, 0, 1)[:, None])[:int(END * SR)]
OUT = 'offer-ad' if CUT else 'offer'
wavfile.write(OUT + '.raw.wav', SR, (np.tanh(mix / np.percentile(np.abs(mix), 99.95) * 1.1) * 30000).astype(np.int16))
subprocess.run(f'ffmpeg -v error -y -i {OUT}.raw.wav -af loudnorm=I=-14:TP=-1.2:LRA=11 -ar 44100 {OUT}.wav && rm {OUT}.raw.wav', shell=True, check=True)
