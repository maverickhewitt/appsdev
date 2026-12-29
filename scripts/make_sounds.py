#!/usr/bin/env python3
"""Synthesizes the small sound effects of a 2D game (no samples, no licences).

    python3 scripts/make_sounds.py apps/<app>/assets/sounds [--pitch 1.0]

--pitch shifts everything so each app sounds a little different.
"""
import argparse
import math
import random
import struct
import wave
from pathlib import Path

RATE = 22050


def note(freq, dur, end=None, vol=0.5, shape="soft", attack=0.004, decay=5.0):
    out, phase = [], 0.0
    n = int(RATE * dur)
    for i in range(n):
        t = i / n
        f = freq * ((end or freq) / freq) ** t
        phase += 2 * math.pi * f / RATE
        s = math.sin(phase)
        if shape == "soft":
            s = 0.8 * s + 0.2 * math.sin(2 * phase)
        elif shape == "bell":
            s = 0.7 * s + 0.3 * math.sin(3.01 * phase) * (1 - t)
        elif shape == "buzz":
            s = max(-0.6, min(0.6, 1.6 * s))
        env = min(1.0, i / (attack * RATE)) * math.exp(-decay * t) * min(1, (n - i) / 80)
        out.append(vol * s * env)
    return out


def noise(dur, vol=0.4, decay=6.0, smooth=0.5, seed=1):
    rng, out, last = random.Random(seed), [], 0.0
    n = int(RATE * dur)
    for i in range(n):
        last = smooth * last + (1 - smooth) * rng.uniform(-1, 1)
        out.append(vol * last * math.exp(-decay * i / n) * min(1, i / 60, (n - i) / 80))
    return out


def mix(*tracks):
    """tracks: (start seconds, samples)"""
    size = max(int(at * RATE) + len(s) for at, s in tracks)
    out = [0.0] * size
    for at, s in tracks:
        k = int(at * RATE)
        for i, v in enumerate(s):
            out[k + i] += v
    return out


def sounds(p):
    def arp(freqs, step, dur, **kw):
        return mix(*[(i * step, note(f * p, dur, **kw)) for i, f in enumerate(freqs)])

    return {
        "tap": note(620 * p, 0.06, 480 * p, 0.35),
        "place": mix((0, note(300 * p, 0.10, 180 * p, 0.6)), (0, noise(0.03, 0.2))),
        "pop": note(420 * p, 0.11, 1050 * p, 0.5),
        "clear": arp([660, 880, 1100], 0.05, 0.22, vol=0.32, shape="bell"),
        "error": arp([220, 165], 0.09, 0.14, vol=0.35, shape="buzz", decay=3),
        "bonus": arp([988, 1319], 0.07, 0.30, vol=0.35, shape="bell"),
        "win": arp([523, 659, 784, 1047, 1319], 0.10, 0.45, vol=0.30, shape="bell"),
        "lose": arp([392, 330, 262, 196], 0.14, 0.32, vol=0.35),
        "tick": mix((0, note(1500 * p, 0.022, 1100 * p, 0.35)), (0, noise(0.012, 0.25))),
        "whoosh": noise(0.25, 0.7, 3.0, 0.85, 7),
        "slide": mix((0, noise(0.14, 0.6, 3.5, 0.9, 3)), (0, note(150 * p, 0.12, 110 * p, 0.3))),
        "pour": mix(*[
            (k * 0.055, note((380 + 45 * k + (k % 3) * 60) * p, 0.09, (520 + 50 * k) * p, 0.22))
            for k in range(11)
        ]),
    }


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("out", type=Path)
    ap.add_argument("--pitch", type=float, default=1.0)
    args = ap.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    for name, data in sounds(args.pitch).items():
        with wave.open(str(args.out / f"{name}.wav"), "wb") as w:
            w.setnchannels(1)
            w.setsampwidth(2)
            w.setframerate(RATE)
            w.writeframes(b"".join(
                struct.pack("<h", int(32000 * max(-1, min(1, v)))) for v in data))


if __name__ == "__main__":
    main()
