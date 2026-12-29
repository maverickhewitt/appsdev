// A tiny synthesizer: every sound and all the music is made here, so there is
// nothing to download and nothing to license.
let ctx,
  out,
  sfx,
  music,
  buffer,
  tune = null,
  step = 0,
  next = 0,
  on = [true, true];
export const hz = (m) => 440 * 2 ** ((m - 69) / 12);
/** Notes of a scale that always sounds sweet, going up. */
export const note = (k) => hz(67 + [0, 2, 4, 7, 9][((k % 5) + 5) % 5] + 12 * Math.floor(k / 5));

export function tone(a, b, time, { type = 'sine', v = 0.3, at = 0, to, t0, low } = {}) {
  if (!ctx) return;
  const t = (t0 ?? ctx.currentTime) + at,
    o = ctx.createOscillator(),
    g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(a, t);
  o.frequency.exponentialRampToValueAtTime(b, t + time);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(v, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + time);
  let end = o;
  if (low) {
    end = ctx.createBiquadFilter();
    end.frequency.value = low;
    o.connect(end);
  }
  end.connect(g).connect(to || sfx);
  o.start(t);
  o.stop(t + time + 0.02);
}
/** A short knock of noise. */
export function knock(f, time, v, { q = 1, at = 0, to, t0, type = 'bandpass', slide = f } = {}) {
  if (!ctx) return;
  const s = ctx.createBufferSource(),
    b = ctx.createBiquadFilter(),
    g = ctx.createGain(),
    t = (t0 ?? ctx.currentTime) + at;
  s.buffer = buffer;
  b.type = type;
  b.frequency.setValueAtTime(f, t);
  b.frequency.exponentialRampToValueAtTime(slide, t + time);
  b.Q.value = q;
  g.gain.setValueAtTime(v, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + time);
  s.connect(b).connect(g).connect(to || sfx);
  s.start(t, Math.random());
  s.stop(t + time);
}
export const run = (keys, gap, v = 0.24, time = 0.26) =>
  keys.forEach((k, i) => tone(note(k), note(k) * 1.01, time, { type: 'triangle', v, at: i * gap }));
export const click = () => tone(420, 640, 0.09, { type: 'triangle', v: 0.25 });

/**
 * The music: chords and bass (one per bar) and a melody, eight steps a bar.
 * `swing` delays every second step, `drums` is 0 to 1.
 */
export const setTune = (t) => (tune = { beat: 0.2, swing: 0, drums: 0.5, wave: 'triangle', ...t });
function fill() {
  if (!tune || ctx.state !== 'running' || !on[1]) return;
  if (next < ctx.currentTime) next = ctx.currentTime + 0.05;
  while (next < ctx.currentTime + 0.25) {
    const { chords, melody, beat, swing, drums, wave } = tune,
      bar = Math.floor(step / 8),
      i = step % 8,
      c = chords[bar % chords.length],
      n = melody[step % melody.length],
      o = { to: music, t0: next + (i % 2 ? swing * beat : 0) },
      part2 = Math.floor(step / melody.length) % 2;
    if (n) {
      tone(hz(n), hz(n), beat * 1.7, { ...o, v: 0.12, type: wave, low: 3200 });
      if (part2) tone(hz(n + 12), hz(n + 12), beat, { ...o, v: 0.03 });
    }
    if (i === 0 || i === 3 || i === 6) tone(hz(c[0] + (i === 6 ? 7 : 0)), hz(c[0] + (i === 6 ? 7 : 0)), beat * 1.8, { ...o, v: 0.22, type: 'triangle', low: 700 });
    if (i === 2 || i === 5) c.slice(1).forEach((k) => tone(hz(k), hz(k), beat * 1.1, { ...o, v: 0.045, type: 'triangle' }));
    if (drums) {
      if (i === 0 || (i === 4 && drums > 0.4)) tone(120, 46, 0.14, { ...o, v: 0.3 * drums });
      if (i === 2 || i === 6) knock(1700, 0.09, 0.16 * drums, { ...o, q: 0.8 });
      knock(8000, 0.03, (i % 2 ? 0.03 : 0.06) * drums, { ...o, q: 1.5 });
    }
    step = (step + 1) % (chords.length * 8 * melody.length);
    next += beat;
  }
}
export function unlock() {
  if (!ctx) {
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return;
    ctx = new C();
    out = ctx.createDynamicsCompressor();
    out.connect(ctx.destination);
    sfx = ctx.createGain();
    music = ctx.createGain();
    sfx.connect(out);
    music.connect(out);
    sfx.gain.value = on[0] ? 0.9 : 0;
    music.gain.value = on[1] ? 0.55 : 0;
    buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = buffer.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    setInterval(fill, 60);
  }
  if (ctx.state === 'suspended' && !asleep) ctx.resume();
}
export const level = (sound, tunes) => {
  on = [sound, tunes];
  if (!ctx) return;
  sfx.gain.setTargetAtTime(sound ? 0.9 : 0, ctx.currentTime, 0.02);
  music.gain.setTargetAtTime(tunes ? 0.55 : 0, ctx.currentTime, 0.02);
};
let asleep = false;
export const sleep = (s) => {
  asleep = s;
  if (ctx) s ? ctx.suspend() : ctx.resume();
};
