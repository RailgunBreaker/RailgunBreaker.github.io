/*
 * The ANA 787-10 (B78X) both flight modes fly, in its own units: nose at x≈260, the
 * fuselage centre line on y=0. It is the old tile's 787-9 outline with the -10's
 * fuselage plugs, +9 behind the wing and +11 ahead of it.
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

/** The point the airliner rotates about: on the centre line, just behind the wing root. */
export const PIVOT = 133;

/** Landing gear legs: where each sits along the fuselage and how low its wheels reach when down. */
export const MAIN_GEAR = { x: 125, bottom: 37.4 };
export const NOSE_GEAR = { x: 236, bottom: 33.8 };

/** Lowest point of a gear leg that is `gear` (0 stowed … 1 down) extended. */
export const gearReach = (leg: { bottom: number }, gear: number) =>
  8 + (leg.bottom - 8) * gear;

type Options = {
  clock: number;
  /** Landing lights cutting ahead through the night. */
  lights: boolean;
  /** Gear extension, 0 stowed … 1 down and locked. */
  gear?: number;
};

const WHEEL = "#1b2433";
const HUB = "#8796ab";
const STRUT = "#c4ceda";

function wheel(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.fillStyle = WHEEL;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = HUB;
  ctx.beginPath();
  ctx.arc(x, y, r * 0.36, 0, Math.PI * 2);
  ctx.fill();
}

function drawGear(ctx: CanvasRenderingContext2D, gear: number) {
  const main = gearReach(MAIN_GEAR, gear) - 4.4;
  const nose = gearReach(NOSE_GEAR, gear) - 3.8;
  ctx.fillStyle = STRUT;
  ctx.fillRect(MAIN_GEAR.x - 1.5, 4, 3, main - 4);
  ctx.fillRect(NOSE_GEAR.x - 1.1, 4, 2.2, nose - 4);
  ctx.fillRect(MAIN_GEAR.x - 9, main - 0.9, 18, 1.8);
  wheel(ctx, MAIN_GEAR.x - 7, main, 4.4);
  wheel(ctx, MAIN_GEAR.x + 7, main, 4.4);
  wheel(ctx, NOSE_GEAR.x, nose, 3.8);
}

/** Draws the airliner with the context already moved onto its own units. */
export function drawAirliner(
  ctx: CanvasRenderingContext2D,
  { clock, lights, gear = 0 }: Options,
) {
  const p = plane();

  if (lights) {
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
  if (gear > 0.04) drawGear(ctx, gear);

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

  /* beacon, tail strobe and the green starboard light */
  if (clock % 1.3 < 0.65) {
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
}
