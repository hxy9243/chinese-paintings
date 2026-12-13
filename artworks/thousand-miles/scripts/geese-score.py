"""Wild Geese at Dawn. Original 30-second guzheng miniature, rendered with NumPy."""
import sys
import wave
import numpy as np

RATE = 48000
LENGTH = 30 * RATE
rng = np.random.default_rng(19448)
mix = np.zeros((2, LENGTH))
pi = np.pi
strings = [m + 12 * octave for octave in range(4) for m in (38, 40, 42, 45, 47)] + [86]


def rise(x):
    k = np.clip(x, 0, 1)
    return k * k * (3 - 2 * k)


def pluck(start, key, power, press=0., vibrato=0., sustain=3.5, point=None):
    # A pluck near the movable bridge excites more upper modes. Higher
    # partials lose energy faster, with a little beating at the soundboard.
    i = round(RATE * start)
    count = min(LENGTH - i, round(RATE * sustain))
    t = np.arange(count) / RATE
    f = 440 * 2 ** ((key - 69 + rng.normal(0, .008)) / 12)
    if point is None:
        point = rng.uniform(.125, .20)
    # The left hand presses the string on the far side of the bridge.
    curve = rise((t - .105) / .245)
    bend = abs(press) * (curve if press >= 0 else 1 - curve)
    cents = 5 * power * np.exp(-t * 19) + vibrato * rise((t - .28) / .38) * (
        .74 * np.sin(2*pi*t*4.74) + .26 * np.sin(2*pi*t*5.37))
    cycles = np.cumsum(2 ** ((100 * bend + cents) / 1200)) * (f / RATE)
    out = np.zeros_like(t)
    for j in range(1, min(32, int(12500 / f))):
        hz = f * j
        air = np.exp(-hz / (4200 + 3800 * power))
        bridge = .84 + .18 * np.cos(hz / 92) + .26 * np.exp(-((hz - 870) / 560)**2)
        a = (np.sin(pi * point * j) / np.sin(pi * point)) * air * bridge / j**1.37
        rate = 1.04 + .76 * (f / 440)**.65 + .125 * (j - 1)**1.43
        n = min(count, int(7 * RATE / rate))
        phase = 2 * pi * cycles[:n] * j * np.sqrt(1 + .000046 * (j*j-1))
        tone = np.sin(phase + rng.uniform(-.21, .21))
        if j <= 5:
            tone = .87 * tone + .13 * np.sin(phase + t[:n] * j * 4.61)
        out[:n] += a * tone * np.exp(-rate * t[:n])
    # A pick grazing the winding, then a short hollow wooden knock.
    noise = rng.normal(0, 1, min(count, 3200))
    grain = np.convolve(noise, np.hanning(10) / 4.5, 'same')
    out[:len(grain)] += .11 * grain * np.exp(-t[:len(grain)] * 157)
    out += .105 * np.sin(2*pi*189*t) * np.exp(-t*64)
    out *= power * (.93 + .08 * rng.random()) * (1 - np.exp(-t * 830)) * rise((sustain - t)/.095)
    angle = pi/4 + .22 * (key - 61)/25 + rng.uniform(-.05, .05)
    mix[0, i:i+count] += out * np.cos(angle)
    mix[1, i:i+count] += out * np.sin(angle)


def sweep(t, keys, length, strength):
    for j, key in enumerate(keys):
        k = j / (len(keys) - 1)
        pluck(t + length * k**.85, key, strength * (.57 + .43*k), sustain=2.5)


# D pentatonic. Two answering phrases, an upward sweep as the flock
# enters, and a suspended high note returning to the opening motif.
for t, notes in [
    (.09, [38,45,54]), (3.06,[47,54,59]), (6.04,[42,50,57]),
    (9.10,[40,47,54]), (12.03,[38,45,54]), (15.11,[47,54,62]),
    (17.52,[45,52,57]), (20.04,[47,54,59]), (23.04,[40,47,54]),
    (25.08,[45,52,57]), (27.04,[38,45,54,62])
]:
    sweep(t,notes,.29,.32 if t < 26 else .29)

melody = [
    (.48,69,.62,0,12), (1.51,71,.50), (1.99,74,.70,0,19),
    (3.52,71,.48), (4.04,69,.63,0,14), (5.05,66,.47,1,8), (5.79,64,.29),
    (6.11,66,.62,0,12), (7.10,69,.52), (7.60,71,.61,0,16),
    (8.59,69,.45), (9.14,66,.58,-1,10), (10.23,64,.51,0,9), (11.03,62,.44),
    (12.28,64,.43), (12.79,66,.51), (13.26,69,.61,0,9),
    (14.41,76,.57,0,16), (15.46,74,.57), (16.10,71,.56,0,18),
    (17.11,69,.46), (17.67,74,.61,0,14), (18.65,76,.48), (19.16,78,.54,0,12),
    (20.19,78,.54), (20.71,76,.45), (21.28,74,.57,0,14),
    (22.44,71,.42), (23.18,69,.54,0,13), (24.24,66,.45,1,8),
    (25.19,64,.48), (26.11,57,.31), (26.66,59,.28), (27.39,62,.54,0,12)
]
for note in melody:
    pluck(*note)
sweep(13.76, [57,59,62,64,66,69,71,74], .54, .27)
sweep(22.03, [81,78,76,74], .31, .21)
# Quiet alternating fingernail touches on the long treble note.
for j in range(1, 8):
    pluck(19.18 + .108*j, 78, .14 + .044*np.sin(pi*j/8), 0, sustain=.74, point=.18)


def convolve(x, h):
    size = 1 << (len(x) + len(h) - 1).bit_length()
    return np.fft.irfft(np.fft.rfft(x, size) * np.fft.rfft(h, size), size)[:len(x)]


def resonator():
    # Sympathetic modes of the unplucked strings and a diffuse stereo room.
    t = np.arange(round(RATE*2.6)) / RATE
    h = np.zeros_like(t)
    for key in strings:
        freq = 440 * 2 ** ((key - 69 + rng.normal(0,.025)) / 12)
        h += np.sin(2*pi*t*freq) * np.exp(-t*(2.2+freq/680)) * .000024
    for f, g in [(113,.003),(193,.002),(268,.0025),(418,.0016),(644,.0015)]:
        h += g * np.sin(2*pi*t*f) * np.exp(-t*42)
    room = rng.normal(size=t.size) * rise((t-.023)/.056) * np.exp(-t*2.8)
    room = np.convolve(room, np.hanning(7)/3, 'same')
    h += room * (.17 / np.linalg.norm(room))
    for ms in [23,38,61,84,116,146]:
        h[int((ms+rng.uniform(-3,3))*RATE/1000)] += rng.uniform(.024,.073)
    return h


mono = mix.mean(axis=0)
for channel in mix:
    channel += convolve(mono, resonator())
mix *= rise((LENGTH - np.arange(LENGTH)) / (1.24*RATE))
mix = np.tanh(mix*.52)
mix *= .55 / np.max(np.abs(mix))
with wave.open(sys.argv[1], 'wb') as output:
    output.setparams((2, 2, RATE, LENGTH, 'NONE', 'not compressed'))
    output.writeframes(np.round(mix.T * 32767).astype('<i2').tobytes())
