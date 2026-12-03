/*
 * Seeded force layout, ported from SSCIM's supplier network (github.com/RailgunBreaker/sscim).
 * Nodes are pulled toward a horizontal anchor per level (suppliers left, customers right),
 * settle over a fixed number of cooling steps, and can be pinned while the rest keep relaxing.
 */

const FORCE = {
  iterations: 460,
  repulsion: 9800,
  spring: 0.0075,
  springLength: 118,
  gravity: 0.013,
  gravityAspect: 2.3,
  damping: 0.86,
  tierPull: 0.07,
  width: 760,
  height: 420,
};
const MAX_SPEED = 26;

/** Deterministic 0–1 value from a string (FNV-1a). */
export function seedOf(id: string) {
  let hash = 2166136261;
  for (let i = 0; i < id.length; i += 1) {
    hash ^= id.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0) / 4294967296;
}

export type Bounds = { minX: number; minY: number; w: number; h: number };

export type ForceLayout = ReturnType<typeof createLayout>;

export function createLayout(
  seeds: string[],
  edges: [number, number][],
  anchor: number[],
  dims: { width: number; height: number },
) {
  const s = { ...FORCE, ...dims };
  const n = seeds.length;
  const x = new Float64Array(n);
  const y = new Float64Array(n);
  const vx = new Float64Array(n);
  const vy = new Float64Array(n);
  const deg = new Float64Array(n);
  const pinned = new Uint8Array(n);

  for (let i = 0; i < n; i += 1) {
    const a = seedOf(seeds[i]) * Math.PI * 2;
    const r = 40 + seedOf(`${seeds[i]}#r`) * Math.min(s.width, s.height) * 0.42;
    x[i] = anchor[i] + (seedOf(`${seeds[i]}#x`) - 0.5) * 70;
    y[i] = Math.sin(a) * r;
  }
  for (const [a, b] of edges) {
    deg[a] += 1;
    deg[b] += 1;
  }

  let step = 0;

  const run = (steps: number) => {
    for (let it = 0; it < steps && step < s.iterations; it += 1, step += 1) {
      const t = 1 - step / s.iterations;
      const cool = 0.15 + 0.85 * t * t;
      for (let i = 0; i < n; i += 1) {
        let fx = 0;
        let fy = 0;
        for (let j = 0; j < n; j += 1) {
          if (i === j) continue;
          let dx = x[i] - x[j];
          let dy = y[i] - y[j];
          let d2 = dx * dx + dy * dy;
          if (d2 < 1e-4) {
            dx = (seedOf(`${i}:${j}`) - 0.5) * 0.1;
            dy = 0.1;
            d2 = 0.01;
          }
          const f = s.repulsion / d2;
          const d = Math.sqrt(d2);
          fx += (dx / d) * f;
          fy += (dy / d) * f;
        }
        fx -= x[i] * s.gravity;
        fy -= y[i] * s.gravity * s.gravityAspect;
        fx += (anchor[i] - x[i]) * s.tierPull;
        vx[i] = (vx[i] + fx * cool) * s.damping;
        vy[i] = (vy[i] + fy * cool) * s.damping;
      }
      for (const [a, b] of edges) {
        const dx = x[b] - x[a];
        const dy = y[b] - y[a];
        const d = Math.sqrt(dx * dx + dy * dy) || 1e-3;
        const f = (d - s.springLength) * s.spring * cool;
        vx[a] += (dx / d) * f;
        vy[a] += (dy / d) * f;
        vx[b] -= (dx / d) * f;
        vy[b] -= (dy / d) * f;
      }
      for (let i = 0; i < n; i += 1) {
        if (pinned[i]) {
          vx[i] = 0;
          vy[i] = 0;
          continue;
        }
        vx[i] = Math.max(-MAX_SPEED, Math.min(MAX_SPEED, vx[i]));
        vy[i] = Math.max(-MAX_SPEED, Math.min(MAX_SPEED, vy[i]));
        x[i] += vx[i];
        y[i] += vy[i];
      }
    }
  };

  const bounds = (pad: number, padX = pad): Bounds => {
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (let i = 0; i < n; i += 1) {
      minX = Math.min(minX, x[i]);
      maxX = Math.max(maxX, x[i]);
      minY = Math.min(minY, y[i]);
      maxY = Math.max(maxY, y[i]);
    }
    return {
      minX: minX - padX,
      minY: minY - pad,
      w: maxX - minX + padX * 2,
      h: maxY - minY + pad * 2,
    };
  };

  return {
    x,
    y,
    deg,
    run,
    bounds,
    total: s.iterations,
    /** Pins a node at a point; it stays there while the others relax. */
    place(i: number, px: number, py: number) {
      x[i] = px;
      y[i] = py;
      vx[i] = 0;
      vy[i] = 0;
      pinned[i] = 1;
    },
    unpin: () => pinned.fill(0),
    isPinned: (i: number) => pinned[i] === 1,
    pinnedCount: () => pinned.reduce((sum, p) => sum + p, 0),
    /** Re-opens the last `k` cooling steps so the layout moves again. */
    reheat(k = 90) {
      step = Math.max(0, Math.min(step, s.iterations - k));
    },
    get progress() {
      return step / s.iterations;
    },
    get done() {
      return step >= s.iterations;
    },
  };
}
