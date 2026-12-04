/*
 * The Explore mode's map: one sightseeing line across Tokyo at night, west to east from
 * Shinjuku to Haneda's runway 16R, in the flight game's world units (street level is
 * GROUND, about 4.3 m a unit, so the towers stand at their real heights; low landmarks are
 * drawn larger so they still read). The route bends like a sightseeing flight would, so
 * neighbours here are not always neighbours on a map.
 *
 * Everything static is painted on demand into CHUNK-wide strips: filler streets from the
 * districts, the landmarks in FEATURES, and the ground (road, park, water or airport).
 */
import {
  cocoonTower,
  docomoTower,
  glow,
  metroGov,
  NEON,
  noGlow,
  rainbowBridge,
  seeded,
  skytree,
  street,
  surface,
  tokyoTower,
  windowGrid,
  WINDOWS,
  WORLD_H,
  building,
  type Blinker,
  type Ctx,
  type Layer,
  type Style,
} from "./tokyoSkyline";

const TAU = Math.PI * 2;

export const GROUND = 188;
export const WORLD_W = 7800;
export const CHUNK = 480;

/** Haneda's runway 16R, where to aim on it, and the slope its PAPI shows as on path. */
export const RUNWAY = { from: 6720, to: 7400 };
export const AIM = RUNWAY.from + 60;
export const GLIDE = 0.075;
export const PAPI_X = RUNWAY.from + 46;
/** The approach lights on piers out over the bay, 10 units apart. */
export const ALS = { from: RUNWAY.from - 330, to: RUNWAY.from, step: 10 };
/** Metres per world unit along the route, for distances in nautical miles. */
export const METRES_PER_UNIT = 4;

const at = (h: number) => GROUND - h;

/* ── ground ────────────────────────────────────────────────── */

export type Ground = "road" | "park" | "water" | "airport";

/** Each kind runs from its x until the next entry. */
const GROUNDS: [number, Ground][] = [
  [-1e4, "road"],
  [822, "park"] /* Meiji Jingu */,
  [1078, "road"],
  [1888, "park"] /* Shiba Park */,
  [1964, "road"],
  [2168, "park"] /* Imperial Palace */,
  [2490, "road"],
  [3600, "water"] /* Sumida River */,
  [3700, "road"],
  [4390, "water"] /* Tokyo port */,
  [4830, "road"] /* Odaiba */,
  [5480, "water"] /* Tokyo Bay */,
  [6660, "airport"],
  [7460, "water"],
];

export function groundAt(x: number): Ground {
  let kind: Ground = "road";
  for (const [from, k] of GROUNDS) {
    if (x < from) break;
    kind = k;
  }
  return kind;
}

/** The ground across [a, b) as runs of one kind. */
export function groundRuns(a: number, b: number) {
  const runs: { from: number; to: number; kind: Ground }[] = [];
  GROUNDS.forEach(([from, kind], i) => {
    const l = Math.max(a, from);
    const r = Math.min(b, GROUNDS[i + 1]?.[0] ?? Infinity);
    if (r > l) runs.push({ from: l, to: r, kind });
  });
  return runs;
}

export const ROADS = groundRuns(0, WORLD_W).filter((r) => r.kind === "road");

/* ── landmarks that get a label ────────────────────────────── */

export type SpotId =
  | "metroGov"
  | "cocoon"
  | "docomo"
  | "meiji"
  | "shibuya"
  | "roppongi"
  | "azabudai"
  | "tokyoTower"
  | "palace"
  | "station"
  | "ginza"
  | "akihabara"
  | "sensoji"
  | "sumida"
  | "skytree"
  | "rainbow"
  | "odaiba"
  | "bigSight"
  | "gateBridge"
  | "haneda";

/** `top` is the landmark's tip, where its label's leader starts; `m` its height in metres. */
export type Spot = { id: SpotId; x: number; top: number; m?: number };

export const SPOTS: Spot[] = [
  { id: "metroGov", x: 430, top: at(57), m: 243 },
  { id: "cocoon", x: 565, top: at(48), m: 204 },
  { id: "docomo", x: 700, top: at(64), m: 240 },
  { id: "meiji", x: 950, top: at(27) },
  { id: "shibuya", x: 1240, top: at(55), m: 230 },
  { id: "roppongi", x: 1500, top: at(59), m: 238 },
  { id: "azabudai", x: 1690, top: at(76), m: 325 },
  { id: "tokyoTower", x: 2030, top: at(78), m: 333 },
  { id: "palace", x: 2345, top: at(28) },
  { id: "station", x: 2650, top: at(25) },
  { id: "ginza", x: 2890, top: at(30) },
  { id: "akihabara", x: 3195, top: at(37) },
  { id: "sensoji", x: 3455, top: at(25) },
  { id: "sumida", x: 3650, top: at(10) },
  { id: "skytree", x: 3960, top: at(148), m: 634 },
  { id: "rainbow", x: 4615, top: at(47) },
  { id: "odaiba", x: 4990, top: at(33) },
  { id: "bigSight", x: 5260, top: at(20) },
  { id: "gateBridge", x: 5760, top: at(30) },
  { id: "haneda", x: 7210, top: at(37) },
];

/* ── shared pieces ─────────────────────────────────────────── */

const VERMILION: [string, string] = ["#d9502f", "#8a2817"];
const TILES: [string, string] = ["#3e4a5e", "#151c29"];
const SLATE: [string, string] = ["#55617a", "#252d3c"];
const TOWER_LIGHT = "125, 211, 252";

const beacon = (bl: Blinker[], x: number, y: number, phase = 0) =>
  bl.push({ x, y: y - 0.6, phase, period: 1.4 });

/** A soft round wash of light, as from floodlights or a lit tower. */
function wash(
  ctx: Ctx,
  x: number,
  y: number,
  r: number,
  rgb: string,
  alpha: number,
) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(${rgb}, ${alpha})`);
  g.addColorStop(1, `rgba(${rgb}, 0)`);
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
}

function vertical(ctx: Ctx, top: number, bottom: number, [a, b]: string[]) {
  const g = ctx.createLinearGradient(0, top, 0, bottom);
  g.addColorStop(0, a);
  g.addColorStop(1, b);
  return g;
}

/** A Japanese hip-and-gable roof seen side on: concave slopes and eaves that curl up. */
function roof(
  ctx: Ctx,
  x: number,
  eave: number,
  ridge: number,
  w: number,
  colors: [string, string],
) {
  const half = w / 2;
  const curl = Math.min(1.8, w * 0.07);
  const rise = eave - ridge;
  const p = new Path2D();
  p.moveTo(x - half, eave - curl);
  p.quadraticCurveTo(x - half * 0.86, eave + 0.7, x - half * 0.7, eave + 0.7);
  p.lineTo(x + half * 0.7, eave + 0.7);
  p.quadraticCurveTo(x + half * 0.86, eave + 0.7, x + half, eave - curl);
  p.quadraticCurveTo(x + half * 0.6, eave - rise * 0.22, x + half * 0.4, ridge);
  p.lineTo(x - half * 0.4, ridge);
  p.quadraticCurveTo(x - half * 0.6, eave - rise * 0.22, x - half, eave - curl);
  p.closePath();
  ctx.fillStyle = vertical(ctx, ridge, eave, colors);
  ctx.fill(p);
  ctx.save();
  ctx.clip(p);
  ctx.strokeStyle = "rgba(0, 0, 0, 0.28)";
  ctx.lineWidth = 0.2;
  ctx.beginPath();
  for (let xx = x - half; xx < x + half; xx += 0.9) {
    ctx.moveTo(xx, ridge);
    ctx.lineTo(xx + (xx - x) * 0.3, eave + 1);
  }
  ctx.stroke();
  ctx.restore();
  ctx.fillStyle = colors[0];
  ctx.fillRect(x - half * 0.42, ridge - 0.5, half * 0.84, 0.8);
  /* floodlight catching the underside of the eaves */
  ctx.fillStyle = "rgba(255, 196, 120, 0.4)";
  ctx.fillRect(x - half * 0.7, eave + 0.7, half * 1.4, 0.4);
}

/** A temple hall: stone platform, vermilion walls with lit doors, one great roof. */
function templeHall(ctx: Ctx, x: number, w: number, h: number) {
  const eave = GROUND - h * 0.4;
  const bw = w * 0.72;
  ctx.fillStyle = "#2b3142";
  ctx.fillRect(x - w * 0.44, GROUND - 1.6, w * 0.88, 1.6);
  glow(ctx, "rgba(255, 140, 90, 0.5)", 3);
  ctx.fillStyle = vertical(ctx, eave, GROUND, VERMILION);
  ctx.fillRect(x - bw / 2, eave, bw, GROUND - 1.6 - eave);
  noGlow(ctx);
  const bays = Math.max(3, Math.round(bw / 4));
  const bay = bw / bays;
  for (let i = 0; i < bays; i++) {
    const bx = x - bw / 2 + i * bay;
    ctx.fillStyle = "rgba(255, 207, 122, 0.78)";
    ctx.fillRect(bx + bay * 0.22, eave + 1.4, bay * 0.56, GROUND - 3.4 - eave);
    ctx.fillStyle = "rgba(90, 20, 10, 0.7)";
    ctx.fillRect(bx - 0.3, eave, 0.6, GROUND - 1.6 - eave);
  }
  roof(ctx, x, eave, GROUND - h, w, TILES);
}

function pine(
  ctx: Ctx,
  rand: () => number,
  x: number,
  base: number,
  h: number,
) {
  const lean = (rand() - 0.5) * 4;
  ctx.strokeStyle = "#1d1610";
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.moveTo(x, base);
  ctx.quadraticCurveTo(
    x - lean,
    base - h * 0.5,
    x + lean * 0.6,
    base - h * 0.82,
  );
  ctx.stroke();
  for (let i = 0; i < 3; i++) {
    const cx = x + lean * (0.2 + i * 0.2) + (rand() - 0.5) * 3;
    const cy = base - h * (0.5 + i * 0.2);
    const rx = 4.6 - i * 1.1 + rand();
    ctx.fillStyle = "#0b2a24";
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, 1.6, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = "rgba(150, 220, 190, 0.1)";
    ctx.beginPath();
    ctx.ellipse(cx - 0.4, cy - 0.6, rx * 0.7, 0.7, 0, 0, TAU);
    ctx.fill();
  }
}

/** A mound of tree canopy across [l, r], tallest in the middle. */
function forest(
  ctx: Ctx,
  rand: () => number,
  l: number,
  r: number,
  peak: number,
) {
  const span = r - l;
  const p = new Path2D();
  for (let x = l + 3; x < r - 3; x += 3 + rand() * 4) {
    const bell = Math.sin((Math.PI * (x - l)) / span);
    const rr = 3.5 + rand() * 4 + bell * 3;
    const cy = GROUND - rr * 0.6 - bell * (peak - 10) * (0.7 + rand() * 0.3);
    p.moveTo(x + rr, cy);
    p.arc(x, cy, rr, 0, TAU);
  }
  p.rect(l, GROUND - 6, span, 6);
  ctx.fillStyle = vertical(ctx, GROUND - peak, GROUND, ["#123a38", "#061a1c"]);
  ctx.fill(p);
  ctx.save();
  ctx.clip(p);
  ctx.fillStyle = "rgba(150, 220, 200, 0.07)";
  for (let i = 0; i < span / 3; i++) {
    ctx.beginPath();
    ctx.arc(
      l + rand() * span,
      GROUND - rand() * peak,
      0.8 + rand() * 2.2,
      0,
      TAU,
    );
    ctx.fill();
  }
  ctx.restore();
}

/** A glowing LED screen with faint scan lines. */
function screen(
  ctx: Ctx,
  x: number,
  y: number,
  w: number,
  h: number,
  [a, b]: string[],
) {
  const g = ctx.createLinearGradient(x, y, x + w, y + h);
  g.addColorStop(0, a);
  g.addColorStop(1, b);
  glow(ctx, a, 4);
  ctx.globalAlpha = 0.9;
  ctx.fillStyle = g;
  ctx.fillRect(x, y, w, h);
  noGlow(ctx);
  ctx.globalAlpha = 0.22;
  ctx.fillStyle = "#fff";
  for (let yy = y + 0.8; yy < y + h; yy += 1.2)
    ctx.fillRect(x + 0.4, yy, w - 0.8, 0.25);
  ctx.globalAlpha = 1;
}

/* ── landmarks ─────────────────────────────────────────────── */

function meijiJingu(ctx: Ctx, rand: () => number) {
  forest(ctx, rand, 830, 1070, 26);
  const x = 950;
  const h = 17;
  const w = 21;
  wash(ctx, x, GROUND - 6, 26, "255, 190, 120", 0.18);
  /* the great torii, plain cypress, uplit */
  const wood = vertical(ctx, GROUND - h, GROUND, ["#a98762", "#5a4330"]);
  ctx.fillStyle = wood;
  for (const s of [-1, 1])
    ctx.fillRect(x + s * w * 0.33 - 0.9, GROUND - h + 1, 1.8, h - 1);
  const kasagi = new Path2D();
  kasagi.moveTo(x - w / 2 - 0.8, GROUND - h - 0.8);
  kasagi.quadraticCurveTo(
    x,
    GROUND - h + 0.9,
    x + w / 2 + 0.8,
    GROUND - h - 0.8,
  );
  kasagi.lineTo(x + w / 2, GROUND - h + 1.3);
  kasagi.quadraticCurveTo(x, GROUND - h + 2.6, x - w / 2, GROUND - h + 1.3);
  kasagi.closePath();
  ctx.fill(kasagi);
  ctx.fillRect(x - w * 0.43, GROUND - h + 2.2, w * 0.86, 0.9);
  ctx.fillRect(x - w * 0.42, GROUND - h * 0.7, w * 0.84, 1.1);
  ctx.fillRect(x - 0.5, GROUND - h + 2.8, 1, h * 0.3 - 2.6);
  /* stone lanterns either side of the path */
  for (const s of [-1, 1]) {
    const lx = x + s * 15;
    ctx.fillStyle = "#4a5160";
    ctx.fillRect(lx - 0.5, GROUND - 3, 1, 3);
    ctx.fillRect(lx - 1.4, GROUND - 4.6, 2.8, 0.7);
    glow(ctx, "rgba(255, 200, 120, 0.9)", 2.5);
    ctx.fillStyle = "#ffd58a";
    ctx.fillRect(lx - 0.8, GROUND - 4, 1.6, 1);
    noGlow(ctx);
  }
}

function scrambleSquare(ctx: Ctx, rand: () => number, bl: Blinker[]) {
  const x = 1240;
  const h = 55;
  const top = GROUND - h;
  wash(ctx, x, top + 22, 28, TOWER_LIGHT, 0.12);
  const body = new Path2D();
  body.rect(x - 11, top + 7, 22, h - 7);
  body.rect(x - 9, top + 2.5, 18, 4.6);
  body.rect(x - 6.5, top, 13, 2.6);
  const g = ctx.createLinearGradient(x - 11, 0, x + 11, 0);
  g.addColorStop(0, "#24507f");
  g.addColorStop(0.35, "#143060");
  g.addColorStop(1, "#0a1c3c");
  ctx.fillStyle = g;
  ctx.fill(body);
  ctx.save();
  ctx.clip(body);
  ctx.fillStyle = "rgba(160, 205, 255, 0.1)";
  for (let fx = x - 10; fx < x + 11; fx += 2.2) ctx.fillRect(fx, top, 0.35, h);
  windowGrid(ctx, rand, x - 11, top + 7, 22, h - 7, 0.42, 0.7);
  ctx.restore();
  /* the open-air deck lit on the roof */
  glow(ctx, "rgba(160, 230, 255, 0.9)", 3);
  ctx.fillStyle = "#c9f1ff";
  ctx.fillRect(x - 9, top + 2.3, 18, 0.6);
  ctx.fillRect(x - 6.5, top - 0.3, 13, 0.5);
  noGlow(ctx);
  beacon(bl, x, top - 0.4, rand());
}

function shibuyaStreet(ctx: Ctx, rand: () => number) {
  /* a cylinder-topped fashion tower */
  const cx = 1196;
  const cw = 9;
  const ch = 22;
  const ctop = GROUND - ch;
  const cg = ctx.createLinearGradient(cx - cw / 2, 0, cx + cw / 2, 0);
  cg.addColorStop(0, "#0c1d3c");
  cg.addColorStop(0.45, "#2c5288");
  cg.addColorStop(1, "#0a1833");
  ctx.fillStyle = cg;
  ctx.beginPath();
  ctx.moveTo(cx - cw / 2, GROUND);
  ctx.lineTo(cx - cw / 2, ctop + 1.5);
  ctx.quadraticCurveTo(cx, ctop - 1.2, cx + cw / 2, ctop + 1.5);
  ctx.lineTo(cx + cw / 2, GROUND);
  ctx.fill();
  for (let yy = ctop + 3; yy < GROUND - 2; yy += 2.6) {
    ctx.globalAlpha = 0.3 + rand() * 0.45;
    ctx.fillStyle = WINDOWS[Math.floor(rand() * WINDOWS.length)];
    ctx.fillRect(cx - cw / 2 + 1, yy, cw - 2, 0.9);
  }
  ctx.globalAlpha = 1;
  glow(ctx, "#ff5fa2", 4);
  ctx.fillStyle = "#ff7ab6";
  ctx.fillRect(cx - 1, ctop + 2.5, 2, ch * 0.42);
  noGlow(ctx);

  /* the station-front podium and its giant screens */
  const x = 1240;
  ctx.fillStyle = "#0c1f40";
  ctx.fillRect(x - 18, GROUND - 13, 36, 13);
  windowGrid(ctx, rand, x - 18, GROUND - 13, 36, 13, 0.4, 0.7);
  screen(ctx, x - 15.5, GROUND - 11.5, 10, 6, ["#ff5fa2", "#7c5cff"]);
  screen(ctx, x + 4, GROUND - 12, 12, 7, ["#5ff0ff", "#3b82f6"]);
  screen(ctx, cx - 14, GROUND - 15, 8, 5, ["#ffd166", "#ff7a59"]);
}

/** The scramble crossing, its zebra stripes and the crowd on them. */
function scramble(ctx: Ctx, rand: () => number) {
  ctx.fillStyle = "rgba(235, 240, 250, 0.4)";
  for (let zx = 1146; zx < 1184; zx += 2.4)
    ctx.fillRect(zx, GROUND + 1.4, 1.2, 9);
  const crowd = ["#f8fafc", "#fcd34d", "#f472b6", "#7dd3fc", "#a7f3d0"];
  for (let i = 0; i < 34; i++) {
    ctx.globalAlpha = 0.5 + rand() * 0.5;
    ctx.fillStyle = crowd[Math.floor(rand() * crowd.length)];
    ctx.fillRect(1146 + rand() * 38, GROUND + 1.6 + rand() * 8.4, 0.6, 0.9);
  }
  ctx.globalAlpha = 1;
}

function moriTower(ctx: Ctx, rand: () => number, bl: Blinker[]) {
  const x = 1500;
  const h = 56;
  const hw = 14;
  const top = GROUND - h;
  wash(ctx, x, top + 22, 30, TOWER_LIGHT, 0.12);
  const body = new Path2D();
  body.moveTo(x - hw, GROUND);
  body.lineTo(x - hw, top + 9);
  body.quadraticCurveTo(x - hw, top + 3.4, x - hw + 5, top + 3);
  body.lineTo(x + hw - 5, top + 3);
  body.quadraticCurveTo(x + hw, top + 3.4, x + hw, top + 9);
  body.lineTo(x + hw, GROUND);
  body.closePath();
  const g = ctx.createLinearGradient(x - hw, 0, x + hw, 0);
  g.addColorStop(0, "#21467a");
  g.addColorStop(0.4, "#112a54");
  g.addColorStop(1, "#081a36");
  ctx.fillStyle = g;
  ctx.fill(body);
  ctx.save();
  ctx.clip(body);
  ctx.fillStyle = "rgba(170, 210, 255, 0.09)";
  for (let px = x - hw; px < x + hw; px += 2.8) ctx.fillRect(px, top, 0.5, h);
  windowGrid(ctx, rand, x - hw, top + 9, hw * 2, h - 9, 0.38, 0.65);
  ctx.restore();
  /* the observation floors lit under the crown */
  glow(ctx, "rgba(190, 225, 255, 0.9)", 3);
  ctx.fillStyle = "rgba(214, 236, 255, 0.85)";
  ctx.fillRect(x - hw + 1.6, top + 6, hw * 2 - 3.2, 1.6);
  noGlow(ctx);
  ctx.fillStyle = "#1a3563";
  ctx.fillRect(x - 7, top + 0.8, 14, 2.4);
  ctx.fillStyle = "#8fa9cc";
  for (const s of [-1, 1]) {
    ctx.fillRect(x + s * 5 - 0.25, top - 3, 0.5, 4);
    beacon(bl, x + s * 5, top - 3, s * 0.25);
  }
}

function azabudai(ctx: Ctx, rand: () => number, bl: Blinker[]) {
  const x = 1690;
  const h = 76;
  const y = (f: number) => GROUND - h * f;
  wash(ctx, x, y(0.55), 30, TOWER_LIGHT, 0.12);
  const p = new Path2D();
  p.moveTo(x - 10, GROUND);
  p.bezierCurveTo(x - 11.8, y(0.4), x - 11, y(0.78), x - 8.2, y(0.95));
  p.quadraticCurveTo(x - 5, y(1.004), x, y(1));
  p.quadraticCurveTo(x + 5, y(1.004), x + 8.2, y(0.95));
  p.bezierCurveTo(x + 11, y(0.78), x + 11.8, y(0.4), x + 10, GROUND);
  p.closePath();
  const g = ctx.createLinearGradient(0, y(1), 0, GROUND);
  g.addColorStop(0, "#3d6ead");
  g.addColorStop(0.4, "#17396e");
  g.addColorStop(1, "#0b1f42");
  ctx.fillStyle = g;
  ctx.fill(p);
  ctx.save();
  ctx.clip(p);
  ctx.fillStyle = "rgba(190, 225, 255, 0.13)";
  for (let mx = x - 12; mx < x + 12; mx += 1.5) ctx.fillRect(mx, y(1), 0.25, h);
  windowGrid(ctx, rand, x - 12, y(0.93), 24, h * 0.93, 0.3, 0.55);
  ctx.restore();
  glow(ctx, "rgba(170, 220, 255, 0.9)", 3);
  ctx.strokeStyle = "rgba(220, 240, 255, 0.85)";
  ctx.lineWidth = 0.5;
  ctx.beginPath();
  ctx.moveTo(x - 8.2, y(0.95));
  ctx.quadraticCurveTo(x - 5, y(1.004), x, y(1));
  ctx.quadraticCurveTo(x + 5, y(1.004), x + 8.2, y(0.95));
  ctx.stroke();
  noGlow(ctx);
  beacon(bl, x, y(1), 0.6);
}

function shibaPark(ctx: Ctx, rand: () => number) {
  forest(ctx, rand, 1890, 1964, 15);
  wash(ctx, 1926, GROUND - 6, 30, "255, 160, 100", 0.16);
  templeHall(ctx, 1926, 30, 15);
}

function imperialPalace(ctx: Ctx, rand: () => number) {
  const wallL = 2262;
  const wallR = 2470;
  const top = GROUND - 14;
  /* plaza pines in front, before the moat */
  for (let px = 2174; px < 2188; px += 6)
    pine(ctx, rand, px, GROUND, 8 + rand() * 3);

  /* the curved stone wall (ishigaki) rising from the moat */
  const wall = new Path2D();
  wall.moveTo(wallL - 6, GROUND);
  wall.quadraticCurveTo(wallL + 1, GROUND - 2, wallL + 4, top);
  wall.lineTo(wallR - 4, top);
  wall.quadraticCurveTo(wallR - 1, GROUND - 2, wallR + 6, GROUND);
  wall.closePath();
  ctx.fillStyle = vertical(ctx, top, GROUND, ["#59647a", "#2a3142"]);
  ctx.fill(wall);
  ctx.save();
  ctx.clip(wall);
  ctx.strokeStyle = "rgba(16, 22, 34, 0.55)";
  ctx.lineWidth = 0.22;
  ctx.beginPath();
  for (let yy = top + 1.6, row = 0; yy < GROUND; yy += 1.6, row++) {
    ctx.moveTo(wallL - 6, yy);
    ctx.lineTo(wallR + 6, yy);
    for (
      let xx = wallL - 6 + (row % 2) * 1.6;
      xx < wallR + 6;
      xx += 2.4 + rand() * 1.4
    ) {
      ctx.moveTo(xx, yy - 1.6);
      ctx.lineTo(xx, yy);
    }
  }
  ctx.stroke();
  ctx.restore();
  wash(ctx, 2345, top - 4, 34, "225, 235, 255", 0.12);

  for (let px = wallL + 10; px < wallR - 6; px += 8 + rand() * 7) {
    if (Math.abs(px - 2345) > 17) pine(ctx, rand, px, top, 6.5 + rand() * 3.5);
  }

  /* Fushimi-yagura: white plaster, two tiers of grey tile */
  const x = 2345;
  const white = vertical(ctx, top - 11, top, ["#f4f2ea", "#c6c1b2"]);
  glow(ctx, "rgba(235, 240, 255, 0.55)", 3);
  ctx.fillStyle = white;
  ctx.fillRect(x - 11, top - 5, 22, 5);
  ctx.fillRect(x - 7, top - 10.6, 14, 3.6);
  noGlow(ctx);
  ctx.fillStyle = "rgba(40, 46, 60, 0.7)";
  for (let i = 0; i < 5; i++)
    ctx.fillRect(x - 9.4 + i * 4.3, top - 3.7, 1.6, 1.3);
  for (let i = 0; i < 3; i++)
    ctx.fillRect(x - 5 + i * 4.2, top - 9.4, 1.4, 1.2);
  roof(ctx, x, top - 5, top - 7.4, 28, SLATE);
  roof(ctx, x, top - 10.6, top - 13.8, 20, SLATE);
  ctx.fillStyle = "#e7c56a";
  for (const s of [-1, 1])
    ctx.fillRect(x + s * 4.2 - 0.4, top - 14.8, 0.8, 1.2);
}

/** The moat and the stone "spectacles" bridge over it, on top of the ground band. */
function palaceMoat(ctx: Ctx, rand: () => number) {
  water(ctx, rand, 2190, 2300);
  const l = 2205;
  const r = 2286;
  const deck = GROUND - 3.4;
  const stone = new Path2D();
  stone.rect(l, deck, r - l, GROUND + 3.4 - deck);
  for (const cx of [2226, 2265]) {
    stone.moveTo(cx + 13, GROUND + 3.4);
    stone.ellipse(cx, GROUND + 3.4, 13, 4.6, 0, 0, Math.PI, true);
    stone.closePath();
  }
  ctx.fillStyle = vertical(ctx, deck, GROUND + 3.4, ["#c9c6bc", "#7d7a72"]);
  ctx.fill(stone, "evenodd");
  /* the arches doubled in the still water */
  ctx.strokeStyle = "rgba(201, 198, 188, 0.22)";
  ctx.lineWidth = 0.6;
  for (const cx of [2226, 2265]) {
    ctx.beginPath();
    ctx.ellipse(cx, GROUND + 3.4, 13, 4.6, 0, 0, Math.PI);
    ctx.stroke();
  }
  ctx.fillStyle = "#cfcabd";
  ctx.fillRect(l - 1, deck - 1, r - l + 2, 1);
  for (const lx of [l + 4, 2245.5, r - 4]) {
    ctx.fillStyle = "#2c2a26";
    ctx.fillRect(lx - 0.3, deck - 6, 0.6, 5);
    glow(ctx, "rgba(255, 210, 140, 0.95)", 3);
    ctx.fillStyle = "#ffe1a6";
    ctx.beginPath();
    ctx.arc(lx, deck - 6.4, 0.9, 0, TAU);
    ctx.fill();
    noGlow(ctx);
    ctx.fillStyle = "rgba(255, 225, 166, 0.3)";
    ctx.fillRect(lx - 0.4, GROUND + 4.6, 0.8, 4);
  }
}

function tokyoStation(ctx: Ctx, rand: () => number) {
  const x = 2650;
  const hw = 42;
  const top = GROUND - 11;
  wash(ctx, x, GROUND - 6, 64, "255, 170, 120", 0.14);
  glow(ctx, "rgba(255, 150, 100, 0.55)", 4);
  ctx.fillStyle = vertical(ctx, top - 5, GROUND, ["#c86a4d", "#7a2c1e"]);
  ctx.fillRect(x - hw, top, hw * 2, 11);
  ctx.fillRect(x - 6, GROUND - 15, 12, 4);
  for (const s of [-1, 1]) ctx.fillRect(x + s * 33 - 6, GROUND - 16, 12, 5);
  noGlow(ctx);
  /* stone bands and cornices */
  ctx.fillStyle = "rgba(245, 235, 215, 0.75)";
  for (const yy of [top + 0.2, top + 3.8, top + 7.4])
    ctx.fillRect(x - hw, yy, hw * 2, 0.45);
  ctx.fillRect(x - 6, GROUND - 15, 12, 0.45);
  for (const s of [-1, 1]) ctx.fillRect(x + s * 33 - 6, GROUND - 16, 12, 0.45);
  for (let row = 0; row < 3; row++) {
    for (let wx = x - hw + 1.6; wx < x + hw - 1; wx += 2.3) {
      ctx.globalAlpha = 0.5 + rand() * 0.45;
      ctx.fillStyle = rand() < 0.75 ? "#ffd98a" : "#ffe9b8";
      ctx.fillRect(wx, top + 1.2 + row * 3.6, 1, 1.8);
    }
  }
  ctx.globalAlpha = 1;
  /* the two octagonal domes and the central pavilion */
  for (const s of [-1, 1]) {
    const dx = x + s * 33;
    const dome = new Path2D();
    dome.moveTo(dx - 6.2, GROUND - 16);
    dome.bezierCurveTo(
      dx - 6,
      GROUND - 20,
      dx - 2.6,
      GROUND - 22.4,
      dx,
      GROUND - 22.6,
    );
    dome.bezierCurveTo(
      dx + 2.6,
      GROUND - 22.4,
      dx + 6,
      GROUND - 20,
      dx + 6.2,
      GROUND - 16,
    );
    dome.closePath();
    ctx.fillStyle = vertical(ctx, GROUND - 22.6, GROUND - 16, [
      "#6d8099",
      "#2f3d52",
    ]);
    ctx.fill(dome);
    ctx.strokeStyle = "rgba(200, 215, 235, 0.35)";
    ctx.lineWidth = 0.25;
    ctx.beginPath();
    for (const o of [-3.4, 0, 3.4]) {
      ctx.moveTo(dx + o * 1.5, GROUND - 16);
      ctx.quadraticCurveTo(dx + o, GROUND - 21, dx, GROUND - 22.6);
    }
    ctx.stroke();
    ctx.fillStyle = "#e7c56a";
    ctx.fillRect(dx - 0.25, GROUND - 24.4, 0.5, 2);
    ctx.beginPath();
    ctx.arc(dx, GROUND - 24.6, 0.5, 0, TAU);
    ctx.fill();
  }
  ctx.fillStyle = vertical(ctx, GROUND - 19, GROUND - 15, SLATE);
  ctx.beginPath();
  ctx.moveTo(x - 7, GROUND - 15);
  ctx.lineTo(x, GROUND - 19);
  ctx.lineTo(x + 7, GROUND - 15);
  ctx.fill();
}

function wako(ctx: Ctx, rand: () => number) {
  const x = 2890;
  wash(ctx, x, GROUND - 12, 30, "255, 225, 170", 0.16);
  glow(ctx, "rgba(255, 225, 170, 0.6)", 4);
  ctx.fillStyle = vertical(ctx, GROUND - 24, GROUND, ["#eadcbc", "#9c8763"]);
  ctx.fillRect(x - 12, GROUND - 15, 24, 15);
  ctx.fillRect(x - 4.2, GROUND - 24, 8.4, 9.2);
  noGlow(ctx);
  for (let row = 0; row < 4; row++) {
    for (let wx = x - 10.6; wx < x + 10.5; wx += 2.4) {
      ctx.globalAlpha = 0.55 + rand() * 0.4;
      ctx.fillStyle = "#ffd98a";
      ctx.fillRect(wx, GROUND - 13.6 + row * 3.4, 1.1, 1.8);
    }
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = "rgba(90, 70, 40, 0.5)";
  ctx.fillRect(x - 12.4, GROUND - 15.4, 24.8, 0.6);
  ctx.fillRect(x - 4.6, GROUND - 24.3, 9.2, 0.6);
  /* the clock */
  glow(ctx, "rgba(255, 255, 240, 0.9)", 2);
  ctx.fillStyle = "#fbf7ea";
  ctx.beginPath();
  ctx.arc(x, GROUND - 19.6, 2.5, 0, TAU);
  ctx.fill();
  noGlow(ctx);
  ctx.strokeStyle = "#3a2e1e";
  ctx.lineWidth = 0.35;
  ctx.beginPath();
  ctx.moveTo(x, GROUND - 19.6);
  ctx.lineTo(x - 1.1, GROUND - 20.5);
  ctx.moveTo(x, GROUND - 19.6);
  ctx.lineTo(x + 1.2, GROUND - 21.3);
  ctx.stroke();
  ctx.fillStyle = vertical(ctx, GROUND - 28, GROUND - 24, [
    "#62758a",
    "#33404f",
  ]);
  ctx.beginPath();
  ctx.moveTo(x - 3.6, GROUND - 24);
  ctx.quadraticCurveTo(x - 3.2, GROUND - 27.6, x, GROUND - 28);
  ctx.quadraticCurveTo(x + 3.2, GROUND - 27.6, x + 3.6, GROUND - 24);
  ctx.fill();
  ctx.fillRect(x - 0.25, GROUND - 30, 0.5, 2.2);
}

function akihabara(ctx: Ctx, rand: () => number, bl: Blinker[]) {
  const blocks: [number, number, number][] = [
    [3128, 16, 24],
    [3146, 18, 30],
    [3166, 14, 22],
    [3182, 22, 32],
    [3206, 15, 27],
    [3223, 18, 29],
    [3243, 14, 21],
    [3259, 17, 26],
  ];
  const signs = [...NEON, "#ff7a59", "#6ee7b7"];
  for (const [bx, w, h] of blocks) {
    const top = GROUND - h;
    ctx.fillStyle = vertical(ctx, top, GROUND, ["#112a52", "#071531"]);
    ctx.fillRect(bx, top, w, h);
    windowGrid(ctx, rand, bx, top, w, h, 0.5, 0.75);
    /* a tall vertical sign hung off the corner */
    const color = signs[Math.floor(rand() * signs.length)];
    const sx = rand() < 0.5 ? bx + 0.8 : bx + w - 3.4;
    const sh = h * (0.4 + rand() * 0.25);
    glow(ctx, color, 4);
    ctx.fillStyle = color;
    ctx.fillRect(sx, top + 2.5, 2.6, sh);
    noGlow(ctx);
    ctx.fillStyle = "rgba(255, 255, 255, 0.75)";
    for (let i = 1.6; i < sh - 1; i += 2.4)
      ctx.fillRect(sx + 0.7, top + 2.5 + i, 1.2, 1);
    if (rand() < 0.55) {
      const c2 = signs[Math.floor(rand() * signs.length)];
      screen(ctx, bx + 1, top - 4, w - 2, 3.6, [
        c2,
        signs[Math.floor(rand() * signs.length)],
      ]);
    } else if (rand() < 0.6) {
      screen(ctx, bx + w * 0.3, top + h * 0.3, w * 0.5, 4.4, [
        "#5ff0ff",
        "#b28dff",
      ]);
    }
  }
  beacon(bl, 3193, GROUND - 32, 0.3);
}

function kaminarimon(ctx: Ctx) {
  const x = 3390;
  ctx.fillStyle = vertical(ctx, GROUND - 8, GROUND, VERMILION);
  for (const px of [-7, -3.6, 2.4, 5.8])
    ctx.fillRect(x + px, GROUND - 7.6, 1.2, 7.6);
  ctx.fillRect(x - 7.6, GROUND - 8.2, 15.2, 1.4);
  roof(ctx, x, GROUND - 8.2, GROUND - 11.6, 20, TILES);
  /* the great red lantern */
  glow(ctx, "rgba(255, 70, 50, 0.85)", 4);
  const g = ctx.createRadialGradient(
    x - 0.8,
    GROUND - 5,
    0.3,
    x,
    GROUND - 4.4,
    3.4,
  );
  g.addColorStop(0, "#ff7b5c");
  g.addColorStop(1, "#b4161b");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(x, GROUND - 4.4, 2.6, 3.1, 0, 0, TAU);
  ctx.fill();
  noGlow(ctx);
  ctx.fillStyle = "#1a1412";
  ctx.fillRect(x - 2.2, GROUND - 7.7, 4.4, 0.7);
  ctx.fillRect(x - 2.2, GROUND - 1.8, 4.4, 0.7);
  ctx.fillStyle = "rgba(25, 10, 10, 0.8)";
  ctx.fillRect(x - 1.3, GROUND - 6, 0.5, 2.8);
  ctx.fillRect(x + 0.3, GROUND - 6.3, 0.6, 3.2);
  ctx.fillRect(x - 1, GROUND - 3.5, 2, 0.45);
}

function pagoda(ctx: Ctx) {
  const x = 3455;
  const h = 25;
  const spire = h * 0.24;
  const tier = (h - spire) / 5;
  wash(ctx, x, GROUND - h * 0.5, 30, "255, 190, 110", 0.2);
  for (let i = 0; i < 5; i++) {
    const y0 = GROUND - i * tier;
    const bw = 7 - i * 0.75;
    glow(ctx, "rgba(255, 160, 90, 0.55)", 2.5);
    ctx.fillStyle = vertical(ctx, y0 - tier, y0, VERMILION);
    ctx.fillRect(x - bw / 2, y0 - tier * 0.6, bw, tier * 0.6);
    noGlow(ctx);
    ctx.fillStyle = "rgba(255, 207, 122, 0.8)";
    ctx.fillRect(x - bw / 2 + 1, y0 - tier * 0.45, bw - 2, tier * 0.22);
    roof(ctx, x, y0 - tier * 0.6, y0 - tier, 14.5 - i * 1.5, TILES);
  }
  ctx.fillStyle = "#e2b04a";
  ctx.fillRect(x - 0.35, GROUND - h, 0.7, spire);
  for (let i = 0; i < 9; i++)
    ctx.fillRect(
      x - 1.1,
      GROUND - h + spire * 0.2 + i * spire * 0.08,
      2.2,
      0.32,
    );
}

function sensoji(ctx: Ctx) {
  wash(ctx, 3470, GROUND - 8, 70, "255, 150, 90", 0.12);
  kaminarimon(ctx);
  pagoda(ctx);
  templeHall(ctx, 3530, 36, 21);
}

function sumida(ctx: Ctx) {
  const l = 3608;
  const r = 3692;
  const deck = GROUND - 1.6;
  const third = (r - l) / 3;
  ctx.fillStyle = "#1b2a44";
  for (const px of [l + third, l + third * 2])
    ctx.fillRect(px - 1, deck, 2, WORLD_H - deck);
  /* the red arches of the bridge */
  glow(ctx, "rgba(230, 70, 45, 0.8)", 2);
  ctx.strokeStyle = "#e0482f";
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  for (let i = 0; i < 3; i++) {
    const a = l + i * third;
    ctx.moveTo(a, deck);
    ctx.quadraticCurveTo(a + third / 2, deck - 15, a + third, deck);
  }
  ctx.stroke();
  noGlow(ctx);
  ctx.strokeStyle = "rgba(224, 72, 47, 0.55)";
  ctx.lineWidth = 0.25;
  ctx.beginPath();
  for (let i = 0; i < 3; i++) {
    const a = l + i * third;
    for (let t = 0.15; t < 0.9; t += 0.12) {
      const hx = a + third * t;
      ctx.moveTo(hx, deck);
      ctx.lineTo(hx, deck - 30 * t * (1 - t));
    }
  }
  ctx.stroke();
  ctx.fillStyle = "#7d2216";
  ctx.fillRect(l - 2, deck, r - l + 4, 1.4);
  ctx.fillStyle = "#ffd98a";
  for (let lx = l; lx <= r; lx += 7)
    ctx.fillRect(lx - 0.3, deck - 0.6, 0.6, 0.6);

  /* a yakatabune, lanterns along its roof */
  const bx = 3646;
  const by = GROUND + 2.6;
  ctx.fillStyle = "#2b1d14";
  ctx.beginPath();
  ctx.moveTo(bx - 7, by);
  ctx.lineTo(bx + 7.5, by);
  ctx.lineTo(bx + 6, by + 2);
  ctx.lineTo(bx - 6, by + 2);
  ctx.fill();
  ctx.fillStyle = "#3a2a1c";
  ctx.fillRect(bx - 5.5, by - 3, 11, 3);
  glow(ctx, "rgba(255, 200, 120, 0.9)", 2);
  ctx.fillStyle = "#ffcf7a";
  ctx.fillRect(bx - 5, by - 2.4, 10, 1.6);
  noGlow(ctx);
  ctx.fillStyle = "#1c140e";
  ctx.fillRect(bx - 6, by - 3.6, 12, 0.6);
  glow(ctx, "rgba(255, 70, 50, 0.9)", 1.5);
  ctx.fillStyle = "#ff4d3d";
  for (let lx = bx - 5.4; lx < bx + 6; lx += 1.8) {
    ctx.beginPath();
    ctx.arc(lx, by - 3.9, 0.42, 0, TAU);
    ctx.fill();
  }
  noGlow(ctx);
  ctx.fillStyle = "rgba(255, 207, 122, 0.22)";
  for (let i = 0; i < 4; i++)
    ctx.fillRect(bx - 5 + i * 0.6, by + 2.6 + i * 1.5, 10 - i * 1.2, 0.4);
}

function asahi(ctx: Ctx, rand: () => number) {
  const x = 3742;
  ctx.fillStyle = "#0b0e15";
  ctx.beginPath();
  ctx.moveTo(x - 6, GROUND);
  ctx.lineTo(x - 7.5, GROUND - 9);
  ctx.lineTo(x + 7.5, GROUND - 9);
  ctx.lineTo(x + 6, GROUND);
  ctx.fill();
  ctx.fillStyle = "rgba(148, 197, 255, 0.18)";
  ctx.fillRect(x - 7.5, GROUND - 9, 15, 0.4);
  /* the golden flame on the roof */
  const gold = ctx.createLinearGradient(x - 6, GROUND - 16, x + 9, GROUND - 9);
  gold.addColorStop(0, "#ffe08a");
  gold.addColorStop(1, "#d39522");
  glow(ctx, "rgba(255, 200, 80, 0.8)", 4);
  ctx.fillStyle = gold;
  ctx.beginPath();
  ctx.moveTo(x - 6, GROUND - 9.4);
  ctx.bezierCurveTo(
    x - 4,
    GROUND - 15,
    x + 4,
    GROUND - 13.6,
    x + 9.5,
    GROUND - 16.6,
  );
  ctx.bezierCurveTo(
    x + 5,
    GROUND - 11.6,
    x + 1,
    GROUND - 9.8,
    x + 2,
    GROUND - 9,
  );
  ctx.closePath();
  ctx.fill();
  /* the gold-glass tower with its white top */
  const tx = x + 18;
  const th = 24;
  ctx.fillStyle = vertical(ctx, GROUND - th, GROUND, ["#f6cd60", "#a8721a"]);
  ctx.fillRect(tx - 5, GROUND - th, 10, th);
  noGlow(ctx);
  ctx.fillStyle = "rgba(255, 244, 210, 0.3)";
  for (let yy = GROUND - th + 4; yy < GROUND - 1; yy += 2.2)
    ctx.fillRect(tx - 5, yy, 10, 0.3);
  ctx.fillStyle = "#f5f1e6";
  ctx.fillRect(tx - 5, GROUND - th, 10, 3.2);
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.arc(tx - 3.8 + i * 2.5, GROUND - th, 1 + rand() * 0.6, Math.PI, 0);
    ctx.fill();
  }
}

function skytreeSite(ctx: Ctx, bl: Blinker[]) {
  skytree(ctx, 3960, GROUND, 148, bl);
}

/** Rainbow Bridge, its Shibaura loop and the ramp down to Odaiba. */
function rainbow(ctx: Ctx, rand: () => number) {
  const deck = GROUND - 8;
  ctx.strokeStyle = "#0c1d3a";
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(4340, GROUND - 0.6);
  ctx.quadraticCurveTo(4390, deck + 1, 4412, deck + 1.6);
  ctx.moveTo(4818, deck + 1.6);
  ctx.quadraticCurveTo(4850, deck + 1, 4890, GROUND - 0.6);
  ctx.stroke();
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.ellipse(4366, GROUND - 4.6, 17, 4, 0, 0, TAU);
  ctx.stroke();
  ctx.fillStyle = "#1b2a44";
  for (const px of [4352, 4366, 4380, 4398, 4830, 4850, 4868]) {
    ctx.fillRect(
      px - 0.6,
      GROUND - 4,
      1.2,
      4 + (px > 4390 && px < 4830 ? 12 : 0),
    );
  }
  ctx.fillStyle = "#ffd98a";
  for (let a = 0; a < TAU; a += TAU / 22) {
    ctx.fillRect(
      4366 + Math.cos(a) * 17 - 0.25,
      GROUND - 4.6 + Math.sin(a) * 4 - 0.25,
      0.5,
      0.5,
    );
  }
  ctx.fillStyle = "#16263f";
  ctx.fillRect(4406, deck, 6, GROUND + 3 - deck);
  ctx.fillRect(4818, deck, 6, GROUND + 3 - deck);
  rainbowBridge(ctx, 4420, 4810, GROUND + 2, rand, false);
}

function fujiTV(ctx: Ctx, rand: () => number) {
  const x = 4990;
  const h = 32;
  const y = (f: number) => GROUND - h * f;
  const frame = new Path2D();
  frame.rect(x - 17, y(0.92), 9, h * 0.92);
  frame.rect(x + 8, y(1), 9, h);
  for (const f of [0.14, 0.4, 0.64]) frame.rect(x - 8, y(f) - 2.6, 16, 2.6);
  wash(ctx, x, y(0.6), 40, "200, 225, 255", 0.12);
  glow(ctx, "rgba(200, 225, 255, 0.5)", 3);
  ctx.fillStyle = vertical(ctx, y(1), GROUND, ["#c6d0de", "#66768f"]);
  ctx.fill(frame);
  noGlow(ctx);
  ctx.save();
  ctx.clip(frame);
  for (let gx = x - 17; gx < x + 17; gx += 2.2) {
    for (let gy = y(1); gy < GROUND; gy += 2.2) {
      if (rand() < 0.45) {
        ctx.globalAlpha = 0.35 + rand() * 0.45;
        ctx.fillStyle = rand() < 0.5 ? "#9fd4ff" : "#ffe9b8";
        ctx.fillRect(gx + 0.4, gy + 0.4, 1.4, 1.4);
      }
    }
  }
  ctx.globalAlpha = 1;
  ctx.strokeStyle = "rgba(30, 45, 70, 0.6)";
  ctx.lineWidth = 0.3;
  ctx.beginPath();
  for (let gx = x - 17; gx <= x + 17; gx += 2.2) {
    ctx.moveTo(gx, y(1));
    ctx.lineTo(gx, GROUND);
  }
  for (let gy = y(1); gy <= GROUND; gy += 2.2) {
    ctx.moveTo(x - 17, gy);
    ctx.lineTo(x + 17, gy);
  }
  ctx.stroke();
  ctx.restore();
  /* the titanium sphere */
  const cy = y(0.8);
  glow(ctx, "rgba(230, 240, 255, 0.8)", 4);
  const s = ctx.createRadialGradient(x - 2, cy - 2, 0.5, x, cy, 6.4);
  s.addColorStop(0, "#f6f9ff");
  s.addColorStop(1, "#8a98b0");
  ctx.fillStyle = s;
  ctx.beginPath();
  ctx.arc(x, cy, 6.2, 0, TAU);
  ctx.fill();
  noGlow(ctx);
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, cy, 6.2, 0, TAU);
  ctx.clip();
  ctx.fillStyle = "rgba(40, 60, 90, 0.3)";
  for (let yy = cy - 6; yy < cy + 6; yy += 1.6)
    ctx.fillRect(x - 7, yy, 14, 0.3);
  ctx.restore();
}

function bigSight(ctx: Ctx, rand: () => number) {
  const x = 5260;
  ctx.fillStyle = "#0e2244";
  ctx.fillRect(x - 15, GROUND - 8, 30, 8);
  windowGrid(ctx, rand, x - 15, GROUND - 9, 30, 9, 0.7, 0.8);
  ctx.fillStyle = "#4a5a72";
  for (const lx of [-9.5, 3]) ctx.fillRect(x + lx - 0.8, GROUND - 9.6, 1.6, 2);
  const pyramid = (cx: number, bottom: number, colors: [string, string]) => {
    const p = new Path2D();
    p.moveTo(cx - 6.5, bottom - 10);
    p.lineTo(cx + 6.5, bottom - 10);
    p.lineTo(cx + 2, bottom);
    p.lineTo(cx - 2, bottom);
    p.closePath();
    ctx.fillStyle = vertical(ctx, bottom - 10, bottom, colors);
    ctx.fill(p);
    ctx.save();
    ctx.clip(p);
    ctx.fillStyle = "rgba(20, 30, 50, 0.35)";
    for (let yy = bottom - 10; yy < bottom; yy += 1.6)
      ctx.fillRect(cx - 7, yy, 14, 0.3);
    ctx.restore();
  };
  pyramid(x - 3, GROUND - 9.4, ["#59677d", "#2c3647"]);
  pyramid(x + 9.5, GROUND - 9.4, ["#59677d", "#2c3647"]);
  glow(ctx, "rgba(200, 225, 255, 0.45)", 3);
  pyramid(x - 9.5, GROUND - 8.6, ["#c3cddb", "#6b7b93"]);
  pyramid(x + 3, GROUND - 8.6, ["#c3cddb", "#6b7b93"]);
  noGlow(ctx);
}

function gateBridge(ctx: Ctx) {
  const l = 5560;
  const r = 5960;
  const mid = (l + r) / 2;
  const deck = GROUND - 12;
  const chord: [number, number][] = [
    [l, deck - 1],
    [l + 70, deck - 7],
    [l + 120, deck - 14],
    [l + 160, deck - 17.5],
    [mid, deck - 8.5],
    [r - 160, deck - 17.5],
    [r - 120, deck - 14],
    [r - 70, deck - 7],
    [r, deck - 1],
  ];
  const top = (x: number) => {
    for (let i = 1; i < chord.length; i++) {
      const [x0, y0] = chord[i - 1];
      const [x1, y1] = chord[i];
      if (x <= x1) return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
    }
    return deck;
  };
  /* piers and the approach viaducts dropping to the shores */
  ctx.fillStyle = "#22324d";
  for (let px = l - 60; px <= r + 60; px += 30) {
    const wide = Math.abs(px - (l + 120)) < 16 || Math.abs(px - (r - 120)) < 16;
    const dy =
      px < l ? ((l - px) / 70) * 11 : px > r ? ((px - r) / 70) * 11 : 0;
    ctx.fillRect(
      px - (wide ? 2 : 0.8),
      deck + dy,
      wide ? 4 : 1.6,
      WORLD_H - deck - dy,
    );
  }
  ctx.strokeStyle = "#0c1d3a";
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(l - 70, GROUND - 1);
  ctx.lineTo(l, deck + 0.9);
  ctx.lineTo(r, deck + 0.9);
  ctx.lineTo(r + 70, GROUND - 1);
  ctx.stroke();
  /* the two "dinosaurs" of truss, lit white */
  glow(ctx, "rgba(200, 230, 255, 0.85)", 2);
  ctx.strokeStyle = "rgba(225, 240, 255, 0.9)";
  ctx.lineWidth = 0.45;
  ctx.beginPath();
  chord.forEach(([cx, cy], i) => (i ? ctx.lineTo(cx, cy) : ctx.moveTo(cx, cy)));
  ctx.moveTo(l, deck);
  ctx.lineTo(r, deck);
  ctx.stroke();
  noGlow(ctx);
  ctx.strokeStyle = "rgba(210, 232, 255, 0.5)";
  ctx.lineWidth = 0.25;
  ctx.beginPath();
  for (let x = l; x < r; x += 6) {
    ctx.moveTo(x, top(x));
    ctx.lineTo(x + 3, deck);
    ctx.lineTo(x + 6, top(x + 6));
    ctx.moveTo(x, top(x));
    ctx.lineTo(x, deck);
  }
  ctx.stroke();
  ctx.fillStyle = "#ffd98a";
  for (let x = l - 60; x < r + 60; x += 8) {
    const dy = x < l ? ((l - x) / 70) * 11 : x > r ? ((x - r) / 70) * 11 : 0;
    ctx.fillRect(x - 0.25, deck - 0.4 + dy, 0.5, 0.5);
  }
}

function hanedaTerminal(ctx: Ctx, rand: () => number, bl: Blinker[]) {
  /* the maintenance hangar */
  const hx = 6770;
  ctx.fillStyle = vertical(ctx, GROUND - 13, GROUND, ["#22365a", "#0d1c38"]);
  ctx.beginPath();
  ctx.moveTo(hx - 24, GROUND);
  ctx.lineTo(hx - 24, GROUND - 9);
  ctx.quadraticCurveTo(hx, GROUND - 15, hx + 24, GROUND - 9);
  ctx.lineTo(hx + 24, GROUND);
  ctx.fill();
  glow(ctx, "rgba(235, 242, 255, 0.7)", 3);
  ctx.fillStyle = "rgba(225, 235, 250, 0.75)";
  ctx.fillRect(hx - 19, GROUND - 7.6, 38, 7.6);
  noGlow(ctx);
  ctx.fillStyle = "#e6edf6";
  ctx.beginPath();
  ctx.moveTo(hx + 6, GROUND - 3);
  ctx.lineTo(hx + 10.4, GROUND - 7.4);
  ctx.lineTo(hx + 12.6, GROUND - 7.4);
  ctx.lineTo(hx + 12, GROUND - 3);
  ctx.fill();
  ctx.fillRect(hx - 14, GROUND - 3.6, 26, 2.4);

  /* terminals under gently curved roofs */
  for (const [a, b] of [
    [6880, 7040],
    [7060, 7180],
    [7240, 7340],
  ]) {
    ctx.fillStyle = "#0e1f3d";
    ctx.fillRect(a, GROUND - 7, b - a, 7);
    windowGrid(ctx, rand, a, GROUND - 8, b - a, 8, 0.75, 0.85);
    ctx.fillStyle = "#1b3157";
    ctx.beginPath();
    ctx.moveTo(a - 2, GROUND - 7);
    ctx.quadraticCurveTo((a + b) / 2, GROUND - 12.5, b + 2, GROUND - 7);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "rgba(200, 225, 255, 0.35)";
    ctx.lineWidth = 0.3;
    ctx.beginPath();
    ctx.moveTo(a - 2, GROUND - 7);
    ctx.quadraticCurveTo((a + b) / 2, GROUND - 12.5, b + 2, GROUND - 7);
    ctx.stroke();
  }
  /* airliners at the gates, tails up */
  const stripes = ["#1fa3e8", "#12347a", "#e6edf6", "#9aa7b8"];
  for (let tx = 6896; tx < 7330; tx += 31) {
    if (Math.abs(tx - 7210) < 14) continue;
    ctx.fillStyle = "#dfe6ef";
    ctx.fillRect(tx - 15, GROUND - 5, 22, 2.4);
    ctx.beginPath();
    ctx.moveTo(tx, GROUND - 4.6);
    ctx.lineTo(tx + 4.4, GROUND - 13);
    ctx.lineTo(tx + 7, GROUND - 13);
    ctx.lineTo(tx + 6.6, GROUND - 4.6);
    ctx.fill();
    ctx.fillStyle = stripes[Math.floor(rand() * stripes.length)];
    ctx.beginPath();
    ctx.moveTo(tx + 3.4, GROUND - 11);
    ctx.lineTo(tx + 4.4, GROUND - 13);
    ctx.lineTo(tx + 7, GROUND - 13);
    ctx.lineTo(tx + 6.85, GROUND - 11);
    ctx.fill();
    ctx.fillStyle = "#f87171";
    ctx.fillRect(tx - 6, GROUND - 5.6, 0.8, 0.6);
  }
  /* the control tower */
  const x = 7210;
  ctx.fillStyle = vertical(ctx, GROUND - 26, GROUND, ["#cdd6e3", "#7a89a1"]);
  ctx.beginPath();
  ctx.moveTo(x - 2.6, GROUND);
  ctx.lineTo(x - 1.7, GROUND - 26);
  ctx.lineTo(x + 1.7, GROUND - 26);
  ctx.lineTo(x + 2.6, GROUND);
  ctx.fill();
  glow(ctx, "rgba(110, 255, 210, 0.8)", 3);
  ctx.fillStyle = "rgba(130, 255, 220, 0.85)";
  ctx.beginPath();
  ctx.moveTo(x - 4.4, GROUND - 26);
  ctx.lineTo(x - 5, GROUND - 30.5);
  ctx.lineTo(x + 5, GROUND - 30.5);
  ctx.lineTo(x + 4.4, GROUND - 26);
  ctx.fill();
  noGlow(ctx);
  ctx.fillStyle = "rgba(20, 50, 60, 0.6)";
  for (let mx = x - 4; mx < x + 4.5; mx += 2)
    ctx.fillRect(mx, GROUND - 30.5, 0.3, 4.5);
  ctx.fillStyle = "#dfe6ef";
  ctx.fillRect(x - 4.6, GROUND - 31.8, 9.2, 1.3);
  ctx.fillRect(x - 3.6, GROUND - 26.4, 7.2, 0.8);
  ctx.fillRect(x - 0.25, GROUND - 36, 0.5, 4.2);
  beacon(bl, x, GROUND - 36, 0.1);
}

/** Runway 16R with its lights, and the approach-light piers out over the bay. */
function hanedaRunway(ctx: Ctx) {
  const { from, to } = RUNWAY;
  ctx.fillStyle = "#0a1220";
  ctx.fillRect(from, GROUND, to - from, 4.6);
  ctx.fillStyle = "rgba(235, 240, 250, 0.55)";
  for (let x = from + 20; x < to - 10; x += 12)
    ctx.fillRect(x, GROUND + 1.9, 6, 0.4);
  for (let x = from + 2; x < from + 14; x += 1.4)
    ctx.fillRect(x, GROUND + 0.6, 0.7, 3.4);
  for (const x of [AIM - 6, AIM + 6]) ctx.fillRect(x, GROUND + 1.1, 4.5, 1.2);
  glow(ctx, "rgba(255, 250, 235, 0.9)", 1.6);
  ctx.fillStyle = "#fffbea";
  for (let x = from + 7; x < to; x += 7) {
    ctx.beginPath();
    ctx.arc(x, GROUND - 0.4, 0.38, 0, TAU);
    ctx.fill();
  }
  noGlow(ctx);
  const ends: [number, string][] = [
    [from, "#4ade80"],
    [to, "#f87171"],
  ];
  for (const [x, color] of ends) {
    glow(ctx, color, 2);
    ctx.fillStyle = color;
    for (let i = -1.5; i <= 1.5; i++) {
      ctx.beginPath();
      ctx.arc(x + i * 1.2, GROUND - 0.5, 0.45, 0, TAU);
      ctx.fill();
    }
    noGlow(ctx);
  }
  /* blue taxiway edge lights below the runway */
  glow(ctx, "rgba(80, 140, 255, 0.9)", 1.6);
  ctx.fillStyle = "#6ea8ff";
  for (let x = 6672; x < 7452; x += 9) ctx.fillRect(x, GROUND + 7.6, 0.6, 0.6);
  noGlow(ctx);
  /* approach lights on piers over the water */
  for (let x = ALS.from; x < ALS.to; x += ALS.step) {
    ctx.fillStyle = "#1e2b40";
    ctx.fillRect(x - 0.25, GROUND - 1.4, 0.5, WORLD_H - GROUND + 1.4);
    glow(ctx, "rgba(255, 246, 221, 0.85)", 1.6);
    ctx.fillStyle = "#fff6dd";
    const wide = x === ALS.from + 30;
    ctx.fillRect(x - (wide ? 3 : 0.9), GROUND - 1.8, wide ? 6 : 1.8, 0.5);
    noGlow(ctx);
  }
}

/* ── features and filler ───────────────────────────────────── */

type Feature = {
  l: number;
  r: number;
  /** 0 behind the back street, 1 between the streets, 2 over the ground band. */
  layer: 0 | 1 | 2;
  /** Height limits for the filler streets across [l, r] (or `span`) so the landmark reads. */
  caps?: { back: number; front: number; span?: [number, number] };
  paint: (ctx: Ctx, rand: () => number, blinkers: Blinker[]) => void;
};

const FEATURES: Feature[] = [
  {
    l: 398,
    r: 462,
    layer: 0,
    caps: { back: 20, front: 9, span: [412, 448] },
    paint: (ctx, rand, bl) => {
      wash(ctx, 430, at(30), 30, TOWER_LIGHT, 0.12);
      metroGov(ctx, rand, 430, GROUND, 57);
      beacon(bl, 421.5, at(57));
      beacon(bl, 438.5, at(57), 0.5);
    },
  },
  {
    l: 537,
    r: 593,
    layer: 0,
    caps: { back: 16, front: 9, span: [556, 574] },
    paint: (ctx, _, bl) => {
      wash(ctx, 565, at(26), 26, TOWER_LIGHT, 0.12);
      cocoonTower(ctx, 565, GROUND, 48);
      beacon(bl, 565, at(48), 0.3);
    },
  },
  {
    l: 670,
    r: 730,
    layer: 0,
    caps: { back: 20, front: 9, span: [692, 708] },
    paint: (ctx, rand, bl) => {
      wash(ctx, 700, at(34), 28, TOWER_LIGHT, 0.12);
      docomoTower(ctx, rand, 700, GROUND, 64);
      beacon(bl, 700, at(64), 0.7);
    },
  },
  { l: 820, r: 1080, layer: 1, caps: { back: 0, front: 0 }, paint: meijiJingu },
  {
    l: 1210,
    r: 1270,
    layer: 0,
    caps: { back: 18, front: 0, span: [1180, 1260] },
    paint: scrambleSquare,
  },
  { l: 1176, r: 1262, layer: 1, paint: shibuyaStreet },
  { l: 1140, r: 1190, layer: 2, paint: scramble },
  {
    l: 1468,
    r: 1532,
    layer: 0,
    caps: { back: 18, front: 10, span: [1480, 1520] },
    paint: moriTower,
  },
  {
    l: 1658,
    r: 1722,
    layer: 0,
    caps: { back: 22, front: 10, span: [1674, 1706] },
    paint: azabudai,
  },
  {
    l: 1870,
    r: 1975,
    layer: 1,
    caps: { back: 9, front: 0, span: [1886, 1966] },
    paint: shibaPark,
  },
  {
    l: 1960,
    r: 2100,
    layer: 0,
    caps: { back: 12, front: 6, span: [2006, 2054] },
    paint: (ctx, _, bl) => tokyoTower(ctx, 2030, GROUND, 78, bl),
  },
  {
    l: 2168,
    r: 2490,
    layer: 1,
    caps: { back: 0, front: 0 },
    paint: imperialPalace,
  },
  { l: 2186, r: 2304, layer: 2, paint: palaceMoat },
  {
    l: 2580,
    r: 2720,
    layer: 1,
    caps: { back: 60, front: 0, span: [2600, 2700] },
    paint: tokyoStation,
  },
  {
    l: 2856,
    r: 2924,
    layer: 1,
    caps: { back: 22, front: 0, span: [2874, 2906] },
    paint: wako,
  },
  {
    l: 3120,
    r: 3290,
    layer: 1,
    caps: { back: 14, front: 0, span: [3126, 3278] },
    paint: akihabara,
  },
  {
    l: 3376,
    r: 3552,
    layer: 1,
    caps: { back: 9, front: 0, span: [3376, 3552] },
    paint: (ctx) => sensoji(ctx),
  },
  { l: 3600, r: 3700, layer: 2, paint: (ctx) => sumida(ctx) },
  {
    l: 3726,
    r: 3770,
    layer: 1,
    caps: { back: 8, front: 0, span: [3734, 3766] },
    paint: asahi,
  },
  {
    l: 3910,
    r: 4010,
    layer: 0,
    caps: { back: 14, front: 8, span: [3940, 3980] },
    paint: (ctx, _, bl) => skytreeSite(ctx, bl),
  },
  { l: 4320, r: 4900, layer: 2, paint: rainbow },
  {
    l: 4950,
    r: 5030,
    layer: 1,
    caps: { back: 14, front: 0, span: [4970, 5010] },
    paint: fujiTV,
  },
  {
    l: 5240,
    r: 5280,
    layer: 1,
    caps: { back: 10, front: 0 },
    paint: bigSight,
  },
  { l: 5488, r: 6032, layer: 2, paint: (ctx) => gateBridge(ctx) },
  { l: 6740, r: 7350, layer: 1, paint: hanedaTerminal },
  {
    l: ALS.from - 4,
    r: RUNWAY.to + 4,
    layer: 2,
    paint: (ctx) => hanedaRunway(ctx),
  },
];

const backStreet = (
  h: [number, number],
  extra: Partial<Style> = {},
): Style => ({
  base: GROUND,
  h,
  w: [9, 20],
  body: ["#14305c", "#0b1d3e"],
  lit: 0.32,
  windowAlpha: 0.7,
  beacon: 0.28,
  ...extra,
});

const frontStreet = (h: [number, number], neon: number): Style => ({
  base: GROUND + 1,
  h,
  w: [7, 15],
  body: ["#0a1833", "#050d1e"],
  lit: 0.42,
  windowAlpha: 0.85,
  beacon: 0,
  neon,
});

const GLASS = {
  body: ["#1c4377", "#0d2650"] as [string, string],
  lit: 0.55,
  windowAlpha: 0.8,
};

/** The filler city between landmarks, a back and a front street per district. */
const DISTRICTS: { from: number; to: number; back: Style; front: Style }[] = [
  {
    from: -40,
    to: 330,
    back: backStreet([6, 22]),
    front: frontStreet([4, 10], 0.05),
  },
  {
    from: 330,
    to: 822,
    back: backStreet([14, 34]),
    front: frontStreet([5, 14], 0.25),
  },
  {
    from: 1078,
    to: 1400,
    back: backStreet([12, 34]),
    front: frontStreet([5, 13], 0.75),
  },
  {
    from: 1400,
    to: 1888,
    back: backStreet([14, 40]),
    front: frontStreet([4, 12], 0.25),
  },
  {
    from: 1888,
    to: 2168,
    back: backStreet([8, 24]),
    front: frontStreet([3, 9], 0.1),
  },
  {
    from: 2490,
    to: 2810,
    back: backStreet([28, 50], GLASS),
    front: frontStreet([3, 7], 0.1),
  },
  {
    from: 2810,
    to: 3060,
    back: backStreet([12, 28]),
    front: frontStreet([6, 14], 0.65),
  },
  {
    from: 3060,
    to: 3330,
    back: backStreet([10, 30]),
    front: frontStreet([6, 16], 1),
  },
  {
    from: 3330,
    to: 3600,
    back: backStreet([6, 16]),
    front: frontStreet([3, 8], 0.3),
  },
  {
    from: 3700,
    to: 4160,
    back: backStreet([8, 24]),
    front: frontStreet([3, 10], 0.2),
  },
  {
    from: 4160,
    to: 4390,
    back: backStreet([18, 44]),
    front: frontStreet([3, 8], 0.1),
  },
  {
    from: 4830,
    to: 5480,
    back: backStreet([6, 18]),
    front: frontStreet([3, 8], 0.2),
  },
];

type Lot = { x: number; w: number; h: number; seed: number; style: Style };

let lotCache: { back: Lot[]; front: Lot[] } | null = null;

function lots() {
  if (lotCache) return lotCache;
  const back: Lot[] = [];
  const front: Lot[] = [];
  DISTRICTS.forEach((d, i) => {
    for (const row of ["back", "front"] as const) {
      const style = d[row];
      const rand = seeded(1000 + i * 2 + (row === "back" ? 0 : 1));
      let x = d.from;
      while (x < d.to - 3) {
        const w = Math.min(
          style.w[0] + (style.w[1] - style.w[0]) * rand(),
          d.to - x,
        );
        let h = style.h[0] + (style.h[1] - style.h[0]) * Math.pow(rand(), 1.4);
        for (const f of FEATURES) {
          if (!f.caps) continue;
          const [l, r] = f.caps.span ?? [f.l, f.r];
          if (x + w > l && x < r) h = Math.min(h, f.caps[row]);
        }
        const seed = Math.floor(rand() * 1e9);
        if (h > 2)
          (row === "back" ? back : front).push({ x, w, h, seed, style });
        x += w + rand() * (row === "back" ? 2.4 : 3.4);
      }
    }
  });
  return (lotCache = { back, front });
}

/* ── ground band ───────────────────────────────────────────── */

/** Deterministic 0…1 noise for a world position. */
const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

function water(ctx: Ctx, rand: () => number, from: number, to: number) {
  ctx.fillStyle = vertical(ctx, GROUND, WORLD_H, ["#08203f", "#030d22"]);
  ctx.fillRect(from, GROUND, to - from, WORLD_H - GROUND);
  ctx.fillStyle = "rgba(148, 197, 255, 0.22)";
  ctx.fillRect(from, GROUND, to - from, 0.4);
  for (let i = 0; i < (to - from) / 5; i++) {
    ctx.globalAlpha = 0.15 + rand() * 0.35;
    ctx.fillStyle = rand() < 0.6 ? "#ffd98a" : "#e8f1ff";
    ctx.fillRect(
      from + rand() * (to - from),
      GROUND + 1.2 + rand() * 10,
      1 + rand() * 3,
      0.35,
    );
  }
  ctx.globalAlpha = 1;
}

function groundBand(ctx: Ctx, a: number, b: number) {
  for (const { from, to, kind } of groundRuns(a, b)) {
    const w = to - from;
    if (kind === "water") {
      water(ctx, seeded(Math.floor(from)), from, to);
      continue;
    }
    ctx.fillStyle =
      kind === "park" ? "#03100c" : kind === "airport" ? "#040a16" : "#040b19";
    ctx.fillRect(from, GROUND, w, WORLD_H - GROUND);
    ctx.fillStyle =
      kind === "park"
        ? "rgba(110, 231, 183, 0.14)"
        : "rgba(148, 197, 255, 0.3)";
    ctx.fillRect(from, GROUND, w, 0.5);
    if (kind !== "road") continue;
    ctx.fillStyle = "rgba(255, 255, 255, 0.07)";
    for (let x = Math.ceil(from / 6) * 6; x < to; x += 6)
      ctx.fillRect(x, GROUND + 5.4, 3, 0.3);
    ctx.fillStyle = "rgba(252, 211, 77, 0.35)";
    for (let x = Math.ceil(from / 14) * 14; x < to; x += 14) {
      if (hash(x) < 0.12) continue;
      ctx.fillRect(x, GROUND - 2.6, 0.4, 2.6);
      ctx.fillRect(x - 0.6, GROUND - 2.8, 1.6, 0.5);
    }
  }
}

/* ── painting ──────────────────────────────────────────────── */

/** Paints chunk `index` (a little wider than CHUNK, so neighbours overlap without seams). */
export function paintChunk(index: number, k: number) {
  const x0 = index * CHUNK;
  const { canvas, ctx } = surface(CHUNK + 2, WORLD_H, k);
  ctx.translate(-x0, 0);
  const all: Blinker[] = [];
  const a = x0 - 8;
  const b = x0 + CHUNK + 10;
  const hits = (l: number, r: number) => r > a && l < b;
  const features = (layer: number) =>
    FEATURES.forEach((f, i) => {
      if (f.layer === layer && hits(f.l, f.r))
        f.paint(ctx, seeded(7919 * (i + 1)), all);
    });
  const paintLots = (list: Lot[]) => {
    for (const lot of list) {
      if (hits(lot.x - 6, lot.x + lot.w + 6)) {
        building(ctx, seeded(lot.seed), lot.x, lot.w, lot.h, lot.style, all);
      }
    }
  };
  const { back, front } = lots();
  features(0);
  paintLots(back);
  features(1);
  paintLots(front);
  groundBand(ctx, x0 - 2, x0 + CHUNK + 4);
  features(2);
  return {
    canvas,
    blinkers: all.filter((bl) => bl.x >= x0 && bl.x < x0 + CHUNK),
  };
}

/** Distant city behind the route: two slow parallax strips without landmarks. */
export function backdropLayers(k: number): Layer[] {
  const strip = (
    width: number,
    factor: number,
    seed: number,
    style: Style,
  ): Layer => {
    const blinkers: Blinker[] = [];
    const { canvas, ctx } = surface(width, WORLD_H, k);
    street(ctx, seeded(seed), width, style, [], blinkers);
    return { canvas, width, factor, blinkers };
  };
  return [
    strip(1200, 0.1, 71, {
      base: 180,
      h: [6, 36],
      w: [7, 18],
      body: ["#162f5c", "#0e2246"],
      lit: 0.2,
      windowAlpha: 0.45,
      beacon: 0.2,
    }),
    strip(1400, 0.28, 83, {
      base: 189,
      h: [8, 36],
      w: [9, 22],
      body: ["#10244b", "#091733"],
      lit: 0.26,
      windowAlpha: 0.6,
      beacon: 0.25,
    }),
  ];
}
