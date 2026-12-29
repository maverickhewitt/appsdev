#!/usr/bin/env python3
"""Composes the looping background music of the 2D games (no samples, no
licences). Needs numpy and ffmpeg.

    python3 scripts/make_music.py bubble_bop     # apps/bubble_bop/assets/music/theme.ogg
"""
import subprocess
import sys
import tempfile
import wave
from pathlib import Path

import numpy as np

RATE = 32000
ROOT = Path(__file__).resolve().parent.parent


def hz(midi):
    return 440 * 2 ** ((midi - 69) / 12)


class Track:
    """A stereo loop. Notes that ring past the end wrap to the start, so the
    loop has no seam."""

    def __init__(self, bpm, beats):
        self.beat = 60 / bpm
        self.n = round(beats * self.beat * RATE)
        self.buf = np.zeros((self.n, 2))

    def add(self, beat, sound, vol, pan=0.0):
        at = round(beat * self.beat * RATE) + np.arange(len(sound))
        for side, gain in ((0, 1 - max(0, pan)), (1, 1 + min(0, pan))):
            np.add.at(self.buf[:, side], at % self.n, sound * vol * gain)

    def echo(self, beats, amount):
        """Repeats that bounce from side to side, wrapping like the notes."""
        dry = self.buf.copy()
        for k in range(1, 4):
            wet = np.roll(dry, round(k * beats * self.beat * RATE), axis=0)
            self.buf += amount ** k * (wet[:, ::-1] if k % 2 else wet)


def _t(dur):
    return np.arange(int(dur * RATE)) / RATE


def _fade(x, attack, release):
    a, r = int(attack * RATE), int(release * RATE)
    x[:a] *= np.linspace(0, 1, a)
    x[-r:] *= np.linspace(1, 0, r)
    return x


def mallet(midi, dur=0.9, bright=0.35):
    """Marimba / kalimba: a sine with a short, higher knock."""
    t, f = _t(dur), hz(midi)
    x = np.sin(2 * np.pi * f * t) * np.exp(-5 * t / dur)
    x += bright * np.sin(2 * np.pi * 4 * f * t) * np.exp(-28 * t)
    return _fade(x, 0.003, 0.02)


def pluck(midi, dur=0.4):
    t, f = _t(dur), hz(midi)
    x = sum(np.sin(2 * np.pi * f * k * t) * np.exp(-(5 + 4 * k) * t / dur) / k
            for k in (1, 2, 3, 5))
    return _fade(x, 0.003, 0.02)


def synth(midi, dur, harmonics=7, decay=2.5):
    """Soft saw: few harmonics, so it never gets harsh on phone speakers."""
    t, x = _t(dur), 0
    for detune in (0.997, 1.003):
        f = hz(midi) * detune
        x = x + sum(np.sin(2 * np.pi * f * k * t) * np.exp(-0.7 * k * t / dur) / k
                    for k in range(1, harmonics + 1) if f * k < 9000)
    return _fade(x * 0.5 * np.exp(-decay * t / dur), 0.006, 0.03)


def pad(midi, dur):
    t, f = _t(dur), hz(midi)
    x = sum(np.sin(2 * np.pi * f * d * t + d) for d in (0.998, 1.0, 1.0025)) / 3
    x = x + 0.25 * np.sin(4 * np.pi * f * t)
    return _fade(x, dur * 0.25, dur * 0.35)


def bass(midi, dur):
    t, f = _t(dur), hz(midi)
    # The second harmonic is what a phone speaker can really play.
    x = np.sin(2 * np.pi * f * t) + 0.5 * np.sin(4 * np.pi * f * t)
    return _fade(x * np.exp(-2 * t / dur), 0.006, 0.03)


def kick():
    t = _t(0.22)
    return _fade(np.sin(2 * np.pi * (50 * t + 5 * (1 - np.exp(-t * 28)))) * np.exp(-14 * t), 0.002, 0.02)


def shaker(rng, dur=0.06):
    x = np.diff(rng.uniform(-1, 1, int(dur * RATE) + 1))
    return _fade(x * np.exp(-60 * _t(dur)[: len(x)]), 0.004, 0.01)


def clap(rng):
    x = rng.uniform(-1, 1, int(0.13 * RATE))
    x = np.convolve(x, np.ones(4) / 4, "same") * np.exp(-26 * _t(0.13)[: len(x)])
    return _fade(x, 0.002, 0.02)


def melody(tr, notes, voice, vol, start=0.0, pan=0.0):
    """notes: (midi or None, beats) one after another"""
    at = start
    for midi, beats in notes:
        if midi is not None:
            tr.add(at, voice(midi), vol, pan)
        at += beats
    return at


def bubble_bop(rng):
    """Bouncy and bright, C major, 116 bpm."""
    tr = Track(116, 64)
    chords = [(48, (64, 67, 72)), (45, (64, 69, 72)), (41, (65, 69, 72)), (43, (62, 67, 71))]
    last = [(48, (64, 67, 72)), (45, (64, 69, 72)), (50, (65, 69, 74)), (43, (65, 67, 71))]
    for bar in range(16):
        root, triad = (last if bar % 8 >= 4 else chords)[bar % 4]
        b = bar * 4
        for beat, step in ((0, 0), (1.5, 0), (2, 7), (3.5, 0)):
            tr.add(b + beat, bass(root + step, 0.28), 0.42)
        for off in (0.5, 1.5, 2.5, 3.5):
            for i, m in enumerate(triad):
                tr.add(b + off, pluck(m, 0.22), 0.10, (i - 1) * 0.4)
        tr.add(b, kick(), 0.5)
        tr.add(b + 2, kick(), 0.5)
        for h in range(8):
            tr.add(b + h / 2, shaker(rng), 0.10 if h % 2 else 0.05, 0.3)
        if bar >= 4:
            tr.add(b + 1, clap(rng), 0.16)
            tr.add(b + 3, clap(rng), 0.16)
    a = [(79, .5), (76, .5), (72, .5), (76, .5), (79, 1), (84, 1),
         (81, .5), (76, .5), (72, .5), (76, .5), (81, 1.5), (None, .5),
         (77, .5), (81, .5), (84, .5), (81, .5), (77, 1), (76, 1),
         (74, .5), (79, .5), (83, .5), (79, .5), (74, 1), (None, 1)]
    b = [(76, 1), (79, .5), (84, 1), (83, .5), (79, 1),
         (81, 1), (84, .5), (81, 1), (79, .5), (76, 1),
         (77, .5), (74, .5), (77, .5), (81, .5), (86, 1), (84, 1),
         (83, .5), (79, .5), (77, .5), (74, .5), (79, 1), (None, 1)]
    v = lambda m: mallet(m, 0.6, 0.45)
    melody(tr, a + b + a + b, v, 0.30, 0, -0.1)
    tr.echo(0.75, 0.22)
    return tr


def brick_zap(rng):
    """Neon arcade, A minor, 122 bpm."""
    tr = Track(122, 64)
    prog = [(45, (57, 60, 64, 69)), (41, (57, 60, 65, 69)), (48, (55, 60, 64, 67)), (43, (55, 59, 62, 67))]
    for bar in range(16):
        root, notes = prog[bar % 4]
        b = bar * 4
        for beat in range(4):
            tr.add(b + beat, kick(), 0.5)
            tr.add(b + beat + 0.5, shaker(rng), 0.13, -0.2)
            tr.add(b + beat + 0.5, bass(root, 0.2), 0.36)
            tr.add(b + beat + 0.75, bass(root, 0.13), 0.24)
        if bar >= 4:
            tr.add(b + 1, clap(rng), 0.17)
            tr.add(b + 3, clap(rng), 0.17)
        arp = (0, 1, 2, 3, 2, 1, 2, 3, 0, 1, 2, 3, 2, 3, 2, 1)
        lift = 12 if bar >= 8 else 0
        for i, k in enumerate(arp):
            tr.add(b + i / 4, synth(notes[k] + lift, 0.16, 5), 0.13 - 0.03 * (i % 2), 0.45 if i % 2 else -0.45)
        for m in notes[:3]:
            tr.add(b, pad(m, 4 * tr.beat * 1.3), 0.06)
    lead = [(76, 1.5), (74, .5), (72, 1), (69, 1), (72, 1.5), (74, .5), (72, 1), (69, 1),
            (67, 1.5), (72, .5), (76, 1), (79, 1), (74, 2), (None, 2)]
    lead2 = [(81, 1.5), (79, .5), (76, 1), (72, 1), (77, 1.5), (76, .5), (72, 1), (69, 1),
             (72, 1), (76, 1), (79, 1), (76, 1), (74, 1.5), (71, .5), (67, 2)]
    v = lambda m: synth(m, 0.5, 6, 2)
    melody(tr, lead, v, 0.20, 16)
    melody(tr, lead2, v, 0.20, 32)
    melody(tr, lead, v, 0.20, 48)
    tr.echo(0.75, 0.25)
    return tr


def word_hive(rng):
    """Warm and unhurried, F major, 72 bpm."""
    tr = Track(72, 64)
    prog = [(41, (57, 60, 65)), (38, (57, 60, 65)), (46, (58, 62, 65)), (48, (55, 60, 64)),
            (41, (57, 60, 65)), (45, (55, 60, 64)), (46, (58, 62, 69)), (48, (58, 60, 64))]
    for bar in range(16):
        root, chord = prog[bar % 8]
        b = bar * 4
        tr.add(b, bass(root, 2.2), 0.22)
        for i, m in enumerate(chord):
            tr.add(b, pad(m, 4 * tr.beat * 1.45), 0.13, (i - 1) * 0.5)
        up = [chord[0], chord[1], chord[2], chord[1] + 12]
        for i in range(8):
            tr.add(b + i / 2, mallet(up[(0, 1, 2, 3, 2, 1, 2, 1)[i]], 1.0, 0.15), 0.09, 0.35 if i % 2 else -0.35)
    a = [(81, 1.5), (79, .5), (77, 1), (72, 1), (74, 1.5), (77, .5), (81, 2),
         (82, 1), (81, .5), (77, .5), (74, 2), (79, 1.5), (76, .5), (72, 2)]
    c = [(84, 1.5), (81, .5), (77, 2), (79, 1), (76, 1), (72, 2),
         (74, 1), (77, 1), (81, 1.5), (82, .5), (79, 3), (None, 1)]
    e = [(77, 2), (81, 2), (77, 1), (74, 1), (69, 2), (70, 1), (74, 1), (77, 2), (76, 3), (None, 1)]
    v = lambda m: mallet(m, 1.6, 0.18)
    melody(tr, a + c + e + c, v, 0.24)
    tr.echo(1.5, 0.3)
    return tr


def flask_pour(rng):
    """Light and floating, D major, 88 bpm."""
    tr = Track(88, 64)
    prog = [(38, (62, 66, 69)), (47, (62, 66, 71)), (43, (62, 67, 71)), (45, (61, 64, 69))]
    alt = [(43, (62, 67, 71)), (45, (61, 64, 69)), (42, (61, 66, 69)), (47, (62, 66, 71))]
    for bar in range(16):
        root, chord = (alt if 8 <= bar < 12 else prog)[bar % 4]
        b = bar * 4
        tr.add(b, bass(root, 1.2), 0.24)
        tr.add(b + 2.5, bass(root + 7 if root < 44 else root, 0.6), 0.14)
        for i, m in enumerate(chord):
            tr.add(b, pad(m, 4 * tr.beat * 1.35), 0.08, (i - 1) * 0.5)
        for i, k in enumerate((0, 2, 1, 2, 0, 2, 1, 2)):
            tr.add(b + i / 2, mallet(chord[k] + (12 if i in (3, 7) else 0), 0.6, 0.25), 0.12, 0.3 if i % 2 else -0.3)
        if bar % 2:
            # A rising bubble now and then.
            for i, m in enumerate((86, 90, 93)):
                tr.add(b + 3 + i / 4, mallet(m, 0.3, 0.1), 0.06, 0.6 - 0.5 * i)
        for h in (1, 3):
            tr.add(b + h, shaker(rng), 0.05, 0.2)
    a = [(78, 1), (81, 1), (78, .5), (76, .5), (74, 1), (71, 1), (74, 1), (78, 2),
         (79, 1), (78, .5), (76, .5), (74, 2), (76, 1), (73, 1), (69, 2)]
    c = [(83, 1.5), (81, .5), (79, 2), (81, 1.5), (79, .5), (76, 2),
         (78, 1), (81, 1), (85, 1), (81, 1), (83, 3), (None, 1)]
    e = [(74, 2), (78, 2), (74, 1), (71, 1), (66, 2), (67, 1), (71, 1), (74, 2), (73, 1), (76, 1), (69, 2)]
    v = lambda m: mallet(m, 1.1, 0.25)
    melody(tr, a + e + c + a, v, 0.24)
    tr.echo(0.75, 0.28)
    return tr


SONGS = {f.__name__: f for f in (bubble_bop, brick_zap, word_hive, flask_pour)}


def render(name):
    x = SONGS[name](np.random.default_rng(7)).buf
    # The same loudness for every app; tanh rounds off the few peaks.
    x = np.tanh(x * 0.13 / np.sqrt(np.mean(x ** 2)))
    out = ROOT / "apps" / name / "assets/music/theme.ogg"
    out.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(suffix=".wav") as tmp:
        with wave.open(tmp.name, "wb") as w:
            w.setnchannels(2)
            w.setsampwidth(2)
            w.setframerate(RATE)
            w.writeframes((x * 32000).astype("<i2").tobytes())
        subprocess.run(
            ["ffmpeg", "-loglevel", "error", "-y", "-i", tmp.name, "-map_metadata", "-1",
             "-fflags", "+bitexact", "-flags:a", "+bitexact", "-c:a", "libvorbis", "-q:a", "3", str(out)],
            check=True)
    seam = np.abs(x[0] - x[-1]).max()
    print(f"{name}: {len(x) / RATE:.1f} s, peak {np.abs(x).max():.2f}, "
          f"seam {seam:.3f} (largest step inside {np.abs(np.diff(x, axis=0)).max():.3f}), {out.stat().st_size // 1024} KB")


if __name__ == "__main__":
    for song in sys.argv[1:] or SONGS:
        render(song)
