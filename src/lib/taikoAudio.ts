/* Drum hits and the synthesized backing band for the taiko mini game. */
import { audioContext, blip, noiseHit } from "./audio";
import type { MusicEvent, NoteType } from "./taikoChart";

/** Don: a pitched thump from the drum face. Ka: a short filtered click from the rim. */
export function playHit(type: NoteType) {
  const ctx = audioContext();
  const t0 = ctx.currentTime;
  if (type === "don") {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = "sine";
    o.frequency.setValueAtTime(170, t0);
    o.frequency.exponentialRampToValueAtTime(58, t0 + 0.22);
    g.gain.setValueAtTime(0.7, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.32);
    o.connect(g).connect(ctx.destination);
    o.start(t0);
    o.stop(t0 + 0.34);
    return;
  }
  noiseHit("bandpass", 2400, 3, 0.08, 0.9, t0);
  blip(1150, 0.06, 0.25, t0);
}

const plucks = new Map<number, AudioBuffer>();

/** A Karplus–Strong plucked string, close to a koto at these pitches. */
function pluckBuffer(ctx: AudioContext, freq: number) {
  const key = Math.round(freq * 10);
  const cached = plucks.get(key);
  if (cached && cached.sampleRate === ctx.sampleRate) return cached;
  const rate = ctx.sampleRate;
  const buffer = ctx.createBuffer(1, Math.floor(rate * 1.6), rate);
  const d = buffer.getChannelData(0);
  const n = Math.max(2, Math.round(rate / freq));
  for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  for (let i = 1; i < n; i++) d[i] = (d[i] + d[i - 1]) * 0.5;
  for (let i = n; i < d.length; i++) {
    d[i] = 0.497 * (d[i - n] + (i > n ? d[i - n - 1] : 0));
  }
  plucks.set(key, buffer);
  return buffer;
}

/** Plays one backing-track event at audio time `at` into `bus`. */
export function playMusic(event: MusicEvent, at: number, bus: AudioNode) {
  const ctx = audioContext();
  switch (event.kind) {
    case "pluck": {
      const src = ctx.createBufferSource();
      src.buffer = pluckBuffer(ctx, event.f);
      const g = ctx.createGain();
      g.gain.setValueAtTime(event.v, at);
      g.gain.setTargetAtTime(0, at + event.d, 0.09);
      src.connect(g).connect(bus);
      src.start(at);
      src.stop(at + event.d + 0.6);
      return;
    }
    case "bass": {
      const o = ctx.createOscillator();
      o.type = "sawtooth";
      o.frequency.value = event.f;
      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.setValueAtTime(900, at);
      lp.frequency.exponentialRampToValueAtTime(260, at + event.d);
      lp.Q.value = 2;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, at);
      g.gain.exponentialRampToValueAtTime(event.v, at + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, at + event.d);
      o.connect(lp).connect(g).connect(bus);
      o.start(at);
      o.stop(at + event.d + 0.02);
      return;
    }
    case "hat":
      noiseHit("highpass", 8000, 0.7, 0.035, event.v, at, bus);
      return;
    case "clap":
      noiseHit("bandpass", 1500, 0.9, 0.12, event.v, at, bus);
      noiseHit("bandpass", 1900, 0.9, 0.08, event.v * 0.7, at + 0.012, bus);
      return;
    case "block":
      blip(event.v > 0.2 ? 1900 : 1500, 0.06, event.v, at, bus);
      return;
  }
}
