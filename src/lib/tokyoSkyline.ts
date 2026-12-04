/*
 * Tokyo at night for the flight game, drawn in world units (the scene is WORLD_H tall).
 * Each parallax layer is painted once into a cached canvas tile that repeats sideways;
 * only the blinking aviation lights are drawn per frame.
 */

export const WORLD_H = 200;

export type Ctx = CanvasRenderingContext2D;

export type Blinker = { x: number; y: number; phase: number; period: number };

/** Draws an aviation obstruction light if it is lit at `clock` seconds. */
export function drawBlinker(ctx: Ctx, b: Blinker, x: number, clock: number) {
  if ((clock / b.period + b.phase) % 1 >= 0.45) return;
  ctx.fillStyle = "rgba(255, 80, 80, 0.25)";
  ctx.beginPath();
  ctx.arc(x, b.y, 1.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#ff5a5a";
  ctx.beginPath();
  ctx.arc(x, b.y, 0.65, 0, Math.PI * 2);
  ctx.fill();
}

export type Layer = {
  canvas: HTMLCanvasElement;
  /** Tile width in world units. */
  width: number;
  /** Scroll speed relative to the foreground. */
  factor: number;
  blinkers: Blinker[];
};

export type Style = {
  base: number;
  h: [number, number];
  w: [number, number];
  body: [string, string];
  lit: number;
  windowAlpha: number;
  beacon: number;
  neon?: number;
};

/** Height caps along a layer: 0 leaves the stretch empty. */
type Cap = { from: number; to: number; max: number };

export const WINDOWS = ["#ffd98a", "#ffe9b8", "#e8f1ff", "#9fd4ff", "#ffc46b"];
export const NEON = ["#ff5fa2", "#5ff0ff", "#ffd166", "#b28dff"];

/** Deterministic PRNG (mulberry32) so the skyline survives a resize unchanged. */
export function seeded(seed: number) {
  let s = seed | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const lerp = ([a, b]: [number, number], t: number) => a + (b - a) * t;

export function surface(width: number, height: number, k: number) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.ceil(width * k));
  canvas.height = Math.max(1, Math.ceil(height * k));
  const ctx = canvas.getContext("2d")!;
  ctx.scale(k, k);
  return { canvas, ctx };
}

/** Sets a glow whose radius is in world units, whatever the canvas scale. */
export function glow(ctx: Ctx, color: string, units: number) {
  ctx.shadowColor = color;
  ctx.shadowBlur = units * ctx.getTransform().a;
}

export function noGlow(ctx: Ctx) {
  ctx.shadowColor = "transparent";
  ctx.shadowBlur = 0;
}

export function windowGrid(
  ctx: Ctx,
  rand: () => number,
  x: number,
  top: number,
  w: number,
  h: number,
  lit: number,
  alpha: number,
) {
  const cols = Math.floor((w - 1.6) / 2.6);
  const rows = Math.floor((h - 3) / 3.4);
  const ox = x + (w - cols * 2.6) / 2 + 0.65;
  for (let r = 0; r < rows; r++) {
    /* Whole floors tend to be lit or dark together. */
    const floor = rand() < 0.25 ? 0.15 : rand() < 0.15 ? 2.2 : 1;
    for (let c = 0; c < cols; c++) {
      if (rand() > lit * floor) continue;
      ctx.globalAlpha = alpha * (0.45 + rand() * 0.55);
      ctx.fillStyle = WINDOWS[Math.floor(rand() * WINDOWS.length)];
      ctx.fillRect(ox + c * 2.6, top + 3 + r * 3.4, 1.3, 1.7);
    }
  }
  ctx.globalAlpha = 1;
}

export function building(
  ctx: Ctx,
  rand: () => number,
  x: number,
  w: number,
  h: number,
  style: Style,
  blinkers: Blinker[],
) {
  const top = style.base - h;
  const g = ctx.createLinearGradient(0, top, 0, style.base);
  g.addColorStop(0, style.body[0]);
  g.addColorStop(1, style.body[1]);
  ctx.fillStyle = g;
  const roof = rand();
  ctx.beginPath();
  if (roof < 0.18 && w > 10 && h > 20) {
    /* stepped crown */
    ctx.rect(x, top + 5, w, h - 5);
    ctx.rect(x + w * 0.18, top + 2, w * 0.64, 3.2);
    ctx.rect(x + w * 0.34, top, w * 0.32, 2.2);
  } else if (roof < 0.3) {
    /* slanted roof */
    ctx.moveTo(x, style.base);
    ctx.lineTo(x, top + 3);
    ctx.lineTo(x + w, top);
    ctx.lineTo(x + w, style.base);
  } else {
    ctx.rect(x, top, w, h);
  }
  ctx.fill();
  /* rim light from the city glow */
  ctx.fillStyle = "rgba(148, 197, 255, 0.1)";
  ctx.fillRect(x, top + 2, 0.5, h - 2);
  windowGrid(ctx, rand, x, top + 2, w, h - 2, style.lit, style.windowAlpha);

  if (style.neon && rand() < style.neon && h > 10) {
    const color = NEON[Math.floor(rand() * NEON.length)];
    const vertical = rand() < 0.5;
    const sw = vertical ? 2.4 : Math.min(w - 2, 9);
    const sh = vertical ? Math.min(h - 4, 10) : 2.6;
    const sx = x + (vertical ? w - 3.2 : (w - sw) / 2);
    const sy = top + 3 + rand() * Math.max(0, h - sh - 6);
    glow(ctx, color, 4);
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.85;
    ctx.fillRect(sx, sy, sw, sh);
    noGlow(ctx);
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = "#fff";
    if (vertical) {
      for (let i = 1.5; i < sh - 1; i += 2.4)
        ctx.fillRect(sx + 0.7, sy + i, 1, 1);
    } else {
      ctx.fillRect(sx + 0.8, sy + 1, sw - 1.6, 0.6);
    }
    ctx.globalAlpha = 1;
  }

  if (h > 24 && rand() < style.beacon) {
    ctx.fillStyle = style.body[0];
    ctx.fillRect(x + w / 2 - 0.25, top - 4, 0.5, 4);
    blinkers.push({
      x: x + w / 2,
      y: top - 4.2,
      phase: rand(),
      period: 1 + rand() * 0.8,
    });
  }
}

/** Fills [0, width) with buildings; a building that crosses the end is drawn again at the start so the tile wraps. */
export function street(
  ctx: Ctx,
  rand: () => number,
  width: number,
  style: Style,
  caps: Cap[],
  blinkers: Blinker[],
) {
  let x = -4;
  while (x < width) {
    const w = lerp(style.w, rand());
    let h = lerp(style.h, Math.pow(rand(), 1.4));
    for (const cap of caps) {
      if (x + w > cap.from && x < cap.to) h = Math.min(h, cap.max);
    }
    if (h > 2) {
      const before = blinkers.length;
      const state = rand();
      building(ctx, seeded(state * 1e9), x, w, h, style, blinkers);
      if (x + w > width) {
        building(ctx, seeded(state * 1e9), x - width, w, h, style, []);
      }
      if (x < 0) {
        building(ctx, seeded(state * 1e9), x + width, w, h, style, []);
      }
      for (const b of blinkers.slice(before)) b.x = (b.x + width) % width;
    }
    x += w + rand() * 2.4;
  }
}

/* ── landmarks ─────────────────────────────────────────────── */

export function skytree(
  ctx: Ctx,
  x: number,
  base: number,
  h: number,
  blinkers: Blinker[],
) {
  const y = (f: number) => base - h * f;
  const halo = ctx.createRadialGradient(x, y(0.6), 0, x, y(0.6), 46);
  halo.addColorStop(0, "rgba(125, 211, 252, 0.16)");
  halo.addColorStop(1, "rgba(125, 211, 252, 0)");
  ctx.fillStyle = halo;
  ctx.fillRect(x - 46, y(0.6) - 46, 92, 92);

  const shaft = new Path2D();
  shaft.moveTo(x - 8, base);
  shaft.lineTo(x - 3, y(0.55));
  shaft.lineTo(x - 2.3, y(0.71));
  shaft.lineTo(x - 1.3, y(0.8));
  shaft.lineTo(x + 1.3, y(0.8));
  shaft.lineTo(x + 2.3, y(0.71));
  shaft.lineTo(x + 3, y(0.55));
  shaft.lineTo(x + 8, base);
  shaft.closePath();
  const g = ctx.createLinearGradient(0, y(0.8), 0, base);
  g.addColorStop(0, "#d9efff");
  g.addColorStop(0.5, "#8cc4f2");
  g.addColorStop(1, "#3f6fb3");
  glow(ctx, "rgba(125, 211, 252, 0.8)", 5);
  ctx.fillStyle = g;
  ctx.fill(shaft);
  noGlow(ctx);

  /* lattice */
  ctx.save();
  ctx.clip(shaft);
  ctx.strokeStyle = "rgba(20, 50, 100, 0.45)";
  ctx.lineWidth = 0.3;
  ctx.beginPath();
  for (let i = -20; i < h; i += 3) {
    ctx.moveTo(x - 10, base - i);
    ctx.lineTo(x + 10, base - i - 8);
    ctx.moveTo(x + 10, base - i);
    ctx.lineTo(x - 10, base - i - 8);
  }
  ctx.stroke();
  ctx.fillStyle = "rgba(255, 255, 255, 0.55)";
  ctx.fillRect(x - 0.35, y(0.8), 0.7, h * 0.8);
  ctx.restore();

  /* observation decks */
  glow(ctx, "rgba(220, 240, 255, 0.9)", 3);
  ctx.fillStyle = "#eef8ff";
  ctx.fillRect(x - 5.6, y(0.56) - 1, 11.2, 4.6);
  ctx.fillRect(x - 3.9, y(0.72) - 0.6, 7.8, 2.4);
  noGlow(ctx);
  ctx.fillStyle = "rgba(40, 80, 140, 0.55)";
  ctx.fillRect(x - 5.6, y(0.56) + 1.2, 11.2, 0.5);
  ctx.fillRect(x - 3.9, y(0.72) + 0.5, 7.8, 0.4);

  /* antenna */
  ctx.fillStyle = "#cfe6ff";
  ctx.fillRect(x - 0.6, y(1), 1.2, h * 0.2);
  blinkers.push({ x, y: y(1) - 0.4, phase: 0, period: 1.6 });
  blinkers.push({ x, y: y(0.88), phase: 0.5, period: 1.6 });
}

export function tokyoTower(
  ctx: Ctx,
  x: number,
  base: number,
  h: number,
  blinkers: Blinker[],
) {
  const y = (f: number) => base - h * f;
  const halo = ctx.createRadialGradient(x, y(0.45), 0, x, y(0.45), 60);
  halo.addColorStop(0, "rgba(255, 150, 70, 0.24)");
  halo.addColorStop(1, "rgba(255, 150, 70, 0)");
  ctx.fillStyle = halo;
  ctx.fillRect(x - 60, y(0.45) - 60, 120, 120);

  const tower = new Path2D();
  tower.moveTo(x - 21, base);
  tower.bezierCurveTo(x - 14, y(0.16), x - 8.6, y(0.34), x - 6.4, y(0.47));
  tower.lineTo(x - 2.7, y(0.76));
  tower.lineTo(x - 1.5, y(0.8));
  tower.lineTo(x + 1.5, y(0.8));
  tower.lineTo(x + 2.7, y(0.76));
  tower.lineTo(x + 6.4, y(0.47));
  tower.bezierCurveTo(x + 8.6, y(0.34), x + 14, y(0.16), x + 21, base);
  tower.closePath();
  /* the arch between the legs */
  tower.moveTo(x + 14.5, base);
  tower.bezierCurveTo(x + 12, y(0.1), x + 5, y(0.18), x, y(0.19));
  tower.bezierCurveTo(x - 5, y(0.18), x - 12, y(0.1), x - 14.5, base);
  tower.closePath();

  const g = ctx.createLinearGradient(0, y(0.8), 0, base);
  g.addColorStop(0, "#ffd9a0");
  g.addColorStop(0.35, "#ff9a4a");
  g.addColorStop(1, "#e0582a");
  glow(ctx, "rgba(255, 130, 50, 0.9)", 7);
  ctx.fillStyle = g;
  ctx.fill(tower, "evenodd");
  noGlow(ctx);

  ctx.save();
  ctx.clip(tower, "evenodd");
  ctx.strokeStyle = "rgba(110, 30, 8, 0.5)";
  ctx.lineWidth = 0.32;
  ctx.beginPath();
  for (let i = -30; i < h; i += 2.6) {
    ctx.moveTo(x - 24, base - i);
    ctx.lineTo(x + 24, base - i - 24);
    ctx.moveTo(x + 24, base - i);
    ctx.lineTo(x - 24, base - i - 24);
  }
  ctx.stroke();
  ctx.strokeStyle = "rgba(255, 236, 200, 0.45)";
  ctx.beginPath();
  for (let i = 4; i < h * 0.8; i += 5.5) {
    ctx.moveTo(x - 24, base - i);
    ctx.lineTo(x + 24, base - i);
  }
  ctx.stroke();
  ctx.restore();

  /* main deck and top deck */
  glow(ctx, "rgba(255, 220, 160, 0.9)", 3);
  ctx.fillStyle = "#fff0d2";
  ctx.fillRect(x - 9.4, y(0.48) - 0.6, 18.8, 4.8);
  ctx.fillRect(x - 4.4, y(0.768) - 0.4, 8.8, 2.6);
  noGlow(ctx);
  ctx.fillStyle = "rgba(150, 60, 20, 0.55)";
  ctx.fillRect(x - 9.4, y(0.48) + 1.4, 18.8, 0.5);
  ctx.fillRect(x - 4.4, y(0.768) + 0.8, 8.8, 0.4);

  /* antenna */
  const a = ctx.createLinearGradient(0, y(1), 0, y(0.8));
  a.addColorStop(0, "#fff5e6");
  a.addColorStop(1, "#ffb070");
  ctx.fillStyle = a;
  ctx.fillRect(x - 0.9, y(1), 1.8, h * 0.2);
  ctx.fillStyle = "rgba(220, 70, 30, 0.6)";
  for (let f = 0.83; f < 0.99; f += 0.045)
    ctx.fillRect(x - 0.9, y(f), 1.8, 1.1);
  blinkers.push({ x, y: y(1) - 0.4, phase: 0.2, period: 1.4 });
}

function bay(
  ctx: Ctx,
  from: number,
  to: number,
  deck: number,
  base: number,
  rand: () => number,
) {
  const water = ctx.createLinearGradient(0, deck, 0, base);
  water.addColorStop(0, "#071a36");
  water.addColorStop(1, "#04112a");
  ctx.fillStyle = water;
  ctx.fillRect(from - 10, deck + 3, to - from + 20, base - deck - 3);
  for (let i = 0; i < 70; i++) {
    ctx.globalAlpha = 0.2 + rand() * 0.4;
    ctx.fillStyle = rand() < 0.6 ? "#ffd98a" : "#e8f1ff";
    ctx.fillRect(
      from + rand() * (to - from),
      deck + 4 + rand() * (base - deck - 5),
      1 + rand() * 3,
      0.35,
    );
  }
  ctx.globalAlpha = 1;
}

export function rainbowBridge(
  ctx: Ctx,
  from: number,
  to: number,
  base: number,
  rand: () => number,
  ownWater = true,
) {
  const deck = base - 10;
  const t1 = from + (to - from) * 0.3;
  const t2 = from + (to - from) * 0.7;
  const top = deck - 38;

  /* the bay, unless the caller paints its own */
  if (ownWater) bay(ctx, from, to, deck, base, rand);

  const quad = (
    x0: number,
    y0: number,
    cx: number,
    cy: number,
    x1: number,
    y1: number,
    t: number,
  ) => ({
    x: (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * cx + t * t * x1,
    y: (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * cy + t * t * y1,
  });
  const spans: [number, number, number, number, number, number][] = [
    [from, deck - 3, (from + t1) / 2, deck - 6, t1, top + 2],
    [t1, top + 2, (t1 + t2) / 2, deck + 18, t2, top + 2],
    [t2, top + 2, (t2 + to) / 2, deck - 6, to, deck - 3],
  ];

  /* suspenders */
  ctx.strokeStyle = "rgba(230, 240, 255, 0.22)";
  ctx.lineWidth = 0.25;
  ctx.beginPath();
  for (const s of spans) {
    for (let t = 0.04; t < 1; t += 0.05) {
      const p = quad(...s, t);
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x, deck);
    }
  }
  ctx.stroke();

  /* main cables with their lights */
  ctx.strokeStyle = "rgba(235, 243, 255, 0.75)";
  ctx.lineWidth = 0.45;
  ctx.beginPath();
  for (const [x0, y0, cx, cy, x1, y1] of spans) {
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo(cx, cy, x1, y1);
  }
  ctx.stroke();
  glow(ctx, "rgba(255, 255, 255, 0.9)", 2);
  ctx.fillStyle = "#ffffff";
  for (const s of spans) {
    for (let t = 0; t <= 1; t += 0.04) {
      const p = quad(...s, t);
      ctx.beginPath();
      ctx.arc(p.x, p.y, 0.45, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  noGlow(ctx);

  /* towers */
  for (const tx of [t1, t2]) {
    glow(ctx, "rgba(220, 235, 255, 0.7)", 3);
    ctx.fillStyle = "#e9f0fb";
    ctx.fillRect(tx - 3.6, top, 1.6, deck - top + 8);
    ctx.fillRect(tx + 2, top, 1.6, deck - top + 8);
    noGlow(ctx);
    ctx.fillStyle = "#c8d6ea";
    for (const f of [0, 0.32, 0.7])
      ctx.fillRect(tx - 3.6, top + (deck - top) * f, 7.2, 1.3);
  }

  /* double deck */
  ctx.fillStyle = "#0c1d3a";
  ctx.fillRect(from - 10, deck, to - from + 20, 3.4);
  ctx.fillStyle = "rgba(255, 217, 138, 0.85)";
  for (let x = from - 8; x < to + 10; x += 2.6) {
    ctx.fillRect(x, deck - 0.3, 0.6, 0.6);
    ctx.fillRect(x + 1.3, deck + 2.6, 0.5, 0.5);
  }
}

export function cocoonTower(ctx: Ctx, x: number, base: number, h: number) {
  const y = (f: number) => base - h * f;
  const p = new Path2D();
  p.moveTo(x - 4.2, base);
  p.bezierCurveTo(x - 7.5, y(0.35), x - 6, y(0.8), x, y(1));
  p.bezierCurveTo(x + 6, y(0.8), x + 7.5, y(0.35), x + 4.2, base);
  p.closePath();
  const g = ctx.createLinearGradient(0, y(1), 0, base);
  g.addColorStop(0, "#2d5089");
  g.addColorStop(1, "#122a52");
  ctx.fillStyle = g;
  ctx.fill(p);
  ctx.save();
  ctx.clip(p);
  ctx.strokeStyle = "rgba(200, 225, 255, 0.4)";
  ctx.lineWidth = 0.35;
  ctx.beginPath();
  for (const s of [-1, 1]) {
    ctx.moveTo(x + s * 4, base);
    ctx.bezierCurveTo(x - s * 6, y(0.3), x + s * 5, y(0.7), x, y(1));
  }
  ctx.stroke();
  ctx.restore();
}

export function docomoTower(
  ctx: Ctx,
  rand: () => number,
  x: number,
  base: number,
  h: number,
) {
  const y = (f: number) => base - h * f;
  ctx.fillStyle = "#142d57";
  ctx.fillRect(x - 6.5, y(0.72), 13, h * 0.72);
  ctx.fillRect(x - 5, y(0.82), 10, h * 0.1);
  ctx.fillRect(x - 3.5, y(0.88), 7, h * 0.06);
  ctx.beginPath();
  ctx.moveTo(x - 1.6, y(0.88));
  ctx.lineTo(x, y(1));
  ctx.lineTo(x + 1.6, y(0.88));
  ctx.fill();
  windowGrid(ctx, rand, x - 6.5, y(0.72), 13, h * 0.72, 0.35, 0.6);
  glow(ctx, "rgba(230, 240, 255, 0.8)", 2);
  ctx.fillStyle = "#e7f0ff";
  ctx.beginPath();
  ctx.arc(x, y(0.78), 1.9, 0, Math.PI * 2);
  ctx.fill();
  noGlow(ctx);
}

export function metroGov(
  ctx: Ctx,
  rand: () => number,
  x: number,
  base: number,
  h: number,
) {
  const y = (f: number) => base - h * f;
  ctx.fillStyle = "#132a52";
  ctx.fillRect(x - 14, y(0.52), 28, h * 0.52);
  for (const s of [-1, 1]) {
    const tx = s < 0 ? x - 14 : x + 3;
    ctx.fillStyle = "#132a52";
    ctx.fillRect(tx, y(0.88), 11, h * 0.36);
    ctx.fillRect(tx + 1.5, y(0.95), 8, h * 0.07);
    ctx.fillRect(tx + 3.5, y(1), 4, h * 0.05);
    windowGrid(ctx, rand, tx, y(0.88), 11, h * 0.36, 0.4, 0.6);
  }
  windowGrid(ctx, rand, x - 14, y(0.52), 28, h * 0.52, 0.35, 0.55);
}

/* ── layers ────────────────────────────────────────────────── */

export function farLayer(k: number): Layer {
  const width = 1100;
  const blinkers: Blinker[] = [];
  const { canvas, ctx } = surface(width, WORLD_H, k);
  const rand = seeded(11);
  const base = 174;
  skytree(ctx, 170, base, 152, blinkers);
  cocoonTower(ctx, 650, base, 66);
  docomoTower(ctx, rand, 678, base, 80);
  metroGov(ctx, rand, 722, base, 72);
  street(
    ctx,
    rand,
    width,
    {
      base,
      h: [8, 46],
      w: [7, 18],
      body: ["#17315e", "#0e2246"],
      lit: 0.22,
      windowAlpha: 0.5,
      beacon: 0.22,
    },
    [
      { from: 150, to: 190, max: 14 },
      { from: 640, to: 740, max: 26 },
    ],
    blinkers,
  );
  return { canvas, width, factor: 0.12, blinkers };
}

export function midLayer(k: number): Layer {
  const width = 1300;
  const blinkers: Blinker[] = [];
  const { canvas, ctx } = surface(width, WORLD_H, k);
  const rand = seeded(23);
  const base = 184;
  tokyoTower(ctx, 330, base, 116, blinkers);
  street(
    ctx,
    rand,
    width,
    {
      base,
      h: [12, 62],
      w: [9, 24],
      body: ["#10234a", "#091733"],
      lit: 0.3,
      windowAlpha: 0.7,
      beacon: 0.3,
    },
    [
      { from: 300, to: 360, max: 18 },
      { from: 690, to: 1090, max: 0 },
    ],
    blinkers,
  );
  rainbowBridge(ctx, 720, 1060, base, rand);
  return { canvas, width, factor: 0.3, blinkers };
}

export function nearLayer(k: number): Layer {
  const width = 900;
  const blinkers: Blinker[] = [];
  const { canvas, ctx } = surface(width, WORLD_H, k);
  street(
    ctx,
    seeded(37),
    width,
    {
      base: 194,
      h: [6, 34],
      w: [8, 20],
      body: ["#0b1a36", "#050e20"],
      lit: 0.42,
      windowAlpha: 0.85,
      beacon: 0.25,
      neon: 0.35,
    },
    [],
    blinkers,
  );
  return { canvas, width, factor: 0.6, blinkers };
}

/** Sky, stars, moon and a faint Mount Fuji: static, so painted at the viewport's width. */
export function skyLayer(width: number, k: number) {
  const { canvas, ctx } = surface(width, WORLD_H, k);
  const sky = ctx.createLinearGradient(0, 0, 0, WORLD_H);
  sky.addColorStop(0, "#030c1e");
  sky.addColorStop(0.5, "#0a2247");
  sky.addColorStop(0.78, "#1c3768");
  sky.addColorStop(0.92, "#3a3d70");
  sky.addColorStop(1, "#5a4672");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, WORLD_H);

  const rand = seeded(5);
  ctx.fillStyle = "#fff";
  for (let i = 0; i < width / 6; i++) {
    ctx.globalAlpha = 0.15 + rand() * 0.55;
    ctx.beginPath();
    ctx.arc(rand() * width, rand() * 110, 0.25 + rand() * 0.55, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  const mx = width * 0.84;
  const halo = ctx.createRadialGradient(mx, 30, 0, mx, 30, 30);
  halo.addColorStop(0, "rgba(220, 235, 255, 0.28)");
  halo.addColorStop(1, "rgba(220, 235, 255, 0)");
  ctx.fillStyle = halo;
  ctx.fillRect(mx - 30, 0, 60, 60);
  ctx.fillStyle = "#f1f6ff";
  ctx.beginPath();
  ctx.arc(mx, 30, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(160, 180, 210, 0.25)";
  for (const [dx, dy, r] of [
    [-2, -1.5, 1.6],
    [2.4, 1.8, 1.2],
    [-1, 3, 0.8],
  ]) {
    ctx.beginPath();
    ctx.arc(mx + dx, 30 + dy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  /* Fuji, far to the west */
  const fx = width * 0.42;
  ctx.fillStyle = "rgba(24, 42, 82, 0.75)";
  ctx.beginPath();
  ctx.moveTo(fx - 95, 176);
  ctx.bezierCurveTo(fx - 50, 166, fx - 22, 140, fx - 9, 131);
  ctx.lineTo(fx + 9, 131);
  ctx.bezierCurveTo(fx + 22, 140, fx + 50, 166, fx + 95, 176);
  ctx.fill();
  ctx.fillStyle = "rgba(170, 190, 225, 0.22)";
  ctx.beginPath();
  ctx.moveTo(fx - 17, 137);
  ctx.lineTo(fx - 9, 131);
  ctx.lineTo(fx + 9, 131);
  ctx.lineTo(fx + 17, 137);
  ctx.lineTo(fx + 10, 139);
  ctx.lineTo(fx + 5, 136.5);
  ctx.lineTo(fx, 140);
  ctx.lineTo(fx - 6, 136.5);
  ctx.lineTo(fx - 11, 139.5);
  ctx.fill();

  /* city light on the horizon */
  const city = ctx.createLinearGradient(0, 120, 0, WORLD_H);
  city.addColorStop(0, "rgba(252, 160, 110, 0)");
  city.addColorStop(1, "rgba(252, 170, 110, 0.22)");
  ctx.fillStyle = city;
  ctx.fillRect(0, 120, width, WORLD_H - 120);
  return canvas;
}

/* ── obstacles ─────────────────────────────────────────────── */

/** A foreground skyscraper, `h` tall from the bottom of the scene. */
export function towerSprite(w: number, h: number, k: number, seed: number) {
  const pad = 6;
  const { canvas, ctx } = surface(w + pad * 2, h + pad, k);
  const rand = seeded(seed);
  const x = pad;
  const top = pad;
  const crown = rand();

  const body = new Path2D();
  if (crown < 0.35) {
    body.rect(x, top + 6, w, h);
    body.rect(x + w * 0.15, top + 2.5, w * 0.7, 3.6);
    body.rect(x + w * 0.32, top, w * 0.36, 2.6);
  } else if (crown < 0.6) {
    body.moveTo(x, top + h + 6);
    body.lineTo(x, top + 6);
    body.lineTo(x + w / 2, top);
    body.lineTo(x + w, top + 6);
    body.lineTo(x + w, top + h + 6);
    body.closePath();
  } else {
    body.rect(x, top, w, h + 6);
  }
  const g = ctx.createLinearGradient(x, 0, x + w, 0);
  g.addColorStop(0, "#1b3866");
  g.addColorStop(0.3, "#0f2448");
  g.addColorStop(1, "#071631");
  ctx.fillStyle = g;
  ctx.fill(body);
  ctx.strokeStyle = "rgba(125, 211, 252, 0.45)";
  ctx.lineWidth = 0.6;
  ctx.stroke(body);

  ctx.save();
  ctx.clip(body);
  const cols = Math.floor((w - 3) / 3.4);
  const ox = x + (w - cols * 3.4) / 2 + 0.7;
  for (let r = 0; top + 9 + r * 4.2 < top + h; r++) {
    const floor = rand() < 0.2 ? 0.2 : 1;
    for (let c = 0; c < cols; c++) {
      if (rand() > 0.55 * floor) continue;
      ctx.globalAlpha = 0.5 + rand() * 0.5;
      ctx.fillStyle = WINDOWS[Math.floor(rand() * WINDOWS.length)];
      ctx.fillRect(ox + c * 3.4, top + 9 + r * 4.2, 2, 2.4);
    }
  }
  ctx.globalAlpha = 1;
  ctx.restore();

  /* antenna mast for the beacon */
  ctx.fillStyle = "#9fb6d6";
  ctx.fillRect(x + w / 2 - 0.3, top - pad + 1, 0.6, pad);
  return { canvas, pad };
}

/** A storm cloud hanging from the top of the scene, `h` deep. */
export function cloudSprite(w: number, h: number, k: number, seed: number) {
  const pad = 8;
  const { canvas, ctx } = surface(w + pad * 2, h + pad, k);
  const rand = seeded(seed);
  const x = pad;
  const bottom = h;

  /* a solid column with billows down its sides and a rounded, lumpy base */
  const shape = new Path2D();
  shape.rect(x + 2, -2, w - 4, bottom - 8);
  const base: [number, number, number][] = [];
  const n = Math.max(3, Math.round(w / 13));
  for (let i = 0; i < n; i++) {
    const r = 7 + rand() * 4;
    base.push([x + 5 + ((w - 10) * (i + 0.5)) / n, bottom - r, r]);
  }
  const sides: [number, number, number][] = [];
  for (let y = bottom - 18; y > -10; y -= 13 + rand() * 6) {
    sides.push([x + 2 + rand() * 2, y, 5 + rand() * 3]);
    sides.push([x + w - 2 - rand() * 2, y + rand() * 5, 5 + rand() * 3]);
  }
  for (const [cx, cy, r] of [...sides, ...base]) {
    shape.moveTo(cx + r, cy);
    shape.arc(cx, cy, r, 0, Math.PI * 2);
  }

  const g = ctx.createLinearGradient(0, 0, 0, bottom);
  g.addColorStop(0, "#141d36");
  g.addColorStop(0.65, "#263457");
  g.addColorStop(1, "#3c4a73");
  ctx.fillStyle = g;
  ctx.fill(shape, "nonzero");

  ctx.save();
  ctx.clip(shape, "nonzero");
  /* city light catching the underside */
  const under = ctx.createLinearGradient(0, bottom - 16, 0, bottom);
  under.addColorStop(0, "rgba(255, 170, 130, 0)");
  under.addColorStop(1, "rgba(255, 175, 140, 0.2)");
  ctx.fillStyle = under;
  ctx.fillRect(0, bottom - 16, w + pad * 2, 16);
  /* soft tops on the lower billows */
  ctx.fillStyle = "rgba(190, 210, 245, 0.07)";
  for (const [cx, cy, r] of base) {
    ctx.beginPath();
    ctx.arc(cx - r * 0.2, cy - r * 0.25, r * 0.7, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  return { canvas, pad };
}
