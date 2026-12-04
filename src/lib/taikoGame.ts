/*
 * The taiko mini game's note lane: scrolls the chart toward a judgement ring, judges
 * hits against an audio-anchored clock and schedules the backing track just ahead.
 * Idle, it loops the verse as an attract demo.
 */
import { audioContext, outputLatency } from "./audio";
import { playMusic } from "./taikoAudio";
import {
  buildChart,
  buildMusic,
  MEASURE,
  type Chart,
  type Difficulty,
  type Note,
  type NoteType,
} from "./taikoChart";

export type TaikoPhase = "idle" | "playing" | "paused" | "result";
export type TaikoStats = {
  score: number;
  combo: number;
  maxCombo: number;
  great: number;
  good: number;
  miss: number;
  rolls: number;
  total: number;
};
export type TaikoStatus = {
  phase: TaikoPhase;
  difficulty: Difficulty;
  stats: TaikoStats;
  best: number;
  newBest: boolean;
};
export type TaikoLabels = { great: string; good: string; miss: string };

type Judged = Note & { result?: "great" | "good" | "miss"; at?: number };
type Effect = { type: NoteType; big: boolean; at: number };
type Callout = { text: string; color: string; at: number };

const GREAT = 0.042;
const GOOD = 0.092;
const BAD = 0.12;
const BIG_PAIR = 0.06;
const LEAD_IN = -0.5;
const REWIND = 2;
const TAU = Math.PI * 2;
const BEST_KEY = "rb-taiko-best-";

const COLORS = {
  don: ["#ffb594", "#ec5a32"],
  ka: ["#c9f0ff", "#3d9fd9"],
};

const emptyStats = (total: number): TaikoStats => ({
  score: 0,
  combo: 0,
  maxCombo: 0,
  great: 0,
  good: 0,
  miss: 0,
  rolls: 0,
  total,
});

export function readTaikoBest(difficulty: Difficulty) {
  try {
    return Number(localStorage.getItem(BEST_KEY + difficulty)) || 0;
  } catch {
    return 0;
  }
}

export function createTaikoGame(
  canvas: HTMLCanvasElement,
  onStatus: (status: TaikoStatus) => void,
) {
  const ctx = canvas.getContext("2d")!;
  const music = buildMusic();
  const demo = buildChart("expert");
  const demoFrom = MEASURE * 5;
  const demoLen = MEASURE * 8;
  const demoNotes = demo.notes.filter(
    (n) => n.t >= demoFrom && n.t < demoFrom + demoLen,
  );

  let w = 600;
  let h = 96;
  let dpr = 1;
  let sprites: Record<string, HTMLCanvasElement> = {};

  let phase: TaikoPhase = "idle";
  let difficulty: Difficulty = "expert";
  let chart: Chart = buildChart(difficulty);
  let notes: Judged[] = [];
  let next = 0;
  let stats = emptyStats(0);
  let best = readTaikoBest(difficulty);
  let newBest = false;
  let labels: TaikoLabels = { great: "GREAT", good: "GOOD", miss: "MISS" };

  let perfZero = 0;
  let audioZero = 0;
  let pausedAt = 0;
  let musicNext = 0;
  let bus: GainNode | null = null;
  let scheduler = 0;
  let lastBig: {
    note: Judged;
    type: NoteType;
    at: number;
    paired: boolean;
  } | null = null;

  let visible = false;
  let reduced = false;
  let raf = 0;
  let demoLast = { s: 0, at: 0 };
  let effects: Effect[] = [];
  let callout: Callout | null = null;
  let flash: { type: NoteType; at: number } | null = null;

  /* ── geometry ───────────────────────────────────── */

  const radius = () => Math.round(h * 0.15);
  const bigRadius = () => Math.round(h * 0.22);
  const targetX = () => Math.round(h * 0.62);
  const speed = () => Math.min(380, Math.max(230, w * 0.5));

  const disc = (type: NoteType, r: number) => {
    const size = Math.ceil((r + 3) * 2);
    const c = document.createElement("canvas");
    c.width = c.height = Math.ceil(size * dpr);
    const g = c.getContext("2d")!;
    g.scale(dpr, dpr);
    const m = size / 2;
    g.fillStyle = "#020a16";
    g.beginPath();
    g.arc(m, m, r + 2.6, 0, TAU);
    g.fill();
    g.fillStyle = "#f4f8ff";
    g.beginPath();
    g.arc(m, m, r + 1.2, 0, TAU);
    g.fill();
    const [light, dark] = COLORS[type];
    const fill = g.createRadialGradient(
      m - r * 0.3,
      m - r * 0.35,
      r * 0.1,
      m,
      m,
      r,
    );
    fill.addColorStop(0, light);
    fill.addColorStop(1, dark);
    g.fillStyle = fill;
    g.beginPath();
    g.arc(m, m, r - 0.8, 0, TAU);
    g.fill();
    g.strokeStyle = "rgba(255, 255, 255, 0.45)";
    g.lineWidth = Math.max(1, r * 0.12);
    g.beginPath();
    g.arc(m, m, r * 0.62, Math.PI * 1.1, Math.PI * 1.55);
    g.stroke();
    return c;
  };

  const resize = () => {
    const box = canvas.getBoundingClientRect();
    if (!box.width || !box.height) return;
    w = box.width;
    h = box.height;
    dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    sprites = {
      don: disc("don", radius()),
      ka: disc("ka", radius()),
      donBig: disc("don", bigRadius()),
      kaBig: disc("ka", bigRadius()),
    };
    draw(performance.now());
  };
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);

  /* ── clock ──────────────────────────────────────── */

  const songTime = (perf: number) => (perf - perfZero) / 1000;

  /** Anchors song time `from` to "now", allowing for the output latency. */
  const anchor = (from: number) => {
    const ac = audioContext();
    const lead = 0.12;
    audioZero = ac.currentTime + lead - from;
    perfZero =
      performance.now() + (lead + outputLatency(ac)) * 1000 - from * 1000;
    musicNext = music.findIndex((e) => e.t >= from);
    if (musicNext < 0) musicNext = music.length;
    bus = ac.createGain();
    bus.gain.value = 0.55;
    bus.connect(ac.destination);
    clearInterval(scheduler);
    scheduler = window.setInterval(schedule, 30);
    schedule();
  };

  const schedule = () => {
    if (!bus) return;
    const ac = audioContext();
    const horizon = ac.currentTime + 0.25 - audioZero;
    while (musicNext < music.length && music[musicNext].t < horizon) {
      const event = music[musicNext++];
      playMusic(event, Math.max(ac.currentTime, audioZero + event.t), bus);
    }
  };

  const silence = () => {
    clearInterval(scheduler);
    scheduler = 0;
    if (!bus) return;
    const old = bus;
    const ac = audioContext();
    old.gain.setTargetAtTime(0, ac.currentTime, 0.015);
    setTimeout(() => old.disconnect(), 200);
    bus = null;
  };

  /* ── state ──────────────────────────────────────── */

  const status = (): TaikoStatus => ({
    phase,
    difficulty,
    stats: { ...stats },
    best,
    newBest,
  });
  const report = () => onStatus(status());

  const setPhase = (p: TaikoPhase) => {
    phase = p;
    report();
    wake();
  };

  const start = async () => {
    const ac = audioContext();
    await ac.resume();
    chart = buildChart(difficulty);
    notes = chart.notes.map((n) => ({ ...n }));
    next = 0;
    stats = emptyStats(notes.length);
    newBest = false;
    effects = [];
    callout = null;
    lastBig = null;
    silence();
    anchor(LEAD_IN);
    setPhase("playing");
  };

  const stop = () => {
    silence();
    setPhase("idle");
  };

  const pause = () => {
    if (phase !== "playing") return;
    pausedAt = songTime(performance.now());
    silence();
    setPhase("paused");
  };

  const resume = () => {
    if (phase !== "paused" || !visible || document.hidden) return;
    anchor(Math.max(LEAD_IN, pausedAt - REWIND));
    setPhase("playing");
  };

  const finish = () => {
    pausedAt = chart.end;
    silence();
    if (stats.score > best) {
      best = stats.score;
      newBest = true;
      try {
        localStorage.setItem(BEST_KEY + difficulty, String(best));
      } catch {
        /* storage unavailable */
      }
    }
    setPhase("result");
  };

  const say = (text: string, color: string, at: number) => {
    callout = { text, color, at };
  };

  const judge = (
    note: Judged,
    result: "great" | "good" | "miss",
    at: number,
  ) => {
    note.result = result;
    note.at = at;
    next++;
    if (result === "miss") {
      stats.miss++;
      stats.combo = 0;
      say(labels.miss, "#7b8fac", at);
    } else {
      stats[result]++;
      stats.combo++;
      stats.maxCombo = Math.max(stats.maxCombo, stats.combo);
      stats.score += result === "great" ? 300 : 150;
      effects.push({ type: note.type, big: note.big, at });
      say(labels[result], result === "great" ? "#fcd34d" : "#e6f0fb", at);
    }
    report();
  };

  /** Notes that drifted past the window without a hit are misses. */
  const sweep = (s: number, at: number) => {
    while (next < notes.length && notes[next].t < s - BAD) {
      judge(notes[next], "miss", at);
      lastBig = null;
    }
    if (phase === "playing" && s > chart.end + 0.8) finish();
  };

  const hit = (type: NoteType, at: number) => {
    flash = { type, at };
    if (phase !== "playing") return;
    const s = songTime(at);
    sweep(s, at);

    /* the second hand on a big note doubles it */
    if (
      lastBig &&
      !lastBig.paired &&
      lastBig.type === type &&
      (at - lastBig.at) / 1000 < BIG_PAIR
    ) {
      lastBig.paired = true;
      stats.score += lastBig.note.result === "great" ? 300 : 150;
      report();
      return;
    }

    const note = notes[next];
    if (note && Math.abs(s - note.t) <= BAD) {
      const dt = Math.abs(s - note.t);
      const result =
        note.type !== type || dt > GOOD
          ? "miss"
          : dt > GREAT
            ? "good"
            : "great";
      judge(note, result, at);
      lastBig =
        note.big && result !== "miss"
          ? { note, type, at, paired: false }
          : null;
      return;
    }

    if (chart.rolls.some((r) => s >= r.t - 0.03 && s <= r.end + 0.05)) {
      stats.rolls++;
      stats.score += 100;
      effects.push({ type, big: false, at });
      say(String(stats.rolls), "#fcd34d", at);
      report();
    }
  };

  /* ── drawing ────────────────────────────────────── */

  const capsule = (x0: number, x1: number, y: number, r: number) => {
    const draw = (pad: number, fill: string | CanvasGradient) => {
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.roundRect(
        x0 - r - pad,
        y - r - pad,
        x1 - x0 + (r + pad) * 2,
        (r + pad) * 2,
        r + pad,
      );
      ctx.fill();
    };
    draw(2.6, "#020a16");
    draw(1.2, "#f4f8ff");
    const g = ctx.createLinearGradient(0, y - r, 0, y + r);
    g.addColorStop(0, "#ffe58a");
    g.addColorStop(1, "#f0a91c");
    draw(-0.8, g);
  };

  const sprite = (n: Note) => sprites[n.type + (n.big ? "Big" : "")];

  const drawNote = (n: Note, x: number, y: number, alpha = 1, grow = 1) => {
    const img = sprite(n);
    if (!img) return;
    const size = (img.width / dpr) * grow;
    ctx.globalAlpha = alpha;
    ctx.drawImage(img, x - size / 2, y - size / 2, size, size);
    ctx.globalAlpha = 1;
  };

  const drawLane = (
    s: number,
    now: number,
    list: Judged[],
    rolls: Chart["rolls"],
    bars: number[],
    ghost: boolean,
  ) => {
    const y = h / 2;
    const tx = targetX();
    const v = speed();
    const r = radius();
    const R = bigRadius();
    const xOf = (t: number) => tx + (t - s) * v;
    const ahead = (w - tx + R * 2) / v;

    /* bar lines */
    ctx.fillStyle = "rgba(148, 197, 255, 0.14)";
    for (const b of bars) {
      if (b < s - 0.5 || b > s + ahead) continue;
      ctx.fillRect(Math.round(xOf(b)), 6, 1, h - 12);
    }

    /* rolls */
    ctx.globalAlpha = ghost ? 0.55 : 1;
    for (const roll of rolls) {
      if (roll.end < s - 0.5 || roll.t > s + ahead) continue;
      capsule(xOf(roll.t), xOf(roll.end), y, r);
    }
    ctx.globalAlpha = 1;

    /* notes, later ones underneath */
    for (let i = list.length - 1; i >= 0; i--) {
      const n = list[i];
      if (n.t > s + ahead || n.t < s - 0.6) continue;
      if (n.result === "great" || n.result === "good") {
        const age = (now - (n.at ?? now)) / 1000;
        if (age < 0.14)
          drawNote(n, tx, y - age * 120, 1 - age / 0.14, 1 + age * 2);
        continue;
      }
      if (n.result === "miss") {
        if (n.t <= s) drawNote(n, xOf(n.t), y, 0.35);
        continue;
      }
      drawNote(n, xOf(n.t), y, ghost ? 0.55 : 1);
    }
  };

  const drawTarget = (now: number) => {
    const y = h / 2;
    const tx = targetX();
    const r = radius();
    const R = bigRadius();

    const zone = ctx.createLinearGradient(0, 0, tx + R + 10, 0);
    zone.addColorStop(0, "rgba(125, 211, 252, 0.1)");
    zone.addColorStop(1, "rgba(125, 211, 252, 0)");
    ctx.fillStyle = zone;
    ctx.fillRect(0, 0, tx + R + 10, h);

    if (flash) {
      const age = (now - flash.at) / 1000;
      if (age < 0.16) {
        ctx.globalAlpha = 0.55 * (1 - age / 0.16);
        ctx.fillStyle = COLORS[flash.type][1];
        ctx.beginPath();
        ctx.arc(tx, y, flash.type === "don" ? r : R + 4, 0, TAU);
        if (flash.type === "ka") ctx.arc(tx, y, r, 0, TAU, true);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
    }

    ctx.lineWidth = 1.5;
    ctx.strokeStyle = "rgba(148, 197, 255, 0.28)";
    ctx.beginPath();
    ctx.arc(tx, y, R + 1, 0, TAU);
    ctx.stroke();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "rgba(200, 225, 255, 0.55)";
    ctx.beginPath();
    ctx.arc(tx, y, r + 1, 0, TAU);
    ctx.stroke();
  };

  const drawEffects = (now: number) => {
    const y = h / 2;
    const tx = targetX();
    effects = effects.filter((e) => now - e.at < 260);
    for (const e of effects) {
      const k = (now - e.at) / 260;
      const base = e.big ? bigRadius() : radius();
      ctx.globalAlpha = 0.8 * (1 - k);
      ctx.strokeStyle = COLORS[e.type][0];
      ctx.lineWidth = 3 * (1 - k) + 1;
      ctx.beginPath();
      ctx.arc(tx, y, base * (1 + k * 0.9), 0, TAU);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    if (callout) {
      const age = (now - callout.at) / 1000;
      if (age < 0.4) {
        ctx.globalAlpha = age < 0.25 ? 1 : 1 - (age - 0.25) / 0.15;
        ctx.fillStyle = callout.color;
        ctx.font = `700 ${Math.round(h * 0.13)}px "Space Mono", ui-monospace, monospace`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(callout.text, tx, h / 2 - bigRadius() - 9 - age * 12);
        ctx.globalAlpha = 1;
      }
    }
  };

  function draw(now: number) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, "rgba(6, 22, 44, 0.95)");
    bg.addColorStop(1, "rgba(2, 10, 22, 0.95)");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "rgba(148, 197, 255, 0.045)";
    ctx.fillRect(0, h / 2 - bigRadius() - 5, w, (bigRadius() + 5) * 2);

    drawTarget(now);

    if (phase === "idle") {
      const s = reduced ? demoFrom + 0.6 : demoFrom + ((now / 1000) % demoLen);
      /* auto-hit the demo notes as they cross the ring (skipped after a stall) */
      if (!reduced && now - demoLast.at < 100) {
        const prev = demoLast.s;
        for (const n of demoNotes) {
          const crossed =
            prev <= s ? n.t > prev && n.t <= s : n.t > prev || n.t <= s;
          if (crossed) {
            flash = { type: n.type, at: now };
            effects.push({ type: n.type, big: n.big, at: now });
          }
        }
      }
      demoLast = { s, at: now };
      const shifted = demoNotes.map((n) => ({ ...n, t: n.t + demoLen }));
      const upcoming = [...demoNotes, ...shifted].filter((n) => n.t > s);
      const bars = Array.from({ length: 17 }, (_, i) => demoFrom + i * MEASURE);
      drawLane(s, now, upcoming, [], bars, true);
    } else {
      const s = phase === "playing" ? songTime(now) : pausedAt;
      drawLane(s, now, notes, chart.rolls, chart.bars, false);
      ctx.fillStyle = "rgba(125, 211, 252, 0.5)";
      ctx.fillRect(0, h - 2, w * Math.min(1, Math.max(0, s / chart.end)), 2);
    }

    drawEffects(now);
  }

  /* ── loop ───────────────────────────────────────── */

  const running = () =>
    visible &&
    !document.hidden &&
    (phase === "playing" || (phase === "idle" && !reduced));

  const frame = (now: number) => {
    raf = 0;
    if (phase === "playing") sweep(songTime(now), now);
    draw(now);
    if (running()) raf = requestAnimationFrame(frame);
  };

  function wake() {
    if (running()) {
      if (!raf) raf = requestAnimationFrame(frame);
    } else {
      cancelAnimationFrame(raf);
      raf = 0;
      draw(performance.now());
    }
  }

  const onVisibility = () => {
    if (document.hidden) pause();
    wake();
  };
  document.addEventListener("visibilitychange", onVisibility);

  return {
    start: () => void start(),
    stop,
    pause,
    resume,
    hit,
    get phase() {
      return phase;
    },
    setDifficulty(d: Difficulty) {
      if (phase === "playing" || phase === "paused") return;
      difficulty = d;
      chart = buildChart(d);
      best = readTaikoBest(d);
      newBest = false;
      stats = emptyStats(chart.notes.length);
      if (phase === "result") phase = "idle";
      report();
      wake();
    },
    setLabels(next: TaikoLabels) {
      labels = next;
    },
    setVisible(v: boolean) {
      visible = v;
      if (!v) pause();
      wake();
    },
    setReducedMotion(v: boolean) {
      reduced = v;
      wake();
    },
    destroy() {
      silence();
      cancelAnimationFrame(raf);
      observer.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
    },
  };
}

export type TaikoGame = ReturnType<typeof createTaikoGame>;
