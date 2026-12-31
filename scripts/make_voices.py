#!/usr/bin/env python3
"""Records the Prank Call characters with Gemini text-to-speech.

    GEMINI_API_KEY=... python3 scripts/make_voices.py [santa ghost ...]

The words come from apps/prank_call/lib/characters/character.dart; the clips
go to assets/voices/ and ship inside the app, so the app itself needs no key
and no internet. Each character is one request (the free tier allows only a
few per day), cut at the pauses, or where Whisper hears the lines if the pauses
are not clean. Gemini then listens to every finished clip: a character is saved
only if they all match their text.
Needs numpy, ffmpeg and openai-whisper.
"""
import base64
import difflib
import functools
import io
import json
import os
import re
import subprocess
import sys
import urllib.error
import urllib.request
import wave
from pathlib import Path

import numpy as np

APP = Path(__file__).resolve().parent.parent / "apps/prank_call"
RATE = 24000
LISTENERS = ["gemini-3.7-flash", "gemini-3.6-flash", "gemini-3.5-flash", "gemini-3.8-flash", "gemini-3.5-flash-lite"]
MODELS = ["gemini-3.1-flash-tts-preview", "gemini-3.8-flash-lite-tts", "gemini-2.5-flash-preview-tts"]

# Prebuilt voice, how to act.
CAST = {
    "santa": ("Algieba", "a jolly old Santa Claus: deep, warm, booming voice with hearty belly laughs"),
    "ghost": ("Enceladus", "a spooky ghost: breathy, slow, wavering, eerie whisper; 'Boo!' is a sudden loud shout"),
    "alien": ("Puck", "a silly cartoon alien captain: high, nasal, quirky, fast and overexcited"),
    "police": ("Orus", "a stern, deadpan police officer in a comedy: firm, official, a bit gruff"),
    "zombie": ("Algenib", "a goofy zombie: very low, gravelly, groaning, slow and tired; the 'outside your door' line is a sudden roar"),
    "clown": ("Fenrir", "a manic circus clown: high, giggling, sing-song, creepy-funny; 'Found you!' is a sudden shriek"),
    "vampire": ("Charon", "an old Transylvanian count with a thick Eastern European accent: deep, velvety, theatrical"),
    "monster": ("Sadachbia", "a big friendly cartoon monster: deep, growly, playful and childlike; 'Rawr!' is a loud roar"),
}


def script(cid):
    """[(clip name, text)] in the order of Character.clips."""
    src = (APP / "lib/characters/character.dart").read_text()
    block = src.split(f"id: '{cid}'")[1].split("\n  ),\n")[0]
    lines, rest = block.split("lines: [")[1].split("replies: [")
    replies, nudge = rest.split("nudge:")
    out = []
    for i, m in enumerate(re.finditer(r"Line\(\s*'([^']+)'(.*?)\),?\n", lines, re.S)):
        out.append((f"line{i}", m[1]))
        if answer := re.search(r"answer:\s*'([^']+)'", m[2]):
            out.append((f"answer{i}", answer[1]))
    out += [(f"reply{i}", t) for i, t in enumerate(re.findall(r"'([^']+)'", replies))]
    out.append(("nudge", re.search(r"'([^']+)'", nudge)[1]))
    return out


def ask(models, body):
    for model in models:
        req = urllib.request.Request(
            f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent",
            json.dumps(body).encode(),
            {"x-goog-api-key": os.environ["GEMINI_API_KEY"], "Content-Type": "application/json"},
        )
        try:
            with urllib.request.urlopen(req, timeout=240) as r:
                return model, json.load(r)["candidates"][0]["content"]["parts"]
        except (urllib.error.HTTPError, KeyError, TimeoutError) as e:
            print(f"  {model}: {type(e).__name__} {getattr(e, 'code', '')}")
    raise RuntimeError("no model answered (daily limit?)")


def record(cid, texts):
    voice, style = CAST[cid]
    prompt = (
        f"Perform these separate voice clips as {style}. Same voice throughout. Read only the words. "
        "Leave three full seconds of complete silence between clips, and no long pause inside a clip.\n\n"
        + "\n\n[long pause]\n\n".join(texts)
    )
    model, parts = ask(MODELS, {
        "contents": [{"parts": [{"text": prompt}]}],
        "generationConfig": {
            "responseModalities": ["AUDIO"],
            "speechConfig": {"voiceConfig": {"prebuiltVoiceConfig": {"voiceName": voice}}},
        },
    })
    data = base64.b64decode("".join(p["inlineData"]["data"] for p in parts if "inlineData" in p))
    if data[:4] == b"RIFF":
        with wave.open(io.BytesIO(data)) as w:
            assert (w.getframerate(), w.getnchannels()) == (RATE, 1)
            data = w.readframes(w.getnframes())
    print(f"  {cid}: {model}, {len(data) / 2 / RATE:.0f} s")
    return np.frombuffer(data[: len(data) // 2 * 2], "<i2").astype(float) / 32768


def plain(text):
    """Comparable words: no punctuation, laughs, roars or stretched letters."""
    text = re.sub(r"[^a-z ]", " ", text.lower().replace("300", "three hundred").replace("'", ""))
    text = re.sub(r"\b(ha|he+|ho|rawr)+\b", " ", text)
    return re.sub(r"(.)\1+", r"\1", text)


def match(text, got):
    if not plain(text).strip():
        return 1.0  # only a noise, which every listener spells differently
    return difflib.SequenceMatcher(None, plain(text).split(), plain(got).split()).ratio()


def words(x):
    """[(word, start, end)] in seconds, from the Whisper speech recogniser."""
    x = x.astype("float32")
    n = len(x) * 2 // 3  # 24 kHz to the 16 kHz it wants
    x = np.interp(np.arange(n) * 1.5, np.arange(len(x)), x).astype("float32")
    got = whisper_model().transcribe(
        x, word_timestamps=True, condition_on_previous_text=False, temperature=0, fp16=False)
    return [(w["word"].strip(), w["start"], w["end"]) for s in got["segments"] for w in s["words"]]


@functools.cache
def whisper_model():
    import whisper
    return whisper.load_model("small.en", download_root=os.environ.get("WHISPER_DIR"))


def split(x, pause=0.25):
    """(start, end) in samples of the sound between pauses of that many seconds."""
    hop = RATE // 100
    level = np.sqrt(np.mean(x[: len(x) // hop * hop].reshape(-1, hop) ** 2, axis=1))
    loud = np.flatnonzero(level > 0.0015)
    at = np.flatnonzero(np.diff(loud) >= pause * 100)
    return [(max(0, a - 6) * hop, (b + 12) * hop)
            for a, b in zip([loud[0], *loud[at + 1]], [*loud[at], loud[-1]])]


def assign(x, heard, texts):
    """Gives each text the neighbouring pieces of sound that say it. Pieces that
    belong to no text are dropped: the model sometimes reads the instructions
    out loud or makes something up."""
    pieces = split(x)
    said = [[] for _ in pieces]
    for word, start, end in heard:
        mid = (start + end) / 2 * RATE
        said[min(range(len(pieces)), key=lambda i: max(pieces[i][0] - mid, mid - pieces[i][1]))].append(word)
    said = [" ".join(w) for w in said]
    n = len(pieces)
    best = np.full((len(texts) + 1, n + 1), -np.inf)
    back = {}
    best[0] = [-0.03 * j for j in range(n + 1)]
    for k, text in enumerate(texts, 1):
        for j in range(1, n + 1):
            best[k][j], back[k, j] = best[k][j - 1] - 0.03, None
            for i in range(max(0, j - 9), j):
                score = best[k - 1][i] + match(text, " ".join(said[i:j]))
                if score > best[k][j]:
                    best[k][j], back[k, j] = score, i
    clips, k, j = [], len(texts), n
    while k:
        i = back[k, j]
        if i is None:
            j -= 1
            print(f"  dropped {(pieces[j][1] - pieces[j][0]) / RATE:.1f} s: {said[j]}")
            continue
        # Pauses inside a line are kept, but never longer than 0.5 s.
        parts = []
        for q in range(i, j):
            if q > i:
                gap = min(pieces[q][0] - pieces[q - 1][1], RATE // 2)
                parts.append(np.zeros(max(0, gap)))
            parts.append(x[slice(*pieces[q])])
        clips.append(np.concatenate(parts))
        k, j = k - 1, i
    if j:
        print(f"  dropped: {' '.join(said[:j])}")
    return clips[::-1]


def encode(x, out, *flags):
    pcm = (np.clip(x, -1, 1) * 32767).astype("<i2").tobytes()
    subprocess.run(
        ["ffmpeg", "-loglevel", "error", "-y", "-f", "s16le", "-ar", str(RATE), "-ac", "1", "-i", "-",
         "-map_metadata", "-1", "-fflags", "+bitexact", "-flags:a", "+bitexact", *flags, str(out)],
        input=pcm, check=True)


def level(x):
    """Every clip equally loud, whispers included, with short fades."""
    x = np.concatenate([x, np.zeros(-len(x) % 480)])
    env = np.sqrt(np.mean(x.reshape(-1, 480) ** 2, axis=1))
    env = np.convolve(np.pad(env, 3, "edge"), np.ones(7) / 7, "valid")
    # Lifts the quiet words of a clip towards the loud ones.
    gain = np.maximum(env / env.max(), 0.05) ** -0.4
    x = x * np.interp(np.arange(len(x)), np.arange(len(env)) * 480 + 240, gain)
    loud = np.sort(np.mean(x.reshape(-1, 480) ** 2, axis=1))[-max(1, len(env) // 2):]
    x = np.tanh(x * 0.2 / np.sqrt(loud.mean())) * 0.95
    n = RATE // 100
    x[:n] *= np.linspace(0, 1, n)
    x[-n:] *= np.linspace(1, 0, n)
    return x


def heard(clips, tmp):
    parts = [{"text": f"There are {len(clips)} audio clips. Write down exactly what is said in each. "
                      "Answer with a JSON array of strings, one per clip, in order."}]
    for i, x in enumerate(clips):
        encode(x, tmp / f"{i}.mp3", "-b:a", "48k")
        parts += [{"text": f"Clip {i + 1}:"}, {"inlineData": {
            "mimeType": "audio/mp3", "data": base64.b64encode((tmp / f"{i}.mp3").read_bytes()).decode()}}]
    for first in range(3):  # sometimes a listener skips a clip: ask the next
        _, answer = ask(LISTENERS[first:], {
            "contents": [{"parts": parts}],
            "generationConfig": {
                "responseMimeType": "application/json",
                "temperature": 0,
                "thinkingConfig": {"thinkingLevel": "low"},
            },
        })
        said = json.loads("".join(p.get("text", "") for p in answer))
        if len(said) == len(clips):
            return said
    raise RuntimeError("the listeners do not agree on the number of clips")


def make(cid, tmp):
    names, texts = zip(*script(cid))
    raw = tmp / f"{cid}.npy"  # kept, so a failed check does not cost a request
    x = np.load(raw) if raw.exists() else record(cid, texts)
    np.save(raw, x)
    pieces = split(x, 1.5)
    if len(pieces) == len(texts):
        clips = [level(x[slice(*p)]) for p in pieces]
    else:  # the voice did not keep to the pauses: find the lines by their words
        timing = tmp / f"{cid}.json"
        if not timing.exists():
            timing.write_text(json.dumps(words(x)))
        clips = [level(c) for c in assign(x, json.loads(timing.read_text()), texts)]
    ok = True
    # Listens to the finished clips, in case a cut went wrong.
    for name, text, clip, got in zip(names, texts, clips, heard(clips, tmp), strict=True):
        if match(text, got) < 0.75:  # a second opinion, slower
            got = " ".join(w for w, _, _ in words(np.pad(clip, RATE // 4)))
        score = match(text, got)
        flag = "" if score >= 0.75 else "   <-- CHECK"
        ok &= not flag
        print(f"  {name:8} {len(clip) / RATE:5.1f}s {score:.2f} {got}{flag}", flush=True)
    if not ok:
        print(f"{cid}: NOT saved")
        return False
    out = APP / "assets/voices"
    out.mkdir(parents=True, exist_ok=True)
    for old in out.glob(f"{cid}_*.ogg"):
        old.unlink()
    for name, clip in zip(names, clips):
        encode(clip, out / f"{cid}_{name}.ogg", "-c:a", "libvorbis", "-q:a", "3")
    print(f"{cid}: saved {len(clips)} clips")
    return True


if __name__ == "__main__":
    work = Path(os.environ.get("VOICE_TMP", "/tmp/prank_voices"))
    work.mkdir(parents=True, exist_ok=True)
    results = [make(c, work) for c in sys.argv[1:] or CAST]
    sys.exit(not all(results))
