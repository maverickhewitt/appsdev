#!/usr/bin/env python3
"""Composes the quiet background loop of each Prank Call character plus the
jump-scare sting and hang-up tone (no samples, no licences). Needs numpy, ffmpeg.

    python3 scripts/make_call_audio.py
"""
import subprocess

import numpy as np

from make_music import RATE, ROOT, Track, _fade, _t, bass, kick, mallet, melody, pad, pluck, shaker, synth

OUT = ROOT / "apps/prank_call/assets"


def bell(midi, dur=0.5):
    return mallet(midi, dur, 0.6)


def wind(rng, dur):
    """Filtered noise that swells and fades."""
    x = np.convolve(rng.uniform(-1, 1, int(dur * RATE)), np.ones(60) / 60, "same") * 4
    return _fade(x, dur * 0.4, dur * 0.5)


def santa(rng):
    """Music box and sleigh bells, G major."""
    tr = Track(96, 32)
    for bar, (root, tri) in enumerate([(43, (67, 71, 74)), (48, (67, 72, 76)), (50, (66, 69, 74)), (43, (67, 71, 74))] * 2):
        for i in range(8):
            tr.add(bar * 4 + i / 2, shaker(rng, 0.09), 0.16 if i % 2 == 0 else 0.07, 0.3)
        tr.add(bar * 4, bass(root, 0.8), 0.25)
        for i, m in enumerate(tri):
            tr.add(bar * 4 + 1 + i, pluck(m, 0.4), 0.10)
    tune = [(79, 1), (83, .5), (86, .5), (83, 1), (79, 1), (84, 1), (88, 1), (86, 1), (84, 1),
            (81, 1), (86, 1), (84, .5), (81, .5), (78, 1), (79, 2), (83, 1), (86, 1)]
    melody(tr, tune * 2, lambda m: bell(m, 0.9), 0.22)
    tr.echo(0.5, 0.2)
    return tr


def spooky(rng, bpm, prog, tune, voice, low=0.2):
    tr = Track(bpm, 32)
    for bar in range(8):
        root, tri = prog[bar % len(prog)]
        for i, m in enumerate(tri):
            tr.add(bar * 4, pad(m, 4 * tr.beat * 1.5), 0.14, (i - 1) * 0.6)
        tr.add(bar * 4, bass(root, 2.0), low)
        if bar % 2:
            tr.add(bar * 4, wind(rng, 4 * tr.beat), 0.14, 0.4)
    melody(tr, tune, voice, 0.18)
    tr.echo(1.5, 0.35)
    return tr


def ghost(rng):
    """Cold and slow, D minor."""
    return spooky(rng, 66, [(38, (62, 65, 69)), (46, (62, 65, 70)), (43, (62, 67, 70)), (45, (61, 64, 69))],
                  [(81, 2), (77, 2), (None, 1), (74, 3), (79, 2), (82, 2), (81, 3), (None, 1)] * 2,
                  lambda m: mallet(m, 2.0, 0.1))


def vampire(rng):
    """Slow castle organ waltz feel, C minor."""
    return spooky(rng, 76, [(36, (60, 63, 67)), (44, (60, 63, 68)), (41, (60, 65, 68)), (43, (59, 62, 67))],
                  [(72, 1), (75, 1), (79, 2), (80, 1), (79, 1), (75, 2), (77, 1), (75, 1), (74, 1), (72, 1), (71, 2), (67, 2)] * 2,
                  lambda m: synth(m, 0.9, 5, 1.2))


def zombie(rng):
    """Low shuffle, E minor, with a slow heartbeat."""
    tr = spooky(rng, 70, [(40, (52, 59, 64)), (40, (52, 60, 64)), (45, (52, 57, 64)), (47, (51, 59, 63))],
                [(64, 1.5), (63, .5), (64, 2), (None, 2), (59, 2), (60, 1.5), (59, .5), (57, 2), (None, 1), (54, 3)] * 2,
                lambda m: pluck(m, 0.8))
    for beat in range(0, 32, 2):
        tr.add(beat, kick(), 0.4)
        tr.add(beat + 0.4, kick(), 0.22)
    return tr


def alien(rng):
    """Blinking space arpeggio, F sharp whole-tone."""
    tr = Track(112, 32)
    for bar in range(8):
        base = 66 if bar % 4 < 2 else 64
        for i, k in enumerate((0, 4, 8, 12, 10, 6, 4, 2)):
            tr.add(bar * 4 + i / 2, synth(base + k + 12, 0.14, 3), 0.15, 0.6 if i % 2 else -0.6)
        tr.add(bar * 4, pad(base - 12, 4 * tr.beat * 1.4), 0.2)
        tr.add(bar * 4, bass(base - 24, 0.6), 0.25)
    tr.echo(0.75, 0.4)
    return tr


def police(rng):
    """Sneaky detective walk, A minor."""
    tr = Track(104, 32)
    walk = [45, 48, 50, 51, 52, 51, 50, 48]
    for beat in range(32):
        tr.add(beat, bass(walk[beat % 8], 0.35), 0.42)
        tr.add(beat + (0 if beat % 2 else 0.66), shaker(rng), 0.12, 0.3)
    tune = [(None, 1), (69, .5), (72, .5), (75, 1), (74, 1), (None, 2), (72, .5), (69, .5), (67, 1),
            (None, 1), (69, .5), (72, .5), (76, 1), (75, .5), (74, .5), (72, 1), (69, 3)]
    melody(tr, tune * 2, lambda m: pluck(m, 0.5), 0.2)
    tr.echo(0.66, 0.2)
    return tr


def clown(rng):
    """Slightly wrong merry-go-round, in three."""
    tr = Track(138, 48)
    for bar, (root, tri) in enumerate([(48, (64, 67, 72)), (43, (62, 65, 71)), (48, (64, 67, 72)), (44, (63, 68, 72))] * 4):
        tr.add(bar * 3, bass(root, 0.3), 0.35)
        for off in (1, 2):
            for m in tri:
                tr.add(bar * 3 + off, synth(m, 0.16, 4), 0.09)
    tune = [(76, 1), (77, 1), (76, 1), (79, 2), (76, 1), (74, 1), (75, 1), (74, 1), (71, 3),
            (72, 1), (76, 1), (79, 1), (84, 2), (79, 1), (80, 1), (79, 1), (75, 1), (72, 3)]
    melody(tr, tune * 2, lambda m: synth(m, 0.4, 5, 1.5), 0.2)
    return tr


def monster(rng):
    """Clumsy tiptoe, C minor pentatonic."""
    tr = Track(92, 32)
    for beat in range(0, 32, 2):
        tr.add(beat, bass(36 if beat % 8 < 4 else 39, 0.5), 0.45)
        tr.add(beat + 1, pluck(60 if beat % 8 < 4 else 63, 0.3), 0.18)
        tr.add(beat, kick(), 0.3)
    tune = [(72, .5), (None, .5), (75, .5), (None, .5), (77, .5), (78, .5), (77, 1),
            (75, .5), (None, .5), (72, .5), (None, .5), (70, 1), (67, 1)] * 4
    melody(tr, tune, lambda m: mallet(m, 0.5, 0.5), 0.22)
    tr.echo(1, 0.2)
    return tr


def scare(rng):
    """Screeching cluster over a boom."""
    t = _t(1.3)
    x = sum(np.sign(np.sin(2 * np.pi * f * (t + 0.004 * np.sin(2 * np.pi * 13 * t)))) for f in (932, 988, 1397, 1480, 2093)) / 5
    x = 0.5 * x * np.exp(-2.6 * t) + 0.5 * rng.uniform(-1, 1, len(t)) * np.exp(-9 * t)
    x += np.sin(2 * np.pi * (45 * t + 4 * (1 - np.exp(-20 * t)))) * np.exp(-3 * t)
    return _fade(x, 0.002, 0.2)


def hangup(rng):
    tone = _fade(np.sin(2 * np.pi * 425 * _t(0.22)), 0.005, 0.01)
    return np.concatenate([tone, np.zeros(int(0.16 * RATE))] * 3)


def save(x, rms, out):
    x = np.tanh(x * rms / np.sqrt(np.mean(x ** 2)))
    out.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(
        ["ffmpeg", "-loglevel", "error", "-y", "-f", "s16le", "-ar", str(RATE), "-ac", str(x.ndim), "-i", "-",
         "-map_metadata", "-1", "-fflags", "+bitexact", "-flags:a", "+bitexact",
         "-c:a", "libvorbis", "-q:a", "2", str(out)],
        input=(x * 32000).astype("<i2").tobytes(), check=True)
    print(f"{out.name}: {len(x) / RATE:.1f} s, peak {np.abs(x).max():.2f}, {out.stat().st_size // 1024} KB")


if __name__ == "__main__":
    for song in (santa, ghost, alien, police, zombie, clown, vampire, monster):
        save(song(np.random.default_rng(7)).buf, 0.13, OUT / f"music/{song.__name__}.ogg")
    save(scare(np.random.default_rng(3)), 0.3, OUT / "sounds/scare.ogg")
    save(hangup(None), 0.12, OUT / "sounds/hangup.ogg")
