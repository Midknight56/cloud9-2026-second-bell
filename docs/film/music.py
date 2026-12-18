"""Original quiet music bed for the film, made by code (no samples, no licence, no credit line).
Usage: python music.py OUT.wav SECONDS [--mood dark|warm]
A slow chord pad (four chords) with a soft low note. Deterministic."""
import sys, wave
import numpy as np

def make(seconds, mood='dark', rate=48000):
    n = int(seconds * rate)
    t = np.arange(n) / rate
    # chord roots in Hz: dark = A minor, F, C, G ; warm = D, A, B minor, G
    chords = {'dark': [(110.0, [1, 1.2, 1.5]), (87.31, [1, 1.25, 1.5]), (130.81, [1, 1.25, 1.5]), (98.0, [1, 1.25, 1.5])],
              'warm': [(73.42, [1, 1.25, 1.5]), (110.0, [1, 1.25, 1.5]), (123.47, [1, 1.2, 1.5]), (98.0, [1, 1.25, 1.5])]}[mood]
    span = 9.0                                   # seconds per chord
    out = np.zeros((2, n))
    for k in range(int(seconds // span) + 2):
        root, ratios = chords[k % 4]
        start = k * span
        a, b = int(start * rate), min(n, int((start + span + 3.0) * rate))   # 3 s overlap for a soft hand over
        if a >= n:
            break
        tt = t[a:b] - start
        env = np.minimum(1, tt / 3.0) * np.minimum(1, np.maximum(0, (span + 3.0 - tt)) / 3.0)
        voice = np.zeros(b - a)
        for r in ratios:
            for oct_, amp in ((1, 1.0), (2, 0.35), (4, 0.08)):
                f = root * r * oct_
                voice += amp * np.sin(2 * np.pi * f * tt)
        low = 0.9 * np.sin(2 * np.pi * root * 0.5 * tt)
        sig = (voice * 0.18 + low * 0.22) * env
        tremolo = 0.92 + 0.08 * np.sin(2 * np.pi * 0.11 * tt + k)
        out[0, a:b] += sig * tremolo
        out[1, a:b] += np.roll(sig, 37) * (0.92 + 0.08 * np.sin(2 * np.pi * 0.13 * tt + k))
    fade = np.minimum(1, t / 2.0) * np.minimum(1, (seconds - t) / 3.0)
    out *= fade
    out /= max(1e-6, np.abs(out).max())
    return (out * 0.5 * 32767).astype('<i2'), rate

if __name__ == '__main__':
    path, seconds = sys.argv[1], float(sys.argv[2])
    mood = sys.argv[sys.argv.index('--mood') + 1] if '--mood' in sys.argv else 'dark'
    data, rate = make(seconds, mood)
    with wave.open(path, 'wb') as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(rate)
        w.writeframes(data.T.copy().tobytes())
    print('wrote', path)
