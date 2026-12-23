"""Sound of court.html -> court.wav: score and effects. The voices are not recorded yet: until then instruments "talk" for the
characters (trombone = judge, bassoon = receptionist, clarinet = traveller, horn = the hero), in time with the subtitles. TALK=0 leaves them out."""
import os; os.environ['FILM'] = 'court'
from soundkit import *
o, d, st, v = S['open'], S['desk'], S['street'], S['verdict']
PAT.update(bsn=(0, 70), clar=(0, 71), mute=(0, 59), slide=(0, 57)); stems['talk'] = []; LEVEL['talk'] = .6; HALL['talk'] = .25
LINES = [(float(a), float(b), k) for a, b, k in re.findall(r'\[([\d.]+),([\d.]+),\'[^\']*\',(\w+)\]', html)]; assert len(LINES) == 15, len(LINES)
if os.environ.get('TALK', '1') == '1':
    for a, b, k in LINES:
        inst, root, scale = {'J': ('slide', 45, (0, 1, 3, 5, 4)), 'K': ('bsn', 50, (0, 3, 6, 5, 8)), 'Z': ('clar', 62, (0, 3, 2, 5, 7)), 'ME': ('horn', 57, (0, 5, 7, 5, 9))}[k]
        t = a; i = 0
        while t < b - .1: g = float(rng.choice([.125, .125, .1875, .25])); n('talk', inst, t, root + scale[int(rng.integers(5))] + (0 if t + g < b - .1 else -3), g * .8, 92); t += g; i += 1
# ================= score =================
# the court: a long low note, a bell of doom, then the gavel
n('str', 'cb', 0, 38, 2, 84); n('str', 'vc', 0, (38, 45), 2, 72); n('horns', 'choir', .1, (62, 65, 69), 1.9, 84); n('drum', 'timp', 0, 38, 1, 95); hit(.5, Dm, 100); roll(2, 6, 92)
n('str', 'trem', 2, (62, 68), .45, 90); hit(o + .5, Dm, 124)
guembri(3, 4.5); iron(3.5, 4.5, 62)                                             # the bored public
for i in range(20): n('str', 'pizz', 4.5 + i / 4, (50, 57, 53, 57, 51, 57, 54, 57, 55, 58)[i % 10] + (12 if i % 2 else 0), .2, 74 + i)  # tiptoe: he is sweating
iron(4.5, 9, 54); n('str', 'trem', 6, (65, 68, 71), 1, 66); hit(7, None, 84); n('str', 'pizz', 9, (50, 56), .3, 90)
for i, m in enumerate((86, 84, 81, 79, 77, 74, 72, 69)): n('lute', 'harp', 9 + i / 16, m, 1.2, 84)  # back in time
n('str', 'vln2', d, (69, 74, 77), 2, 58); n('str', 'cb', d, 38, 2, 66); [n('dot', 'cel', d + i / 2, m, 1.4, 84) for i, m in enumerate((81, 77, 74, 77))]
hit(S['eight'], Dm, 127); [n('horns', 'tbn', S['eight'] + i, (m, m + 1), 1, 108) for i, m in ((.02, 38), (.5, 37))]; n('horns', 'brass', S['eight'], (62, 63, 69), .9, 108)
hit(S['out'] + .1, Gm, 112); [n('horns', 'tbn', S['out'] + .5 + i * .375, m, .36, 100) for i, m in enumerate((53, 52, 51, 50))]  # wah wah wah waaah
n('str', 'vc', st + .3, (50, 57), 3.6, 60); [n('lute', 'oud', st + .5 + t, m, 1, 84) for t, m in ((0, 69), (.5, 74), (1, 77), (1.5, 76), (2, 74), (2.5, 72), (3, 69))]; n('str', 'vln2', st + .5, (65, 69), 3.4, 50)  # alone with the cat
hit(S['rage'], Dm, 118); guembri(18.5, 21); drums(18.5, 21, 98, 80); iron(18.5, 21, 86); orch(18.5, 2.5, Dm, 88, 84); n('str', 'trem', 20.5, (68, 71, 74), .45, 100)
# the hero: silence, the doors, then his theme (the three notes of the brand)
n('str', 'cb', 21.5, 38, 1, 88); n('horns', 'choir', 21.6, (62, 66, 69), 1, 96); roll(22.5, 7, 104)
hit(22.5, D, 122)
for i, c in enumerate((D, A)): orch(22.5 + 2 * i, 2 if i < 1 else 1.5, c, 90, 96, 84)
guembri(22.5, 26); drums(22.5, 26, 106, 96); iron(22.5, 26, 90); tune(MAJOR, 22.5, 112, 0, ('vln', 'horn', 'brass'), stop=26); tune(MAJOR, 22.5, 90, 12, ('vln2',), stop=26)
hit(26, None, 96); n('str', 'cb', 26, 38, 2.5, 80); n('str', 'vln2', 26, (62, 69), 2.5, 60); sign(26.5, .12, 116); guembri(27, 28.5); hit(27.6, None, 84)
guembri(28.5, 30); iron(28.5, 30, 76); drums(28.5, 30, 88, 80); orch(28.5, 1.5, Bm, 76, 66); roll(30, 4, 100); hit(30.1, A, 122); n('str', 'vln', 30.1, (81, 85), .8, 100); roll(31, 5, 108)
# the picture: 400, then 350, the band wide open
hit(31, D, 127)
for i, c in enumerate((D, G, Bm, A)): orch(31 + 2 * i, 2, c, 92, 92, 84); guembri(31 + 2 * i, 33 + 2 * i, c[0] if c[0] > 35 else c[0] + 12)
drums(31, 34.5, 104, 100); iron(31, 39.5, 94); tune(MAJOR, 31, 106, 0, ('vln', 'horn', 'mand')); hit(32.75, D, 116); [dot(32 + i / 16, 62 + i * 2, 80, .3) for i in range(12)]
drums(34.5, 36, 84, 88); roll(36, 4, 104); hit(36, A, 118); drums(36, 39.5, 110, 104); orch(39, .5, A, 96, 96, 84); hit(37.3, D, 127); [dot(36.8 + i / 16, 86 - i * 2, 84, .3) for i in range(8)]; n('horns', 'choir', 37.3, (74, 78, 81), 2, 104)
# everybody falls off the chair
hit(39.86, D, 127); [n('str', 'vln', 39.9 + i / 16, 74 + (i * 5) % 12, .1, 96) for i in range(17)]; drums(40, 41, 104, 100); iron(40, 41, 96); n('horns', 'mute', 41.05, (74,), .3, 100); [n('horns', 'mute', 41.05 + i / 12, 79 - i, .1, 100) for i in range(14)]
n('str', 'trem', 42.5, (62, 63, 68), 1, 84); [n('str', 'pizz', 42.5 + i / 8, 62 + i, .1, 78 + 5 * i) for i in range(8)]; roll(43.5, 6, 104)
hit(43.5, Gm, 124); [n('str', 'vln', 43.5 + i / 12, 74 + (0, 1, 3, 6, 7, 6, 3, 1)[i % 8], .09, 96) for i in range(36)]; guembri(43.5, 46.5, 43); drums(43.5, 46.5, 108, 0); iron(43.5, 46.5, 100); [n('horns', 'tbn', 43.5 + i, (43, 44), .4, 98) for i in (0, 1, 2)]
n('horns', 'choir', v, (57, 62, 66), 2, 90); n('str', 'cb', v, 38, 2, 92); orch(v, 2, D, 76); roll(v + 2.2, 7, 112); hit(v + 2.25, D, 127); sign(v + 2.4, .12, 110)
# the lullaby, then the name
[n('dot', 'cel', 49.5 + i / 2, m, 1.6, 90) for i, m in enumerate((78, 81, 86, 85, 81))]; n('str', 'vln2', 49.5, (62, 66, 69), 2.4, 60); n('lute', 'harp', 49.5, (50, 57, 62), 2, 84); n('str', 'cb', 49.5, 38, 2.4, 56); roll(52, 4, 90)
hit(52, D, 122); sign(52.1, .2, 124); orch(52.5, 2, D, 96, 100, 92); guembri(52.5, 54.4); drums(52.5, 54.4, 108, 104); iron(52, 54.4, 96); roll(54.5, 4, 108); hit(54.5, D, 127); sign(54.5, 0, 118)
music = band()
mem = filt(filt(music, 260, 'high'), 4200, 'low') * .95; m = np.clip(np.minimum((time - d) / .1, (S['rage'] - time) / .06), 0, 1)[:, None]; music = music * (1 - m) + (mem + .35 * reverb(mem, 1.6)) * m  # a memory

# ================= effects =================
crowd = lambda d_, k=1.: fade(sum(filt(noise(d_), [f, f * 1.6], 'band') * slow(d_, 7) ** 2 for f in (260, 420, 700)), .15, .3) * k
def gavel(t, g=1.): put(t, thud(150, .22), 1.1 * g, -.2, .6); put(t, click(900, .09), 1.2 * g, -.2, .8); put(t, boom(1.2, 44), .9 * g)
def wah(t, d_=.5, a=700, b=2400, g=.3): x = np.sign(np.sin(sweep(np.linspace(a, b, int(d_ * SR))))) ; put(t, fade(filt(x, [700, 5000], 'band'), .03, .1), g)
put(0, crowd(2.4), .3); put(.1, riser(.4), .2); put(.3, whoosh(.5), .4); put(1.55, whoosh(.6, .7), .45); gavel(o + .5); gavel(o + .8, .55); put(o + .5, bell(1200, .8), .06)
put(3.3, crowd(1.5), .45); put(3.9, fade(filt(noise(.6), [300, 900], 'band'), .3, .2), .16, .4)                             # a yawn
for t in (5, 5.8, 6.4, 7.3, 8.3): put(t, drip(900), .22, .2, .4)                                                         # sweat
put(6.1, thud(62, .2), .7); put(6.3, thud(55, .2), .5); put(6.7, thud(62, .2), .8); put(6.9, thud(55, .2), .6)           # his heart
put(9, suck(.5), .6); put(9.5, bell(2093), .16, .4, .6); put(9.35, whoosh(.6), .4)
put(11.25, suck(.25), .7); put(11.5, boom(2, 30), 1.3); put(11.52, bell(2600, 1.5), .16, 0, .7); put(11.52, click(3000, .12), .8); put(11.75, thud(80, .3), .8)
put(12.55, whoosh(.4), .5, .5, .2, -.7); put(13.2, whoosh(.9, .5), .4, .4, .2, -.8); put(14.25, thud(48, .6), .9, 0, .6)   # thrown out, the door
put(14.3, wind(4.4), 1.); put(16.2, blip(300, .3, 180), .05)
u = T(.55); mw = np.sin(sweep(np.interp(u, [0, .15, .35, .55], [620, 980, 820, 520]))) * .7; mw += .5 * np.sin(sweep(2 * np.interp(u, [0, .15, .35, .55], [620, 980, 820, 520]))) + .25 * np.sin(sweep(3 * np.interp(u, [0, .15, .35, .55], [620, 980, 820, 520]))); put(17.45, fade(filt(mw, [700, 3800], 'band'), .08, .2), .3, .5, .5)  # the cat
put(18.1, suck(.4), .6); put(18.5, boom(1.4, 38), 1.); put(18.5, whoosh(.4, .2), .6)
for t in (18.9, 19.6, 20.3): put(t, blip(110, .12, 90), .16)
put(21.3, boom(1.4, 32), .8); u = T(1.); put(21.65, fade(filt(np.sign(np.sin(sweep(70 + 25 * np.sin(5 * u)))) * slow(1., 18), [200, 1500], 'band'), .1, .2), .22, 0, .8); put(21.7, riser(.8), .4); put(21.7, wind(4.5), .5)  # the doors
for i in range(8): t = 22.5 + i * .5; (t < 25.1) and (put(t, thud(88, .16), 1.1, .15 * (-1) ** i, .7), put(t, click(1700, .035), .8, .15 * (-1) ** i, .8))  # steps, on the beat
put(24.7, whoosh(.6), .5, .6, .3, -.6); put(25.4, bell(3520, 1.2), .16, 0, .8); put(25.75, whoosh(.5), .45); put(26.5, click(3400, .04), .5); put(26.52, bell(4186, 1.6), .2, .3, .9); put(26.55, blip(2200, .4, 5200), .05, .3, .6)
put(28.25, whoosh(.5), .4, -.6, .2, .6); put(29.75, suck(.35), .7); put(30.08, whoosh(.35, .3), .9, .6, .2, -.6); put(30.1, boom(1.4, 36), 1.1); put(30.7, riser(.35), .4)
put(31, boom(2., 34), 1.1); put(31.02, bell(1568, 1.5), .16); put(31.3, blip(500, .1, 900), .15); put(31.8, blip(600, .1, 1100), .15)
for i in range(16): put(32 + i * .047, click(2600 + 60 * i, .02), .4)
put(32.75, bell(2093, 1.6), .22, 0, .6); put(32.75, boom(1, 42), .8); put(32.8, whoosh(.4), .3); put(34.25, whoosh(.5), .45, .7, .2, -.7)
put(35.6, suck(.4), .6); put(36, whoosh(.5, .3), .6); put(36.05, boom(1.2, 38), .9)
for i in range(14): put(36.8 + i * .037, click(3200 - 60 * i, .02), .4)
put(37.3, boom(2., 34), 1.2); put(37.3, bell(2637, 1.8), .26, 0, .7); put(37.32, fade(filt(noise(.5), 3500, 'high'), .005, .4), .5, 0, .5)
put(39.5, blip(700, .06), .1); put(39.86, boom(1.6, 40), 1.1); put(39.88, crowd(1.4), 1.5, 0, .4); wah(39.88, .45, 300, 950, .16)
for i in range(16): put(39.95 + rng.uniform(0, .9), click(rng.uniform(900, 2600), .03), .3, rng.uniform(-.7, .7))      # popcorn
put(41, boom(.8, 46), .7); put(41.1, blip(900, .7, 180), .14); put(42.03, thud(130, .2), 1., -.3, .6); put(42.16, thud(150, .15), .6, -.3, .6)  # the gavel falls from his hand
for i in range(6): put(42.55 + i * .17, thud(60, .15), .7 + .06 * i)
put(43.2, suck(.3), .7); put(43.5, boom(1.6, 34), 1.2); wah(43.5, .8, 1500, 380, .13)
u = T(2.9); put(43.55, fade(np.sin(sweep(700 + 320 * np.sin(2 * np.pi * 2.1 * u))), .1, .2), .1, -.5, .5, .5)             # the eyes spin
for i in range(9): put(43.8 + i * .3, drip(700 + 90 * (i % 4)), .22, .5 * (-1) ** i, .5)
gavel(v, .5); put(48.2, whoosh(.5, .8), .6); gavel(48.75, 1.3); put(48.8, crowd(.9), .8); put(49.2, suck(.35), .4)
for i in range(3): put(49.7 + i * 1.2, fade(filt(noise(.9), [180, 700], 'band'), .4, .4), .16, 0, .3)                    # they sleep
u = T(2.2); put(49.6, fade(filt(np.sin(sweep(np.full(len(u), 27.))) ** 9 * 3 + .2 * noise(2.2), [60, 420], 'band') * (.6 + .4 * np.sin(2 * np.pi * .8 * u)), .3, .3), .3, .3)  # the cat purrs
put(51.65, suck(.35), .5); put(52, boom(2, 34), 1.); put(52.75, click(1700, .03), .6); put(52.95, blip(700, .1, 1200), .12); put(54.5, boom(1., 38), .7)
fx += reverb(room, 1.3)

# ================= mix =================
hush = np.ones(N)
for a, b in ((11.38, 11.49), (21.05, 21.45), (39.52, 39.84), (30.0, 30.08)): i, j = int(a * SR), int(b * SR); hush[i:j] = 0; hush[i - 2000:i] = np.linspace(1, 0, 2000); hush[j:j + 400] = np.linspace(0, 1, 400)  # a held breath before the big ones
music = np.tanh(music / np.percentile(np.abs(music), 99.8) * 1.1) * hush[:, None]; fx = np.tanh(fx / np.percentile(np.abs(fx), 99.8))
music *= .1 / rms(music); fx *= .075 / rms(fx)
mix = ((music + fx) * np.clip((END - time) / .06, 0, 1)[:, None])[:int(END * SR)]
wavfile.write('court.raw.wav', SR, (np.tanh(mix / np.percentile(np.abs(mix), 99.95) * 1.1) * 30000).astype(np.int16))
subprocess.run('ffmpeg -v error -y -i court.raw.wav -af loudnorm=I=-14:TP=-1.2:LRA=11,volume=-1.1dB -ar 44100 court.wav && rm court.raw.wav', shell=True, check=True)
x = wavfile.read('court.wav')[1] / 32768.; k = sorted(S.items(), key=lambda q: q[1])
for (a, t), (_, u_) in zip(k, k[1:] + [('', END)]): print('%-8s %5.1f  %6.1f dB' % (a, t, 20 * np.log10(rms(x[int(t * SR):int(u_ * SR)]))))
