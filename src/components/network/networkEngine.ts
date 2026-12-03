import { createLayout, type Bounds, type ForceLayout } from "@/lib/forceLayout";
import {
  GROUP_FILL,
  network,
  withinLevel,
  type ChainGroup,
  type NetLink,
  type NetNode,
} from "@/lib/sscim";

/*
 * Imperative SVG renderer for the TSMC network. It runs outside React's render cycle because the
 * layout redraws every animation frame while it settles or while a firm is dragged. Same structure as
 * SSCIM's supplier network: level walk in both directions, a seeded force layout anchored by level,
 * and drag-to-pin, where the held firm stays under the pointer while its neighbours keep relaxing.
 */

const SVG_NS = "http://www.w3.org/2000/svg";
const NODE_STROKE = "#06182e";
const HUB_STROKE = "#e6fffa";
const MAX_LABEL = 22;

type NodeView = {
  g: SVGGElement;
  pt: SVGCircleElement | SVGRectElement;
  pulse: SVGRectElement | null;
  ring: SVGCircleElement | null;
  pin: SVGCircleElement;
  label: SVGTextElement;
  root: boolean;
};

type Gesture = {
  i: number | null;
  x: number;
  y: number;
  moved: boolean;
  id: number;
};

export type NetworkCallbacks = {
  /** Hovered, focused or picked firm (global node index), or null. */
  onFocus: (node: number | null) => void;
  onPins: (count: number) => void;
  /** Text for the status corner: settling progress or the drag hint. */
  statusText: (settling: boolean, progress: number) => string;
  ariaLabel: (node: NetNode) => string;
};

function svgEl<K extends keyof SVGElementTagNameMap>(
  tag: K,
  attrs: Record<string, string | number>,
  parent?: Element,
): SVGElementTagNameMap[K] {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [name, value] of Object.entries(attrs)) {
    el.setAttribute(name, String(value));
  }
  parent?.appendChild(el);
  return el;
}

const shortName = (name: string) =>
  name.length > MAX_LABEL ? `${name.slice(0, MAX_LABEL - 1).trimEnd()}…` : name;

export function createNetworkEngine(
  svg: SVGSVGElement,
  status: HTMLElement,
  callbacks: NetworkCallbacks,
) {
  let cb = callbacks;
  let reduced = false;
  let visible = false;
  let group: ChainGroup | null = null;
  let level = 0;

  let ids: number[] = [];
  let edges: [number, number][] = [];
  let adj: Set<number>[] = [];
  let maxDeg = 1;
  let L: ForceLayout | null = null;
  let box: Bounds | null = null;
  let raf = 0;
  let mode: "idle" | "settle" | "relax" = "idle";
  let gesture: Gesture | null = null;
  let focus: number | null = null;
  let picked: number | null = null;
  let nodeViews: NodeView[] = [];
  let edgeViews: SVGPathElement[] = [];
  let edgeLayer: SVGGElement | null = null;
  let labelLayer: SVGGElement | null = null;

  const nodeOf = (i: number) => network.nodes[ids[i]];
  const inGroup = (i: number) => group === null || nodeOf(i).group === group;

  function build(nextLevel: number) {
    cancelAnimationFrame(raf);
    raf = 0;
    mode = "idle";
    level = nextLevel;

    const keep = network.nodes.map((n, i) => i === 0 || withinLevel(n, level));
    ids = [];
    keep.forEach((k, i) => k && ids.push(i));
    const local = new Map(ids.map((g, i) => [g, i]));
    const links: NetLink[] = network.links.filter(
      (l) => keep[l.supplier] && keep[l.customer],
    );
    edges = links.map((l) => [local.get(l.supplier)!, local.get(l.customer)!]);

    const hops = ids.map((g) => network.nodes[g].hop);
    const minHop = Math.min(...hops);
    const span = Math.max(1, Math.max(...hops) - minHop);
    /* SSCIM sizes: the full layout on a wide card, its compact one on a narrow screen. */
    const roomy = svg.clientWidth >= 700;
    const band = roomy
      ? 330 + Math.sqrt(ids.length) * 16
      : 230 + Math.sqrt(ids.length) * 9;
    const anchor = hops.map((h) => ((h - minHop) / span - 0.5) * 2 * band);
    L = createLayout(
      ids.map((g) => network.nodes[g].id),
      edges,
      anchor,
      roomy ? { width: 1180, height: 660 } : { width: 760, height: 420 },
    );
    adj = ids.map(() => new Set<number>());
    for (const [a, b] of edges) {
      adj[a].add(b);
      adj[b].add(a);
    }
    maxDeg = Math.max(1, ...L.deg.slice(1));
    box = null;
    focus = null;
    picked = null;

    edgeLayer = svgEl("g", {});
    const nodeLayer = svgEl("g", {});
    labelLayer = svgEl("g", { "aria-hidden": "true" });
    edgeViews = edges.map(() =>
      svgEl(
        "path",
        {
          class:
            "fill-none stroke-[rgb(148_197_255/0.26)] transition-opacity duration-200",
        },
        edgeLayer!,
      ),
    );
    nodeViews = ids.map((g, i) => {
      const node = network.nodes[g];
      const root = i === 0;
      const el = svgEl(
        "g",
        {
          class:
            "group/node cursor-grab outline-none transition-opacity duration-200 in-data-dragging:cursor-grabbing",
          tabindex: 0,
          role: "img",
          "data-i": i,
        },
        nodeLayer,
      );
      const pulse = root
        ? svgEl(
            "rect",
            {
              class:
                "animate-hub-pulse fill-none [transform-box:fill-box] origin-center",
              rx: 4,
              stroke: GROUP_FILL[node.group],
            },
            el,
          )
        : null;
      const ring =
        !root && node.frontier & (1 << (level - 1))
          ? svgEl(
              "circle",
              { class: "fill-none stroke-[#a8cff7] opacity-75" },
              el,
            )
          : null;
      const pt = svgEl(
        root ? "rect" : "circle",
        {
          class: "group-focus-visible/node:stroke-white",
          fill: GROUP_FILL[node.group],
          ...(root ? { rx: 4 } : {}),
        },
        el,
      );
      const pin = svgEl(
        "circle",
        { class: "fill-white stroke-[#06182e]", display: "none" },
        el,
      );
      const label = svgEl(
        "text",
        {
          class:
            "pointer-events-none fill-[#dbe7f5] stroke-[#06182e] font-display font-medium [paint-order:stroke] [stroke-linejoin:round]",
          "text-anchor": "middle",
        },
        labelLayer!,
      );
      label.textContent = root ? "TSMC" : shortName(node.name);
      return { g: el, pt, pulse, ring, pin, label, root };
    });
    svg.replaceChildren(edgeLayer, nodeLayer, labelLayer);
    relabel();
    draw(true);
    if (visible) kick("settle");
  }

  /** Greedy label placement: higher-priority firms first, skipping any label that would overlap. */
  function placeLabels(
    order: number[],
    radius: (i: number) => number,
    s: number,
    budget: number,
  ) {
    const placed: { x0: number; x1: number; y0: number; y1: number }[] = [];
    const keep = new Set<number>();
    for (const i of order.slice(0, budget)) {
      const w = (Math.min(MAX_LABEL, nodeOf(i).name.length) * 6 + 4) / s;
      const b = {
        x0: L!.x[i] - w / 2,
        x1: L!.x[i] + w / 2,
        y0: L!.y[i] - radius(i) - 17 / s,
        y1: L!.y[i] - radius(i) - 3 / s,
      };
      if (
        placed.some(
          (p) => !(b.x1 < p.x0 || b.x0 > p.x1 || b.y1 < p.y0 || b.y0 > p.y1),
        )
      ) {
        continue;
      }
      placed.push(b);
      keep.add(i);
    }
    return keep;
  }

  function draw(snap = false) {
    if (!L || !edgeLayer || !labelLayer) return;
    const W = svg.clientWidth || 600;
    const H = svg.clientHeight || 400;

    /* Camera fits the layout, easing toward it; frozen while a firm is dragged. */
    if (!gesture?.moved) {
      const b = L.bounds(46, 84);
      const k = Math.min(W / b.w, H / b.h);
      const target = {
        minX: b.minX - (W / k - b.w) / 2,
        minY: b.minY - (H / k - b.h) / 2,
        w: W / k,
        h: H / k,
      };
      const c = box;
      box =
        !c || snap
          ? target
          : {
              minX: c.minX + (target.minX - c.minX) * 0.2,
              minY: c.minY + (target.minY - c.minY) * 0.2,
              w: c.w + (target.w - c.w) * 0.2,
              h: c.h + (target.h - c.h) * 0.2,
            };
    }
    const view = box!;
    svg.setAttribute(
      "viewBox",
      `${view.minX} ${view.minY} ${view.w} ${view.h}`,
    );
    const s = W / view.w;
    const layout = L;
    const radius = (i: number) =>
      (i === 0 ? 11 : 4 + 6.5 * Math.sqrt(layout.deg[i] / maxDeg)) / s;
    const near = focus === null ? null : new Set([focus, ...adj[focus]]);
    const lit = (i: number) => (near ? near.has(i) : i === 0 || inGroup(i));

    edgeLayer.setAttribute("stroke-width", String(1.1 / s));
    labelLayer.setAttribute("font-size", String(10.5 / s));
    labelLayer.setAttribute("stroke-width", String(3 / s));

    edges.forEach(([a, b], e) => {
      const ax = layout.x[a];
      const ay = layout.y[a];
      const bx = layout.x[b];
      const by = layout.y[b];
      const dx = bx - ax;
      const dy = by - ay;
      const d = Math.hypot(dx, dy) || 1;
      const cx = (ax + bx) / 2 - (dy / d) * d * 0.09;
      const cy = (ay + by) / 2 + (dx / d) * d * 0.09;
      const al = Math.hypot(cx - ax, cy - ay) || 1;
      const bl = Math.hypot(bx - cx, by - cy) || 1;
      const ap = Math.min(radius(a) + 2 / s, d / 3);
      const bp = Math.min(radius(b) + 3 / s, d / 3);
      const el = edgeViews[e];
      el.setAttribute(
        "d",
        `M${ax + ((cx - ax) / al) * ap} ${ay + ((cy - ay) / al) * ap} Q${cx} ${cy} ${bx - ((bx - cx) / bl) * bp} ${by - ((by - cy) / bl) * bp}`,
      );
      const on = focus !== null && (a === focus || b === focus);
      const dim = near ? !on : group !== null && !(inGroup(a) && inGroup(b));
      el.style.opacity = on ? "1" : dim ? "0.1" : "";
      el.style.stroke = on ? "#e0f0ff" : "";
    });

    const order = ids
      .map((_, i) => i)
      .sort(
        (a, b) =>
          (a === 0 ? -1 : b === 0 ? 1 : Number(lit(b)) - Number(lit(a))) ||
          layout.deg[b] - layout.deg[a],
      );
    const labelled = placeLabels(order, radius, s, W < 560 ? 16 : 64);

    nodeViews.forEach((v, i) => {
      const x = layout.x[i];
      const y = layout.y[i];
      const r = radius(i);
      if (v.root) {
        for (const rect of [v.pt, v.pulse!]) {
          rect.setAttribute("x", String(x - r));
          rect.setAttribute("y", String(y - r));
          rect.setAttribute("width", String(2 * r));
          rect.setAttribute("height", String(2 * r));
        }
        v.pulse!.setAttribute("stroke-width", String(1.5 / s));
      } else {
        v.pt.setAttribute("cx", String(x));
        v.pt.setAttribute("cy", String(y));
        v.pt.setAttribute("r", String(r));
      }
      v.pt.setAttribute(
        "stroke",
        i === focus ? "#ffffff" : v.root ? HUB_STROKE : NODE_STROKE,
      );
      v.pt.setAttribute("stroke-width", String((v.root ? 2 : 1.5) / s));
      if (v.ring) {
        v.ring.setAttribute("cx", String(x));
        v.ring.setAttribute("cy", String(y));
        v.ring.setAttribute("r", String(r + 3.5 / s));
        v.ring.setAttribute("stroke-width", String(1.1 / s));
        v.ring.setAttribute("stroke-dasharray", `${2 / s} ${2 / s}`);
      }
      const pinned = layout.isPinned(i);
      v.pin.setAttribute("display", pinned ? "inline" : "none");
      if (pinned) {
        v.pin.setAttribute("cx", String(x + r * 0.8));
        v.pin.setAttribute("cy", String(y - r * 0.8));
        v.pin.setAttribute("r", String(2.8 / s));
        v.pin.setAttribute("stroke-width", String(1 / s));
      }
      const show = labelled.has(i) && lit(i);
      v.label.setAttribute("display", show ? "inline" : "none");
      v.label.style.fill = v.root || i === focus ? "#ffffff" : "";
      v.label.style.fontWeight = v.root || i === focus ? "700" : "";
      if (show) {
        v.label.setAttribute("x", String(x));
        v.label.setAttribute("y", String(y - r - 5 / s));
      }
      v.g.style.opacity = lit(i) ? "" : near ? "0.22" : "0.15";
    });
  }

  function report() {
    if (!L) return;
    cb.onPins(L.pinnedCount());
    status.textContent = cb.statusText(
      mode === "settle" && !L.done,
      L.progress,
    );
  }

  function loop() {
    raf = 0;
    if (!L) return;
    const held = gesture?.moved;
    if (held) L.reheat(120);
    L.run(mode === "settle" && !held ? 8 : 2);
    const ending = !held && L.done;
    draw(ending);
    if (ending) mode = "idle";
    report();
    if (!ending) raf = requestAnimationFrame(loop);
  }

  function kick(next: "settle" | "relax" = "relax") {
    if (!L) return;
    if (reduced) {
      if (gesture?.moved) {
        L.reheat(120);
        L.run(2);
      } else {
        L.run(next === "settle" ? L.total : 120);
      }
      draw(true);
      report();
      return;
    }
    if (mode !== "settle") mode = next;
    if (!raf) raf = requestAnimationFrame(loop);
  }

  function setFocus(i: number | null) {
    focus = i;
    cb.onFocus(i === null ? null : ids[i]);
    if (!raf) draw(true);
  }

  /* ---- pointer: click to pick, hover to preview, drag to pin ---- */
  const nodeIndex = (e: Event) => {
    const g = (e.target as Element | null)?.closest?.("[data-i]");
    return g && svg.contains(g) ? Number(g.getAttribute("data-i")) : null;
  };

  function onPointerDown(e: PointerEvent) {
    const i = nodeIndex(e);
    gesture = { i, x: e.clientX, y: e.clientY, moved: false, id: e.pointerId };
    if (i !== null) svg.setPointerCapture(e.pointerId);
  }

  function onPointerMove(e: PointerEvent) {
    const gs = gesture;
    if (!gs || gs.i === null || gs.id !== e.pointerId || !L || !box) return;
    if (!gs.moved && Math.hypot(e.clientX - gs.x, e.clientY - gs.y) < 4) return;
    if (!gs.moved) {
      gs.moved = true;
      svg.dataset.dragging = "";
      picked = null;
      setFocus(null);
    }
    const r = svg.getBoundingClientRect();
    const px = box.minX + ((e.clientX - r.left) / r.width) * box.w;
    const py = box.minY + ((e.clientY - r.top) / r.height) * box.h;
    L.place(
      gs.i,
      Math.max(box.minX, Math.min(box.minX + box.w, px)),
      Math.max(box.minY, Math.min(box.minY + box.h, py)),
    );
    kick();
  }

  function onPointerEnd(e: PointerEvent) {
    const gs = gesture;
    if (!gs || gs.id !== e.pointerId) return;
    gesture = null;
    delete svg.dataset.dragging;
    if (gs.moved) {
      L?.reheat(70);
      kick();
      report();
      return;
    }
    if (Math.hypot(e.clientX - gs.x, e.clientY - gs.y) >= 4) return;
    picked = gs.i !== null && picked !== gs.i ? gs.i : null;
    setFocus(picked);
  }

  function onPointerOver(e: PointerEvent) {
    const i = nodeIndex(e);
    if (i !== null && !gesture && picked === null) setFocus(i);
  }

  function onPointerOut(e: PointerEvent) {
    const i = nodeIndex(e);
    const into = e.relatedTarget as Node | null;
    const g = (e.target as Element).closest("[data-i]");
    if (
      i === null ||
      (into && g?.contains(into)) ||
      gesture ||
      picked !== null
    ) {
      return;
    }
    setFocus(null);
  }

  function onFocusIn(e: FocusEvent) {
    const i = nodeIndex(e);
    if (i !== null) setFocus(i);
  }

  function onFocusOut() {
    if (picked === null) setFocus(null);
  }

  const resize = new ResizeObserver(() => {
    if (!raf) draw(true);
  });
  resize.observe(svg);
  svg.addEventListener("pointerdown", onPointerDown);
  svg.addEventListener("pointermove", onPointerMove);
  svg.addEventListener("pointerup", onPointerEnd);
  svg.addEventListener("pointercancel", onPointerEnd);
  svg.addEventListener("pointerover", onPointerOver);
  svg.addEventListener("pointerout", onPointerOut);
  svg.addEventListener("focusin", onFocusIn);
  svg.addEventListener("focusout", onFocusOut);

  /** Refreshes text that depends on the active language. */
  function relabel() {
    nodeViews.forEach((v, i) =>
      v.g.setAttribute("aria-label", cb.ariaLabel(nodeOf(i))),
    );
    report();
  }

  return {
    build,
    relabel,
    setCallbacks(next: NetworkCallbacks) {
      cb = next;
    },
    setReduced(value: boolean) {
      reduced = value;
    },
    setVisible(value: boolean) {
      visible = value;
      if (value && L && L.progress === 0) kick("settle");
    },
    setGroup(value: ChainGroup | null) {
      group = value;
      if (!raf) draw(true);
    },
    release() {
      if (!L) return;
      L.unpin();
      L.reheat(70);
      kick();
      report();
    },
    clearPick() {
      picked = null;
    },
    destroy() {
      cancelAnimationFrame(raf);
      resize.disconnect();
      svg.removeEventListener("pointerdown", onPointerDown);
      svg.removeEventListener("pointermove", onPointerMove);
      svg.removeEventListener("pointerup", onPointerEnd);
      svg.removeEventListener("pointercancel", onPointerEnd);
      svg.removeEventListener("pointerover", onPointerOver);
      svg.removeEventListener("pointerout", onPointerOut);
      svg.removeEventListener("focusin", onFocusIn);
      svg.removeEventListener("focusout", onFocusOut);
      svg.replaceChildren();
    },
  };
}

export type NetworkEngine = ReturnType<typeof createNetworkEngine>;
