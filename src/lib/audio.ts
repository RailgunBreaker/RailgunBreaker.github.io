let context: AudioContext | null = null;
let noise: AudioBuffer | null = null;

/** One shared AudioContext, created on the first user gesture that needs sound. */
export function audioContext() {
  context ??= new AudioContext();
  if (context.state === "suspended") void context.resume();
  return context;
}

/** Half a second of white noise, shared by every percussive sound. */
export function noiseBuffer(ctx: AudioContext) {
  if (!noise || noise.sampleRate !== ctx.sampleRate) {
    noise = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  return noise;
}

/** Seconds between scheduling a sound and hearing it. */
export function outputLatency(ctx: AudioContext) {
  return ctx.outputLatency || ctx.baseLatency || 0;
}

/** A short sine blip with an exponential tail. */
export function blip(
  freq: number,
  duration: number,
  gain: number,
  at?: number,
  destination?: AudioNode,
) {
  const ctx = audioContext();
  const t0 = at ?? ctx.currentTime;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.frequency.value = freq;
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
  o.connect(g).connect(destination ?? ctx.destination);
  o.start(t0);
  o.stop(t0 + duration + 0.02);
}

/** Filtered noise with an exponential tail: hats, claps, thuds. */
export function noiseHit(
  type: BiquadFilterType,
  freq: number,
  q: number,
  duration: number,
  gain: number,
  at?: number,
  destination?: AudioNode,
) {
  const ctx = audioContext();
  const t0 = at ?? ctx.currentTime;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(ctx);
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = freq;
  filter.Q.value = q;
  const g = ctx.createGain();
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
  src
    .connect(filter)
    .connect(g)
    .connect(destination ?? ctx.destination);
  src.start(t0, Math.random() * 0.3);
  src.stop(t0 + duration + 0.02);
}
