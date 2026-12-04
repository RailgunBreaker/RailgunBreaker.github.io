/*
 * Explore mode for the flight tile: free flight over Tokyo at night in the ANA 787-10,
 * past the landmarks of tokyoMap.ts, to a landing on Haneda's runway 16R. Arrows (or a
 * held pointer) fly the airliner; pushing against the direction of travel turns it.
 * Uses the arcade game's world units and callbacks, and keeps the softest touchdown.
 */
import {
  drawAirliner,
  gearReach,
  MAIN_GEAR,
  NOSE_GEAR,
  PIVOT,
} from "./airliner";
import { audioContext, blip, noiseHit } from "./audio";
import type { Telemetry } from "./flightGame";
import {
  AIM,
  ALS,
  backdropLayers,
  CHUNK,
  GLIDE,
  GROUND,
  groundAt,
  METRES_PER_UNIT,
  paintChunk,
  PAPI_X,
  ROADS,
  RUNWAY,
  SPOTS,
  WORLD_W,
  type SpotId,
} from "./tokyoMap";
import {
  drawBlinker,
  skyLayer,
  WORLD_H,
  type Blinker,
  type Layer,
} from "./tokyoSkyline";

export type ExplorePhase =
  | "idle"
  | "playing"
  | "crashed"
  | "rollout"
  | "over"
  | "paused";
export type LandingGrade = "butter" | "smooth" | "firm" | "hard";
export type Landing = { fpm: number; grade: LandingGrade; seconds: number };
export type CrashCause = "terrain" | "water" | "hard" | "gear";
export type ExploreStatus = {
  phase: ExplorePhase;
  /** Set once the airliner is down on the runway. */
  landing: Landing | null;
  /** Set when the flight ended anywhere but the runway, or too hard on it. */
  cause: CrashCause | null;
  /** Softest touchdown so far in feet per minute; null before the first landing. */
  best: number | null;
  newBest: boolean;
};
export type Control = "up" | "down" | "left" | "right";
export type SpotLabels = Partial<Record<SpotId, string>>;

type Callbacks = {
  onStatus: (status: ExploreStatus) => void;
  onTelemetry: (telemetry: Telemetry) => void;
};

const BEST_KEY = "rb-flight-landing-best";

export function readLandingBest() {
  try {
    const stored = localStorage.getItem(BEST_KEY);
    return stored === null ? null : Number(stored) || 0;
  } catch {
    return null;
  }
}

const SCALE = 0.15;
/** Feet of altitude per world unit, as in the arcade game. */
const FT = 14;
const CRUISE = 96;
const BOOST = 150;
const APPROACH = 62;
const MAX_PITCH = 0.25;
/** Gentle settling with the gear down, so a level airliner sinks onto the runway. */
const SINK = 2.4;
const CEILING = 20;
const BOTTOM = MAIN_GEAR.bottom * SCALE;
const START_X = 150;
const CRUISE_Y = GROUND - BOTTOM - 1500 / FT;
const FINAL_FIX = RUNWAY.from - 1300;
const ATTRACT_END = 4300;
const LIMIT_FPM = 600;
const GRADES: [number, LandingGrade][] = [
  [120, "butter"],
  [260, "smooth"],
  [420, "firm"],
  [Infinity, "hard"],
];

/* The underside, relative to the pivot in airliner units: fuselage and engine nacelle. */
const BELLY = [
  [-71, 8],
  [-30, 9],
  [10, 9],
  [17, 23],
  [50, 9],
  [92, 8],
  [117, 6],
];

type Spark = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  hot: boolean;
};
type Car = { x: number; lane: number; v: number; from: number; to: number };
type Chunk = { canvas: HTMLCanvasElement; blinkers: Blinker[] };

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const SANS = '"LXGW WenKai TC CJK", "Space Grotesk", system-ui, sans-serif';
const MONO = '"Space Mono", ui-monospace, monospace';

export function createExploreFlight(canvas: HTMLCanvasElement, cb: Callbacks) {
  const ctx = canvas.getContext("2d")!;
  let dpr = 1;
  let scale = 1;
  let width = 400;
  let layerK = 0;
  let sky: HTMLCanvasElement | null = null;
  let layers: Layer[] = [];
  const chunks = new Map<number, Chunk>();
  let labels: SpotLabels = {};

  let phase: ExplorePhase = "idle";
  let best = readLandingBest();
  let newBest = false;
  let landing: Landing | null = null;
  let cause: CrashCause | null = null;
  let overAt = 0;
  let visible = false;
  let reduced = false;
  let raf = 0;
  let last = 0;
  let clock = 0;

  let x = START_X;
  let y = CRUISE_Y;
  let vy = 0;
  let angle = 0;
  let speed = CRUISE;
  let facing = 1;
  let flip = 1;
  let gear = 0;
  let gearLocked = false;
  let camX = 0;
  let lead = 0.32;
  let flown = 0;
  let crashT = 0;
  let shake = 0;
  let flash = 0;
  let sparks: Spark[] = [];
  const visited = new Set<SpotId>();
  const held: Record<Control, boolean> = {
    up: false,
    down: false,
    left: false,
    right: false,
  };
  let pointer: { fx: number; fy: number } | null = null;

  const cars: Car[] = ROADS.flatMap(({ from, to }) =>
    Array.from({ length: Math.floor((to - from) / 30) }, (_, i) => ({
      from,
      to,
      x: from + Math.random() * (to - from),
      lane: i % 2,
      v: i % 2 ? 20 + Math.random() * 18 : -(16 + Math.random() * 18),
    })),
  );

  const altitude = () => (GROUND - BOTTOM - y) * FT;

  /* ── camera and sizing ──────────────────────────── */

  const follow = (dt: number, snap = false) => {
    const target = flip >= 0 ? 0.32 : 0.68;
    lead = snap ? target : lead + (target - lead) * Math.min(1, dt * 1.4);
    camX = clamp(x - lead * width, 0, Math.max(0, WORLD_W - width));
  };

  const chunk = (i: number) => {
    let c = chunks.get(i);
    if (!c) {
      c = paintChunk(i, layerK);
      chunks.set(i, c);
    }
    return c;
  };

  const lastChunk = Math.floor((WORLD_W - 1) / CHUNK);

  /** Paints the next strip ahead before it is needed and forgets those left far behind. */
  const prefetch = () => {
    const first = Math.floor(camX / CHUNK);
    const end = Math.floor((camX + width) / CHUNK);
    const ahead = flip >= 0 ? end + 1 : first - 1;
    if (ahead >= 0 && ahead <= lastChunk && !chunks.has(ahead)) chunk(ahead);
    for (const i of chunks.keys()) {
      if (i < first - 2 || i > end + 2) chunks.delete(i);
    }
  };

  const resize = () => {
    const box = canvas.getBoundingClientRect();
    if (!box.width || !box.height) return;
    dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    canvas.width = Math.round(box.width * dpr);
    canvas.height = Math.round(box.height * dpr);
    scale = box.height / WORLD_H;
    width = box.width / scale;
    const k = Math.min(scale * dpr, 2.6);
    if (Math.abs(k - layerK) / k > 0.08 || !layers.length) {
      layerK = k;
      layers = backdropLayers(k);
      chunks.clear();
    }
    sky = skyLayer(width, k);
    follow(0, true);
    draw();
  };
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);

  /* ── sound ──────────────────────────────────────── */

  const sfx = {
    spot: () => blip(1175, 0.14, 0.03),
    gear: () => noiseHit("lowpass", 240, 0.8, 0.16, 0.16),
    touchdown: (fpm: number) => {
      noiseHit("lowpass", 160 + fpm * 0.4, 0.7, 0.22, 0.18 + fpm / 1600);
      blip(120, 0.16, 0.12);
    },
    crash: () => {
      noiseHit("lowpass", 420, 0.7, 0.45, 0.55);
      blip(90, 0.3, 0.35);
    },
    splash: () => {
      noiseHit("highpass", 1400, 0.6, 0.4, 0.3);
      noiseHit("lowpass", 300, 0.7, 0.4, 0.4);
    },
    chime: () => {
      const t0 = audioContext().currentTime;
      blip(1046.5, 0.9, 0.09, t0);
      blip(784, 1.1, 0.09, t0 + 0.32);
    },
  };

  /* ── state changes ──────────────────────────────── */

  const report = () => cb.onStatus({ phase, landing, cause, best, newBest });

  const setPhase = (next: ExplorePhase) => {
    phase = next;
    report();
    wake();
  };

  const place = (px: number) => {
    x = px;
    y = CRUISE_Y;
    vy = 0;
    angle = 0;
    speed = CRUISE;
    facing = 1;
    flip = 1;
    gear = 0;
    gearLocked = false;
    crashT = 0;
    sparks = [];
    follow(0, true);
  };

  /** Takes off from the start of the route over Shinjuku. */
  const start = () => {
    place(START_X);
    visited.clear();
    flown = 0;
    landing = null;
    cause = null;
    newBest = false;
    audioContext();
    setPhase("playing");
  };

  /** After a crash: back at cruise height, just before the last landmark passed. */
  const respawn = () => {
    const passed = SPOTS.filter((s) => s.x < x);
    const from =
      x > FINAL_FIX
        ? FINAL_FIX
        : Math.max(START_X, (passed.at(-1)?.x ?? START_X) - 160);
    place(from);
    cause = null;
    audioContext();
    setPhase("playing");
  };

  const crash = (why: CrashCause, at: { x: number; y: number }) => {
    phase = "crashed";
    cause = why;
    crashT = 0;
    shake = 0.35;
    flash = why === "water" ? 0.35 : 0.75;
    vy = Math.max(Math.min(vy, -30), -80);
    if (why === "water") sfx.splash();
    else sfx.crash();
    for (let i = 0; i < 26; i++) {
      const a = Math.PI + Math.random() * Math.PI;
      const v = 30 + Math.random() * 80;
      sparks.push({
        x: at.x,
        y: at.y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v - 20,
        life: 0.5 + Math.random() * 0.5,
        hot: why !== "water",
      });
    }
    report();
  };

  const touchdown = (fpm: number) => {
    phase = "rollout";
    const grade = GRADES.find(([limit]) => fpm < limit)![1];
    landing = { fpm, grade, seconds: Math.round(flown) };
    y = GROUND - BOTTOM;
    vy = 0;
    sfx.touchdown(fpm);
    report();
  };

  const finishLanding = () => {
    phase = "over";
    overAt = performance.now();
    if (landing && (best === null || landing.fpm < best)) {
      best = landing.fpm;
      newBest = true;
      sfx.chime();
      try {
        localStorage.setItem(BEST_KEY, String(best));
      } catch {
        /* storage unavailable */
      }
    }
    report();
  };

  const pause = () => {
    if (phase === "playing") setPhase("paused");
  };

  const release = () => {
    held.up = held.down = held.left = held.right = false;
    pointer = null;
  };

  const resume = () => {
    if (phase !== "paused" || !visible || document.hidden) return;
    release();
    setPhase("playing");
  };

  /* ── simulation ─────────────────────────────────── */

  /** The lowest point of the airliner: its wheels with the gear down, else its belly. */
  const lowest = () => {
    const sin = Math.sin(angle);
    const cos = Math.cos(angle);
    const side = flip >= 0 ? 1 : -1;
    const points =
      gear > 0.85
        ? [
            [MAIN_GEAR.x - PIVOT, gearReach(MAIN_GEAR, gear)],
            [NOSE_GEAR.x - PIVOT, gearReach(NOSE_GEAR, gear)],
          ]
        : BELLY;
    let low = { x, y: -Infinity };
    for (const [lx, ly] of points) {
      const py = y + (lx * sin + ly * cos) * SCALE;
      if (py > low.y) {
        low = { x: x + side * (lx * cos - ly * sin) * SCALE, y: py };
      }
    }
    return low;
  };

  const contact = () => {
    const low = lowest();
    if (low.y < GROUND) return;
    const fpm = Math.round(Math.max(0, vy) * 60);
    const water = groundAt(x) === "water";
    const onRunway = x >= RUNWAY.from && x <= RUNWAY.to - 50;
    if (water) crash("water", low);
    else if (gear < 0.85) crash(onRunway ? "gear" : "terrain", low);
    else if (!onRunway) crash("terrain", low);
    else if (fpm >= LIMIT_FPM || angle > 0.06 || speed > 110)
      crash("hard", low);
    else touchdown(fpm);
  };

  const fly = (dt: number) => {
    flown += dt;
    let pitch = (held.up ? 1 : 0) - (held.down ? 1 : 0);
    let want = held.left === held.right ? 0 : held.right ? 1 : -1;
    let boost = want === facing;
    if (pointer) {
      const dx = camX + pointer.fx * width - x;
      pitch = clamp((y - pointer.fy * WORLD_H) / 20, -1, 1);
      want = Math.abs(dx) > 30 ? Math.sign(dx) : 0;
      boost = dx * facing > width * 0.34;
    }
    if (want === -facing) facing = want;

    const target =
      gear > 0.5 ? (boost ? CRUISE : APPROACH) : boost ? BOOST : CRUISE;
    speed += (target - speed) * Math.min(1, dt * 0.9);
    angle += (-pitch * MAX_PITCH - angle) * Math.min(1, dt * 3);
    vy = Math.sin(angle) * speed + gear * SINK;
    y += vy * dt;
    if (y < CEILING) {
      y = CEILING;
      vy = Math.max(vy, 0);
    }
    flip += clamp(facing - flip, -dt * 2.6, dt * 2.6);
    x += speed * flip * dt;
    if (x < 60 || x > WORLD_W - 60) {
      x = clamp(x, 60, WORLD_W - 60);
      facing = x < WORLD_W / 2 ? 1 : -1;
    }

    /* the gear comes down by itself low over the ground and goes up in the climb */
    const alt = altitude();
    const down = alt < 700 || (alt <= 1000 && gear > 0.5);
    gear = clamp(gear + (down ? dt : -dt) * 1.3, 0, 1);
    if (gear === 1 && !gearLocked) sfx.gear();
    gearLocked = gear === 1;

    for (const s of SPOTS) {
      if (!visited.has(s.id) && Math.abs(s.x - x) < 24) {
        visited.add(s.id);
        sfx.spot();
      }
    }
    contact();
  };

  const rollOut = (dt: number) => {
    speed = Math.max(0, speed - 24 * dt);
    angle += -angle * Math.min(1, dt * 5);
    x += speed * flip * dt;
    if (speed === 0) finishLanding();
  };

  const settle = (dt: number) => {
    crashT += dt;
    if (!cause) return;
    speed *= Math.max(0, 1 - dt * 3.2);
    vy = Math.min(vy + 560 * dt, 270);
    const rest = GROUND - 2;
    y = Math.min(y + vy * dt, rest);
    const grounded = y >= rest;
    if (grounded) vy = 0;
    angle +=
      ((grounded ? 0.1 : 0.8) - angle) * Math.min(1, dt * (grounded ? 8 : 3.5));
    x += speed * flip * dt;
    if (phase === "crashed" && crashT > 0.95) {
      phase = "over";
      overAt = performance.now();
      report();
    }
  };

  const attract = (dt: number) => {
    speed = 70;
    x += speed * dt;
    if (x > ATTRACT_END) x = START_X;
    const target = CRUISE_Y + Math.sin(clock * 0.9) * 5;
    const prev = y;
    y += (target - y) * Math.min(1, dt * 1.5);
    vy = (y - prev) / Math.max(dt, 1e-3);
    angle += (Math.atan2(vy, speed * 2) - angle) * Math.min(1, dt * 4);
  };

  const step = (dt: number) => {
    clock += dt;
    if (phase === "paused") return;
    for (const car of cars) {
      car.x += car.v * dt;
      if (car.x < car.from) car.x += car.to - car.from;
      else if (car.x > car.to) car.x -= car.to - car.from;
    }
    if (phase === "idle") attract(dt);
    else if (phase === "playing") fly(dt);
    else if (phase === "rollout") rollOut(dt);
    else settle(dt);
    follow(dt);

    for (const s of sparks) {
      s.vy += 220 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.life -= dt;
    }
    sparks = sparks.filter((s) => s.life > 0);
    shake = Math.max(0, shake - dt);
    flash = Math.max(0, flash - dt * 3);

    cb.onTelemetry({
      alt: Math.max(0, Math.round(altitude() / 10) * 10),
      gs: Math.round(speed * 2.5),
      pitch: (-angle * 180) / Math.PI,
    });
  };

  /* ── drawing ────────────────────────────────────── */

  const drawLayer = (layer: Layer) => {
    const offset = (camX * layer.factor) % layer.width;
    for (let lx = -offset; lx < width; lx += layer.width) {
      ctx.drawImage(layer.canvas, lx, 0, layer.width, WORLD_H);
    }
    for (const b of layer.blinkers) {
      let bx = b.x - offset;
      if (bx < -3) bx += layer.width;
      if (bx <= width + 3) drawBlinker(ctx, b, bx, clock);
    }
  };

  const haze = (top: number, alpha: number) => {
    const g = ctx.createLinearGradient(0, top, 0, WORLD_H);
    g.addColorStop(0, "rgba(60, 80, 140, 0)");
    g.addColorStop(1, `rgba(70, 90, 150, ${alpha})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, top, width, WORLD_H - top);
  };

  const onScreen = (wx: number, margin: number) =>
    wx > camX - margin && wx < camX + width + margin;

  const drawCars = () => {
    for (const car of cars) {
      if (!onScreen(car.x, 12)) continue;
      const yy = GROUND + 2.8 + car.lane * 4.6;
      const tail = car.lane === 1;
      ctx.fillStyle = tail
        ? "rgba(255, 90, 90, 0.85)"
        : "rgba(255, 246, 214, 0.9)";
      ctx.fillRect(car.x, yy, 2.6, 0.7);
      ctx.fillStyle = tail
        ? "rgba(255, 90, 90, 0.18)"
        : "rgba(255, 246, 214, 0.18)";
      ctx.fillRect(car.v > 0 ? car.x - 8 : car.x + 2.6, yy, 8, 0.7);
    }
  };

  const light = (lx: number, ly: number, color: string, r: number) => {
    const g = ctx.createRadialGradient(lx, ly, 0, lx, ly, r * 4);
    g.addColorStop(0, color);
    g.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = g;
    ctx.fillRect(lx - r * 4, ly - r * 4, r * 8, r * 8);
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(lx, ly, r * 0.45, 0, Math.PI * 2);
    ctx.fill();
  };

  /** The approach lights' running "rabbit" and the PAPI beside the touchdown zone. */
  const drawApproach = () => {
    if (!onScreen(ALS.from, 40) && !onScreen(PAPI_X, 40)) return;
    const bars = Math.floor((ALS.to - ALS.from) / ALS.step);
    const run = Math.floor(((clock * 2) % 1) * bars);
    light(
      ALS.from + run * ALS.step,
      GROUND - 1.6,
      "rgba(235, 245, 255, 0.85)",
      1.2,
    );

    const dx = AIM - x;
    const ratio = dx > 30 ? (GROUND - BOTTOM - y) / (dx * GLIDE) : 1;
    const whites =
      ratio > 1.3 ? 4 : ratio > 1.1 ? 3 : ratio > 0.9 ? 2 : ratio > 0.7 ? 1 : 0;
    for (let i = 0; i < 4; i++) {
      const color =
        i < whites ? "rgba(255, 252, 240, 0.9)" : "rgba(255, 70, 70, 0.9)";
      light(PAPI_X + i * 2.6, GROUND - 1.2, color, 0.8);
    }
  };

  /* Landmark names over the city; the idle screen leaves them to its own overlay. */
  const drawLabels = () => {
    if (phase === "idle") return;
    const size = clamp(9.5 / scale, 5.5, 8.5);
    const nameFont = `600 ${size}px ${SANS}`;
    const metreFont = `700 ${size * 0.82}px ${MONO}`;
    ctx.textBaseline = "alphabetic";
    ctx.textAlign = "left";
    for (const s of SPOTS) {
      const name = labels[s.id];
      if (!name || !onScreen(s.x, 90)) continue;
      const ly = Math.max(24 + size, s.top - 8);
      ctx.strokeStyle = "rgba(148, 197, 255, 0.4)";
      ctx.lineWidth = 0.3;
      ctx.beginPath();
      ctx.moveTo(s.x, s.top - 1.5);
      ctx.lineTo(s.x, ly + size * 0.35);
      ctx.stroke();
      ctx.font = nameFont;
      const nw = ctx.measureText(name).width;
      const metres = s.m ? `${s.m} m` : "";
      ctx.font = metreFont;
      const mw = metres ? ctx.measureText(metres).width + size * 0.45 : 0;
      const pad = size * 0.45;
      const left = clamp(
        s.x - (nw + mw) / 2,
        camX + pad + 3,
        camX + width - nw - mw - pad - 3,
      );
      ctx.fillStyle = "rgba(2, 10, 22, 0.66)";
      ctx.beginPath();
      ctx.roundRect(
        left - pad,
        ly - size * 1.02,
        nw + mw + pad * 2,
        size * 1.4,
        size * 0.35,
      );
      ctx.fill();
      ctx.fillStyle = visited.has(s.id) ? "#e6f0fb" : "#b9cbe0";
      ctx.font = nameFont;
      ctx.fillText(name, left, ly);
      if (metres) {
        ctx.fillStyle = "#fcd34d";
        ctx.font = metreFont;
        ctx.fillText(metres, left + nw + pad, ly);
      }
    }
  };

  const drawPlane = () => {
    ctx.save();
    ctx.translate(x, y);
    const side = flip >= 0 ? 1 : -1;
    ctx.scale(Math.abs(flip) < 0.12 ? side * 0.12 : flip, 1);
    ctx.rotate(angle);
    ctx.scale(SCALE, SCALE);
    ctx.translate(-PIVOT, 0);
    drawAirliner(ctx, { clock, lights: !cause, gear });
    ctx.restore();
  };

  /** Route strip along the top: landmarks passed, the airliner, distance to Haneda. */
  const drawRoute = () => {
    const size = clamp(8.5 / scale, 4.6, 7);
    ctx.font = `700 ${size}px ${MONO}`;
    const nm = (Math.abs(AIM - x) * METRES_PER_UNIT) / 1852;
    const text = `RJTT ${nm.toFixed(1)} NM`;
    const x0 = 10;
    const x1 = width - ctx.measureText(text).width - 16;
    const yy = 9;
    const map = (wx: number) =>
      x0 + (clamp(wx, 0, RUNWAY.to) / RUNWAY.to) * (x1 - x0);
    ctx.lineWidth = 0.6;
    ctx.strokeStyle = "rgba(148, 197, 255, 0.22)";
    ctx.beginPath();
    ctx.moveTo(x0, yy);
    ctx.lineTo(x1, yy);
    ctx.stroke();
    ctx.fillStyle = "rgba(230, 240, 251, 0.85)";
    ctx.fillRect(
      map(RUNWAY.from),
      yy - 0.7,
      map(RUNWAY.to) - map(RUNWAY.from),
      1.4,
    );
    for (const s of SPOTS) {
      ctx.fillStyle = visited.has(s.id)
        ? "#fcd34d"
        : "rgba(143, 163, 191, 0.55)";
      ctx.beginPath();
      ctx.arc(map(s.x), yy, 0.9, 0, Math.PI * 2);
      ctx.fill();
    }
    const px = map(x);
    const f = flip >= 0 ? 1 : -1;
    ctx.fillStyle = "#7dd3fc";
    ctx.beginPath();
    ctx.moveTo(px + 2.6 * f, yy);
    ctx.lineTo(px - 1.8 * f, yy - 2);
    ctx.lineTo(px - 1.8 * f, yy + 2);
    ctx.fill();
    ctx.fillStyle = "#8fa3bf";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(text, x1 + 6, yy + 0.4);

    /* ground proximity warning, quiet on the approach to the runway */
    const final = gear > 0.85 && x > ALS.from - 600 && x < RUNWAY.to;
    if (phase === "playing" && altitude() < 350 && vy > 1 && !final) {
      if (clock % 0.8 < 0.5) {
        ctx.font = `700 ${clamp(12 / scale, 8, 11)}px ${MONO}`;
        ctx.textAlign = "center";
        ctx.fillStyle = "rgba(2, 10, 22, 0.6)";
        ctx.fillText("PULL UP", width / 2 + 0.6, 36.6);
        ctx.fillStyle = "#ff6b6b";
        ctx.fillText("PULL UP", width / 2, 36);
      }
    }
  };

  const draw = () => {
    if (!sky || !layers.length) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const k = scale * dpr;
    const jitter = shake > 0 ? shake * 8 : 0;
    ctx.setTransform(
      k,
      0,
      0,
      k,
      (Math.random() - 0.5) * jitter * k,
      (Math.random() - 0.5) * jitter * k,
    );

    ctx.drawImage(sky, 0, 0, width, WORLD_H);
    drawLayer(layers[0]);
    haze(110, 0.2);
    drawLayer(layers[1]);
    haze(150, 0.16);

    ctx.save();
    ctx.translate(-camX, 0);
    const first = Math.max(0, Math.floor(camX / CHUNK));
    const end = Math.min(lastChunk, Math.floor((camX + width) / CHUNK));
    for (let i = first; i <= end; i++) {
      ctx.drawImage(chunk(i).canvas, i * CHUNK, 0, CHUNK + 2, WORLD_H);
    }
    for (let i = first; i <= end; i++) {
      for (const b of chunk(i).blinkers) {
        if (onScreen(b.x, 3)) drawBlinker(ctx, b, b.x, clock);
      }
    }
    drawCars();
    drawApproach();
    drawLabels();
    drawPlane();
    for (const s of sparks) {
      ctx.globalAlpha = Math.min(1, s.life * 2);
      ctx.fillStyle = s.hot
        ? s.life > 0.5
          ? "#fff3c4"
          : "#fcd34d"
        : s.life > 0.5
          ? "#e0f2ff"
          : "#7dd3fc";
      ctx.fillRect(s.x - 0.7, s.y - 0.7, 1.4, 1.4);
    }
    ctx.globalAlpha = 1;
    ctx.restore();

    drawRoute();
    if (flash > 0) {
      ctx.fillStyle = `rgba(255, 244, 220, ${flash * 0.4})`;
      ctx.fillRect(0, 0, width, WORLD_H);
    }
  };

  /* ── loop ───────────────────────────────────────── */

  const frame = (now: number) => {
    raf = 0;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    step(dt);
    draw();
    prefetch();
    if (running()) raf = requestAnimationFrame(frame);
  };

  const running = () =>
    visible &&
    !document.hidden &&
    phase !== "paused" &&
    (!reduced ||
      phase === "playing" ||
      phase === "crashed" ||
      phase === "rollout");

  function wake() {
    if (running() && !raf) {
      last = performance.now();
      raf = requestAnimationFrame(frame);
    } else if (!running()) {
      cancelAnimationFrame(raf);
      raf = 0;
      draw();
    }
  }

  const onVisibility = () => {
    if (document.hidden) pause();
    wake();
  };
  document.addEventListener("visibilitychange", onVisibility);

  /** Start, resume, or try again: whatever the main button would do now. */
  const press = () => {
    if (phase === "idle") start();
    else if (phase === "paused") resume();
    else if (phase === "over" && performance.now() - overAt > 450) {
      if (landing) start();
      else respawn();
    }
  };

  return {
    kind: "explore" as const,
    start,
    respawn,
    press,
    pause,
    resume,
    /** Holds or lets go of one of the four flight controls. */
    setControl(control: Control, on: boolean) {
      held[control] = on;
    },
    /** Steers toward a point given as fractions of the canvas box; null lets go. */
    steer(at: { fx: number; fy: number } | null) {
      pointer = at;
    },
    release,
    setLabels(next: SpotLabels) {
      labels = next;
      if (!raf) draw();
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
      cancelAnimationFrame(raf);
      observer.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
    },
  };
}

export type ExploreFlight = ReturnType<typeof createExploreFlight>;
