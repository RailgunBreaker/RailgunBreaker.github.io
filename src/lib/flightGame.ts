/*
 * One-button flight game over Tokyo at night: tap or press Space to climb between
 * skyscrapers and storm clouds. Draws to a canvas in world units (WORLD_H tall) and
 * reports altitude, ground speed and pitch every frame.
 */
import { audioContext, blip, noiseHit } from "./audio";
import {
  cloudSprite,
  farLayer,
  midLayer,
  nearLayer,
  skyLayer,
  towerSprite,
  WORLD_H,
  type Blinker,
  type Layer,
} from "./tokyoSkyline";

export type FlightPhase = "idle" | "playing" | "crashed" | "over" | "paused";
export type FlightStatus = {
  phase: FlightPhase;
  score: number;
  best: number;
  newBest: boolean;
};
export type Telemetry = { alt: number; gs: number; pitch: number };

type Callbacks = {
  onStatus: (status: FlightStatus) => void;
  onTelemetry: (telemetry: Telemetry) => void;
};

const BEST_KEY = "rb-flight-best";

export function readFlightBest() {
  try {
    return Number(localStorage.getItem(BEST_KEY)) || 0;
  } catch {
    return 0;
  }
}

type Obstacle = {
  x: number;
  w: number;
  cw: number;
  gapTop: number;
  gapBottom: number;
  tower: { canvas: HTMLCanvasElement; pad: number };
  cloud: { canvas: HTMLCanvasElement; pad: number };
  passed: boolean;
  beacon: number;
  flashAt: number;
  bolt: [number, number][];
};

type Spark = { x: number; y: number; vx: number; vy: number; life: number };

const GROUND = 192;
const GRAVITY = 560;
const FLAP = -168;
const MAX_FALL = 270;
const IDLE_SPEED = 58;
const PLANE_SCALE = 0.22;
const PIVOT = 133;

/*
 * An ANA 787-10 (B78X) in its own units, nose at x≈260: the old tile's 787-9 outline
 * with the -10's fuselage plugs, +9 behind the wing and +11 ahead of it.
 */
const BODY =
  "M6 -3 C14 -7 30 -9 46 -9 L226 -9 C242 -9 254 -5 260 0 C256 5 246 8.6 232 9 L60 9 C40 9 22 6 6 -3 Z";
const PATHS = {
  body: BODY,
  fin: "M46 -8.5 L24 -50 L11 -50 L5 -4 Z",
  finTip: "M24 -50 L11 -50 L9.4 -38 L28 -42 Z",
  stab: "M48 -1 L18 -4.5 L12 -3.5 L40 1.5 Z",
  wing: "M173 5 L129 7 L89 25 C93 27.4 101 27.2 106 25.2 Z",
  pylon: "M149 8 L164 8 L161.5 12.6 L145 12.6 Z",
  engine:
    "M167 11 C173.4 11 174 23 167 23 L137 21.6 L132 19.6 L132 14.4 L137 12.4 Z",
  cockpit: "M241 -5.8 L249.5 -5.6 L253 -3 L242 -3.2 Z",
  beam: "M159 6 L580 -30 L580 90 Z",
};
type Shapes = Record<keyof typeof PATHS, Path2D>;
let shapes: Shapes | null = null;
const plane = () =>
  (shapes ??= Object.fromEntries(
    Object.entries(PATHS).map(([k, d]) => [k, new Path2D(d)]),
  ) as Shapes);

/* Fuselage hit circles relative to the pivot, before scaling: forgiving on the fin and wing. */
const HITBOX = [
  [-71, 1, 10],
  [-30, 1, 11],
  [10, 1, 11],
  [50, 1, 11],
  [92, 0, 10],
  [117, -1, 7],
];

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

export function createFlightGame(canvas: HTMLCanvasElement, cb: Callbacks) {
  const ctx = canvas.getContext("2d")!;
  let dpr = 1;
  let scale = 1;
  let width = 400;
  let layerK = 0;
  let sky: HTMLCanvasElement | null = null;
  let layers: Layer[] = [];

  let phase: FlightPhase = "idle";
  let best = readFlightBest();
  let newBest = false;
  let overAt = 0;
  let visible = false;
  let reduced = false;
  let raf = 0;
  let last = 0;
  let clock = 0;

  let y = 96;
  let vy = 0;
  let angle = 0;
  let speed = IDLE_SPEED;
  let scroll = 0;
  let score = 0;
  let toNext = 0;
  let lastGap = 100;
  let crashT = 0;
  let shake = 0;
  let flash = 0;
  let obstacles: Obstacle[] = [];
  let sparks: Spark[] = [];
  const cars = Array.from({ length: 16 }, (_, i) => ({
    x: Math.random() * 600,
    lane: i % 2,
    v: i % 2 ? 40 + Math.random() * 30 : -(30 + Math.random() * 30),
  }));

  const planeX = () => clamp(width * 0.3, 80, 120);

  /* ── sizing ─────────────────────────────────────── */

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
      layers = [farLayer(k), midLayer(k), nearLayer(k)];
    }
    sky = skyLayer(width, k);
    draw();
  };
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);

  /* ── sound ──────────────────────────────────────── */

  const sfx = {
    point: () => blip(1320, 0.07, 0.05),
    crash: () => {
      noiseHit("lowpass", 420, 0.7, 0.45, 0.55);
      blip(90, 0.3, 0.35);
    },
    chime: () => {
      const t0 = audioContext().currentTime;
      blip(1046.5, 0.9, 0.09, t0);
      blip(784, 1.1, 0.09, t0 + 0.32);
    },
  };

  /* ── obstacles ──────────────────────────────────── */

  const spawn = () => {
    const gap = Math.max(60, 82 - score * 0.8);
    const lo = gap / 2 + 16;
    const hi = GROUND - gap / 2 - 14;
    const center = clamp(lastGap + (Math.random() - 0.5) * 120, lo, hi);
    lastGap = center;
    const w = 28 + Math.random() * 10;
    const cw = w + 10 + Math.random() * 8;
    const gapTop = center - gap / 2;
    const gapBottom = center + gap / 2;
    const k = Math.min(scale * dpr, 2.6);
    const seed = Math.floor(Math.random() * 1e9);
    obstacles.push({
      x: width + cw,
      w,
      cw,
      gapTop,
      gapBottom,
      tower: towerSprite(w, WORLD_H - gapBottom, k, seed),
      cloud: cloudSprite(cw, gapTop, k, seed + 1),
      passed: false,
      beacon: Math.random(),
      flashAt: clock + 1 + Math.random() * 4,
      bolt: [],
    });
  };

  const hitPoints = () => {
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const x = planeX();
    return HITBOX.map(([lx, ly, r]) => {
      const px = lx * PLANE_SCALE;
      const py = ly * PLANE_SCALE;
      return {
        x: x + px * cos - py * sin,
        y: y + px * sin + py * cos,
        r: r * PLANE_SCALE,
      };
    });
  };

  const hitsRect = (
    p: { x: number; y: number; r: number },
    x0: number,
    y0: number,
    x1: number,
    y1: number,
  ) => {
    const dx = p.x - clamp(p.x, x0, x1);
    const dy = p.y - clamp(p.y, y0, y1);
    return dx * dx + dy * dy < p.r * p.r;
  };

  const collides = () => {
    const points = hitPoints();
    if (points.some((p) => p.y + p.r > GROUND)) return points[2];
    for (const o of obstacles) {
      for (const p of points) {
        if (
          hitsRect(p, o.x - o.w / 2, o.gapBottom + 2.5, o.x + o.w / 2, WORLD_H)
        )
          return p;
        if (
          hitsRect(
            p,
            o.x - o.cw / 2 + 3,
            -50,
            o.x + o.cw / 2 - 3,
            o.gapTop - 1.5,
          )
        )
          return p;
      }
    }
    return null;
  };

  /* ── state changes ──────────────────────────────── */

  const report = () => cb.onStatus({ phase, score, best, newBest });

  const setPhase = (next: FlightPhase) => {
    phase = next;
    report();
    wake();
  };

  const start = () => {
    obstacles = [];
    sparks = [];
    score = 0;
    newBest = false;
    toNext = 0;
    if (phase === "over") {
      y = 96;
      angle = 0;
    }
    lastGap = y;
    speed = 88;
    vy = FLAP;
    crashT = 0;
    audioContext();
    setPhase("playing");
  };

  const finish = () => {
    phase = "over";
    overAt = performance.now();
    if (score > best) {
      best = score;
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

  const flap = () => {
    if (phase === "playing") vy = FLAP;
  };

  const crash = (at: { x: number; y: number }) => {
    phase = "crashed";
    crashT = 0;
    shake = 0.35;
    flash = 0.75;
    vy = Math.max(Math.min(vy, -40), -90);
    sfx.crash();
    for (let i = 0; i < 26; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = 30 + Math.random() * 90;
      sparks.push({
        x: at.x,
        y: at.y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v - 30,
        life: 0.5 + Math.random() * 0.5,
      });
    }
    report();
  };

  const pause = () => {
    if (phase === "playing") setPhase("paused");
  };

  const resume = () => {
    if (phase !== "paused" || !visible || document.hidden) return;
    vy = Math.min(vy, 0) * 0.3;
    setPhase("playing");
  };

  /* ── simulation ─────────────────────────────────── */

  const step = (dt: number) => {
    clock += dt;
    if (phase === "paused") return;
    if (phase === "idle") {
      const target = 96 + Math.sin(clock * 0.9) * 7;
      speed += (IDLE_SPEED - speed) * Math.min(1, dt * 2);
      const prev = y;
      y += (target - y) * Math.min(1, dt * 1.5);
      vy = (y - prev) / Math.max(dt, 1e-3);
      angle += (Math.atan2(vy, speed * 2) - angle) * Math.min(1, dt * 4);
    } else if (phase === "playing") {
      speed = Math.min(135, 88 + score * 1.6);
      vy = Math.min(vy + GRAVITY * dt, MAX_FALL);
      y += vy * dt;
      if (y < 8) {
        y = 8;
        vy = Math.max(vy, 0);
      }
      const target = clamp(Math.atan2(vy, speed * 1.8), -0.36, 0.42);
      angle += (target - angle) * Math.min(1, dt * 10);
    } else {
      /* crashed, and still settling behind the game-over panel: drop nose-first, then rest */
      crashT += dt;
      speed *= Math.max(0, 1 - dt * 3.2);
      vy = Math.min(vy + GRAVITY * dt, MAX_FALL);
      y = Math.min(y + vy * dt, GROUND - 4);
      const grounded = y >= GROUND - 4;
      if (grounded) vy = 0;
      const rest = grounded ? 0.12 : 0.85;
      angle += (rest - angle) * Math.min(1, dt * (grounded ? 8 : 3.5));
      if (phase === "crashed" && crashT > 0.95) finish();
    }

    const move = speed * dt;
    scroll += move;
    for (const car of cars) {
      car.x -= move - car.v * dt;
      if (car.x < -20) car.x += width + 40;
      if (car.x > width + 20) car.x -= width + 40;
    }

    if (phase === "playing" || phase === "crashed") {
      for (const o of obstacles) o.x -= move;
      obstacles = obstacles.filter((o) => o.x + o.cw / 2 + 10 > 0);
    }

    if (phase === "playing") {
      toNext -= move;
      if (toNext <= 0) {
        spawn();
        toNext = 150 + Math.random() * 26;
      }
      for (const o of obstacles) {
        if (!o.passed && o.x + o.w / 2 < planeX() - 22) {
          o.passed = true;
          score++;
          sfx.point();
        }
      }
      const hit = collides();
      if (hit) crash(hit);
    }

    for (const s of sparks) {
      s.vy += 220 * dt;
      s.x += (s.vx - speed) * dt;
      s.y += s.vy * dt;
      s.life -= dt;
    }
    sparks = sparks.filter((s) => s.life > 0);
    shake = Math.max(0, shake - dt);
    flash = Math.max(0, flash - dt * 3);

    cb.onTelemetry({
      alt: Math.max(0, Math.round(((GROUND - 4 - y) * 14) / 10) * 10),
      gs: Math.round(speed * 2.5),
      pitch: (-angle * 180) / Math.PI,
    });
  };

  /* ── drawing ────────────────────────────────────── */

  const blinkers = (list: Blinker[], offset: number, tile: number) => {
    for (const b of list) {
      const on = (clock / b.period + b.phase) % 1 < 0.45;
      if (!on) continue;
      let x = b.x - offset;
      if (x < -3) x += tile;
      if (x > width + 3) continue;
      ctx.fillStyle = "rgba(255, 80, 80, 0.25)";
      ctx.beginPath();
      ctx.arc(x, b.y, 1.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ff5a5a";
      ctx.beginPath();
      ctx.arc(x, b.y, 0.65, 0, Math.PI * 2);
      ctx.fill();
    }
  };

  const drawLayer = (layer: Layer) => {
    const offset = (scroll * layer.factor) % layer.width;
    for (let x = -offset; x < width; x += layer.width) {
      ctx.drawImage(layer.canvas, x, 0, layer.width, WORLD_H);
    }
    blinkers(layer.blinkers, offset, layer.width);
  };

  const haze = (top: number, alpha: number) => {
    const g = ctx.createLinearGradient(0, top, 0, WORLD_H);
    g.addColorStop(0, "rgba(60, 80, 140, 0)");
    g.addColorStop(1, `rgba(70, 90, 150, ${alpha})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, top, width, WORLD_H - top);
  };

  const drawObstacle = (o: Obstacle) => {
    const { cloud, tower } = o;
    ctx.drawImage(
      cloud.canvas,
      o.x - o.cw / 2 - cloud.pad,
      0,
      o.cw + cloud.pad * 2,
      o.gapTop + cloud.pad,
    );
    if (clock > o.flashAt) {
      const t = clock - o.flashAt;
      if (!o.bolt.length) {
        let bx = o.x + (Math.random() - 0.5) * o.cw * 0.4;
        let by = o.gapTop * 0.35;
        o.bolt.push([bx, by]);
        while (by < o.gapTop - 6) {
          bx += (Math.random() - 0.5) * 7;
          by += 4 + Math.random() * 4;
          o.bolt.push([bx, Math.min(by, o.gapTop - 6)]);
        }
      }
      if (t < 0.16) {
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = 0.45 * (1 - t / 0.16);
        ctx.drawImage(
          cloud.canvas,
          o.x - o.cw / 2 - cloud.pad,
          0,
          o.cw + cloud.pad * 2,
          o.gapTop + cloud.pad,
        );
        ctx.globalAlpha = 1;
        ctx.strokeStyle = "rgba(220, 235, 255, 0.9)";
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        o.bolt.forEach(([bx, by], i) =>
          i ? ctx.lineTo(bx, by) : ctx.moveTo(bx, by),
        );
        ctx.stroke();
        ctx.globalCompositeOperation = "source-over";
      } else {
        o.flashAt = clock + 2.5 + Math.random() * 5;
        o.bolt = [];
      }
    }
    ctx.drawImage(
      tower.canvas,
      o.x - o.w / 2 - tower.pad,
      o.gapBottom - tower.pad,
      o.w + tower.pad * 2,
      WORLD_H - o.gapBottom + tower.pad,
    );
    if ((clock / 1.2 + o.beacon) % 1 < 0.5) {
      const by = o.gapBottom - tower.pad + 1;
      ctx.fillStyle = "rgba(255, 80, 80, 0.3)";
      ctx.beginPath();
      ctx.arc(o.x, by, 2.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ff6060";
      ctx.beginPath();
      ctx.arc(o.x, by, 0.95, 0, Math.PI * 2);
      ctx.fill();
    }
  };

  const drawRoad = () => {
    ctx.fillStyle = "#040b19";
    ctx.fillRect(0, GROUND, width, WORLD_H - GROUND);
    ctx.fillStyle = "rgba(148, 197, 255, 0.3)";
    ctx.fillRect(0, GROUND, width, 0.5);
    ctx.fillStyle = "rgba(252, 211, 77, 0.35)";
    for (let x = -(scroll % 14); x < width; x += 14) {
      ctx.fillRect(x, GROUND - 2.6, 0.4, 2.6);
      ctx.fillRect(x - 0.6, GROUND - 2.8, 1.6, 0.5);
    }
    for (const car of cars) {
      const yy = GROUND + 2.4 + car.lane * 3;
      ctx.fillStyle = car.lane
        ? "rgba(255, 90, 90, 0.85)"
        : "rgba(255, 246, 214, 0.9)";
      ctx.fillRect(car.x, yy, 2.6, 0.7);
      ctx.fillStyle = car.lane
        ? "rgba(255, 90, 90, 0.18)"
        : "rgba(255, 246, 214, 0.18)";
      ctx.fillRect(car.lane ? car.x - 8 : car.x + 2.6, yy, 8, 0.7);
    }
  };

  const drawPlane = () => {
    const p = plane();
    ctx.save();
    ctx.translate(planeX(), y);
    ctx.rotate(angle);
    ctx.scale(PLANE_SCALE, PLANE_SCALE);
    ctx.translate(-PIVOT, 0);

    /* landing lights cutting through the night */
    if (phase !== "crashed" && phase !== "over") {
      const beam = ctx.createLinearGradient(159, 6, 580, 30);
      beam.addColorStop(0, "rgba(255, 246, 214, 0.32)");
      beam.addColorStop(1, "rgba(255, 246, 214, 0)");
      ctx.fillStyle = beam;
      ctx.fill(p.beam);
    }

    ctx.fillStyle = "#12347a";
    ctx.fill(p.fin);
    ctx.fillStyle = "#1fa3e8";
    ctx.fill(p.finTip);
    ctx.fillStyle = "#e3e9f1";
    ctx.fill(p.stab);

    const body = ctx.createLinearGradient(0, -9, 0, 9);
    body.addColorStop(0, "#ffffff");
    body.addColorStop(0.6, "#e9eef5");
    body.addColorStop(1, "#b9c6d8");
    ctx.fillStyle = body;
    ctx.fill(p.body);
    ctx.save();
    ctx.clip(p.body);
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#12347a";
    ctx.beginPath();
    ctx.moveTo(0, 1);
    ctx.bezierCurveTo(60, 2.6, 159, 3.8, 260, 4);
    ctx.stroke();
    ctx.strokeStyle = "#1fa3e8";
    ctx.beginPath();
    ctx.moveTo(0, 3.6);
    ctx.bezierCurveTo(60, 5.2, 159, 6.4, 260, 6.6);
    ctx.stroke();
    ctx.restore();

    ctx.strokeStyle = "rgba(36, 58, 87, 0.85)";
    ctx.lineWidth = 2.6;
    ctx.setLineDash([2, 2.6]);
    ctx.beginPath();
    ctx.moveTo(56, -2.7);
    ctx.lineTo(226, -2.7);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = "#14243b";
    ctx.fill(p.cockpit);

    ctx.fillStyle = "#dfe6ef";
    ctx.fill(p.wing);
    ctx.fillStyle = "#cdd6e2";
    ctx.fill(p.pylon);
    ctx.fillStyle = "#f2f5f9";
    ctx.fill(p.engine);
    ctx.strokeStyle = "#12347a";
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(168.6, 17, 2.4, 5.9, 0, 0, Math.PI * 2);
    ctx.stroke();

    const t = clock % 1.3;
    if (t < 0.65) {
      ctx.fillStyle = "#f87171";
      ctx.beginPath();
      ctx.arc(141, -9.4, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
    if (clock % 1.9 < 0.1) {
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(5.5, -3, 3.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = "#4ade80";
    ctx.beginPath();
    ctx.arc(98, 26.6, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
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
    haze(110, 0.22);
    drawLayer(layers[1]);
    haze(150, 0.16);
    drawLayer(layers[2]);
    for (const o of obstacles) drawObstacle(o);
    drawRoad();
    drawPlane();

    for (const s of sparks) {
      ctx.globalAlpha = Math.min(1, s.life * 2);
      ctx.fillStyle = s.life > 0.5 ? "#fff3c4" : "#fcd34d";
      ctx.fillRect(s.x - 0.7, s.y - 0.7, 1.4, 1.4);
    }
    ctx.globalAlpha = 1;

    if (phase === "playing" || phase === "crashed" || phase === "paused") {
      ctx.font = '700 22px "Space Grotesk", system-ui, sans-serif';
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      ctx.fillStyle = "rgba(2, 10, 22, 0.55)";
      ctx.fillText(String(score), width / 2 + 0.8, 12.8);
      ctx.fillStyle = "#ffffff";
      ctx.fillText(String(score), width / 2, 12);
    }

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
    if (running()) raf = requestAnimationFrame(frame);
  };

  const running = () =>
    visible &&
    !document.hidden &&
    phase !== "paused" &&
    (!reduced || phase === "playing" || phase === "crashed");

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

  /** The one-button control: climb, or start / resume / retry when not flying. */
  const press = () => {
    if (phase === "playing") flap();
    else if (phase === "idle") start();
    else if (phase === "paused") resume();
    else if (phase === "over" && performance.now() - overAt > 450) start();
  };

  return {
    start,
    press,
    pause,
    resume,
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

export type FlightGame = ReturnType<typeof createFlightGame>;
