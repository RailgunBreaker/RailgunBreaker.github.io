import { useEffect, useRef } from "react";
import { useContent } from "@/hooks/useContent";
import { useInView } from "@/hooks/useInView";
import { useReducedMotion } from "@/hooks/useMediaQuery";
import { card, cardFill, eyebrowSm, reveal } from "../ui/classes";

/* An ANA Boeing 787-9 at cruise over a night sky. The pointer sets pitch (up/down) and speed (left/right). */

const rand = (a: number, b: number) => a + Math.random() * (b - a);

type Ellipse = { cx: number; cy: number; rx: number; ry: number };
type Drift = { shape: Ellipse[]; x: number; y: number };

const STARS = Array.from({ length: 26 }, () => ({
  cx: rand(0, 400),
  cy: rand(4, 90),
  r: rand(0.4, 1.1),
  opacity: rand(0.2, 0.7),
}));

const DOORS = [60, 104, 150, 199];
const WINDOWS: number[] = [];
for (let x = 56; x < 206; x += 4.4) {
  if (!DOORS.some((d) => Math.abs(x - d) < 4)) WINDOWS.push(x);
}

function cloudShape(scale: number): Ellipse[] {
  const n = 3 + Math.floor(Math.random() * 3);
  return Array.from({ length: n }, (_, i) => ({
    cx: i * 14 * scale,
    cy: rand(-4, 2) * scale,
    rx: rand(12, 20) * scale,
    ry: rand(6, 10) * scale,
  }));
}

const LAYERS = [
  { n: 6, scale: 0.55, y: [150, 190], speed: 7, fill: "#cfe3f7", opacity: 0.1 },
  { n: 5, scale: 1, y: [40, 150], speed: 20, fill: "#d9eafb", opacity: 0.16 },
  {
    n: 3,
    scale: 1.7,
    y: [150, 215],
    speed: 52,
    fill: "#e6f1fc",
    opacity: 0.24,
  },
].map((layer) => ({
  ...layer,
  items: Array.from(
    { length: layer.n },
    (_, i): Drift => ({
      shape: cloudShape(layer.scale),
      x: (i / layer.n) * 520 + rand(-30, 30),
      y: rand(layer.y[0], layer.y[1]),
    }),
  ),
}));

const LIGHTS = Array.from({ length: 18 }, () => ({
  r: rand(0.5, 1.1),
  opacity: rand(0.35, 0.9),
  x: rand(0, 400),
  y: rand(202, 216),
}));

const BODY =
  "M6 -3 C14 -7 30 -9 46 -9 L206 -9 C222 -9 234 -5 240 0 C236 5 226 8.6 212 9 L60 9 C40 9 22 6 6 -3 Z";

function Clouds({ layer }: { layer: (typeof LAYERS)[number] }) {
  return (
    <g fill={layer.fill} opacity={layer.opacity}>
      {layer.items.map((item, i) => (
        <g key={i} data-cloud transform={`translate(${item.x} ${item.y})`}>
          {item.shape.map((e, j) => (
            <ellipse key={j} {...e} />
          ))}
        </g>
      ))}
    </g>
  );
}

export function FlightTile() {
  const { t } = useContent();
  const reduced = useReducedMotion();
  const tileRef = useRef<HTMLElement>(null);
  const skyRef = useRef<SVGSVGElement>(null);
  const aircraftRef = useRef<SVGGElement>(null);
  const altRef = useRef<HTMLElement>(null);
  const gsRef = useRef<HTMLElement>(null);
  const pitchRef = useRef<HTMLElement>(null);
  const target = useRef({ pitch: 0, dy: 0, thr: 1 });
  const hover = useRef(false);
  const visible = useRef(false);

  useInView(tileRef, (v) => (visible.current = v), 0);

  useEffect(() => {
    const sky = skyRef.current!;
    const clouds = [...sky.querySelectorAll<SVGGElement>("[data-cloud]")];
    const lights = [...sky.querySelectorAll<SVGCircleElement>("[data-light]")];
    const layers = LAYERS.map((layer) => ({
      ...layer,
      items: layer.items.map((item) => ({ ...item })),
    }));
    const lightPos = LIGHTS.map((light) => ({ x: light.x }));
    const st = { pitch: 0, dy: 0, thr: 1 };

    const place = () => {
      let c = 0;
      for (const layer of layers) {
        for (const item of layer.items) {
          clouds[c++].setAttribute(
            "transform",
            `translate(${item.x.toFixed(1)} ${item.y.toFixed(1)})`,
          );
        }
      }
      lightPos.forEach((l, i) => lights[i].setAttribute("cx", l.x.toFixed(1)));
    };
    const draw = () => {
      aircraftRef.current?.setAttribute(
        "transform",
        `translate(200 ${108 + st.dy}) rotate(${-st.pitch}) scale(0.92) translate(-124 0)`,
      );
      if (altRef.current) {
        altRef.current.textContent = new Intl.NumberFormat("en").format(
          Math.round((35000 - st.dy * 42) / 10) * 10,
        );
      }
      if (gsRef.current) {
        gsRef.current.textContent = String(Math.round(330 + st.thr * 158));
      }
      if (pitchRef.current) {
        const p = Math.abs(st.pitch) < 0.05 ? 0 : st.pitch;
        pitchRef.current.textContent = `${p < 0 ? "−" : "+"}${Math.abs(p).toFixed(1)}°`;
      }
    };

    draw();
    if (reduced) return;

    let last = performance.now();
    let raf = 0;
    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (visible.current && !document.hidden) {
        const goal = target.current;
        if (!hover.current) {
          goal.pitch = Math.sin(now / 2600) * 1.6;
          goal.dy = Math.sin(now / 1700) * 6;
          goal.thr = 1;
        }
        st.pitch += (goal.pitch - st.pitch) * 0.06;
        st.dy += (goal.dy - st.dy) * 0.05;
        st.thr += (goal.thr - st.thr) * 0.04;
        for (const layer of layers) {
          for (const item of layer.items) {
            item.x -= layer.speed * st.thr * dt;
            if (item.x < -90) {
              item.x += 560;
              item.y = rand(layer.y[0], layer.y[1]);
            }
          }
        }
        for (const l of lightPos) {
          l.x -= 4 * st.thr * dt;
          if (l.x < -2) l.x += 404;
        }
        place();
        draw();
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [reduced]);

  return (
    <article
      ref={tileRef}
      data-reveal
      data-spot
      className={`${card} ${cardFill} ${reveal} col-span-full flex min-w-0 flex-col gap-3.5 p-6 min-[1001px]:col-[4/span_3]`}
    >
      <p className={eyebrowSm}>{t("hobbies.flightSimulation.title")}</p>
      <svg
        ref={skyRef}
        viewBox="0 0 400 220"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
        onPointerMove={(e) => {
          const b = e.currentTarget.getBoundingClientRect();
          const nx = (e.clientX - b.left) / b.width;
          const ny = (e.clientY - b.top) / b.height - 0.5;
          hover.current = true;
          target.current = {
            pitch: -ny * 9,
            dy: ny * 46,
            thr: 0.55 + nx * 1.3,
          };
        }}
        onPointerLeave={() => (hover.current = false)}
        className="border-line block h-[clamp(190px,22vw,250px)] w-full cursor-crosshair touch-pan-y rounded-2xl border"
      >
        <defs>
          <linearGradient id="fl-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#030f22" />
            <stop offset="0.55" stopColor="#0b2f5a" />
            <stop offset="0.86" stopColor="#1c5287" />
            <stop offset="1" stopColor="#2a6496" />
          </linearGradient>
          <radialGradient id="fl-glow" cx="0.5" cy="1" r="0.75">
            <stop offset="0" stopColor="#fcd34d" stopOpacity="0.28" />
            <stop offset="1" stopColor="#fcd34d" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="fl-body" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#ffffff" />
            <stop offset="0.6" stopColor="#eef2f7" />
            <stop offset="1" stopColor="#c9d4e2" />
          </linearGradient>
          <linearGradient id="fl-trail" x1="1" y1="0" x2="0" y2="0">
            <stop offset="0" stopColor="#fff" stopOpacity="0.55" />
            <stop offset="1" stopColor="#fff" stopOpacity="0" />
          </linearGradient>
          <clipPath id="fl-clip">
            <path d={BODY} />
          </clipPath>
        </defs>
        <rect width="400" height="220" fill="url(#fl-sky)" />
        <rect y="110" width="400" height="110" fill="url(#fl-glow)" />
        <g fill="#fff">
          {STARS.map((s, i) => (
            <circle key={i} cx={s.cx} cy={s.cy} r={s.r} opacity={s.opacity} />
          ))}
        </g>
        <rect y="198" width="400" height="22" fill="#041327" />
        <g fill="#fcd34d">
          {LIGHTS.map((l, i) => (
            <circle
              key={i}
              data-light
              cx={l.x}
              cy={l.y}
              r={l.r}
              opacity={l.opacity}
            />
          ))}
        </g>
        <Clouds layer={LAYERS[0]} />
        <Clouds layer={LAYERS[1]} />
        <g ref={aircraftRef}>
          <path
            d="M114 17 L-150 22 L-150 12 Z"
            fill="url(#fl-trail)"
            opacity="0.5"
          />
          <path d="M46 -8.5 L24 -50 L11 -50 L5 -4 Z" fill="#12347a" />
          <path
            d="M24 -50 L11 -50 L9.4 -38 L28 -42 Z"
            fill="#1fa3e8"
            opacity="0.9"
          />
          <path d={BODY} fill="url(#fl-body)" />
          <g clipPath="url(#fl-clip)">
            <path
              d="M0 0.6 C60 2.4 150 3.6 236 3.8"
              fill="none"
              stroke="#12347a"
              strokeWidth="1.6"
            />
            <path
              d="M0 3 C60 4.8 150 6 236 6.2"
              fill="none"
              stroke="#1fa3e8"
              strokeWidth="1.3"
            />
            <path
              d="M150 -9 C190 -10 230 -8 242 -2 L242 -12 L150 -12 Z"
              fill="#1fa3e8"
              opacity="0.18"
            />
          </g>
          <path
            d="M52 -7.6 L204 -7.6"
            stroke="#fff"
            strokeWidth="0.9"
            opacity="0.8"
          />
          <g fill="#243a57">
            {WINDOWS.map((x) => (
              <rect
                key={x}
                x={x.toFixed(1)}
                y="-4"
                width="1.6"
                height="2.6"
                rx="0.8"
              />
            ))}
            {DOORS.map((x) => (
              <rect
                key={`door-${x}`}
                x={x - 1.6}
                y="-6.4"
                width="3.4"
                height="11"
                rx="1.2"
                fill="none"
                stroke="#b5c3d4"
                strokeWidth="0.45"
              />
            ))}
          </g>
          <path d="M221 -5.8 L229.5 -5.6 L233 -3 L222 -3.2 Z" fill="#14243b" />
          <path
            d="M224.6 -5.7 L225 -3.1 M227.6 -5.6 L228.4 -3.1"
            stroke="#cfd8e4"
            strokeWidth="0.4"
          />
          <path
            d="M48 -1 L18 -4.5 L12 -3.5 L40 1.5 Z"
            fill="#e3e9f1"
            stroke="#9fb0c5"
            strokeWidth="0.4"
          />
          <path
            d="M164 5 L120 7 L80 25 C84 27.4 92 27.2 97 25.2 Z"
            fill="#dfe6ef"
            stroke="#9fb0c5"
            strokeWidth="0.4"
          />
          <path d="M150 8.6 L104 22.8" stroke="#b7c4d4" strokeWidth="0.5" />
          <path d="M140 8 L155 8 L152.5 12.6 L136 12.6 Z" fill="#cdd6e2" />
          <path
            d="M158 11 C164.4 11 165 23 158 23 L128 21.6 L123 19.6 L123 14.4 L128 12.4 Z"
            fill="#f2f5f9"
            stroke="#9fb0c5"
            strokeWidth="0.5"
          />
          <ellipse
            cx="159.6"
            cy="17"
            rx="2.4"
            ry="5.9"
            fill="none"
            stroke="#12347a"
            strokeWidth="1.6"
          />
          <path
            d="M123 14.4 L120.2 15.4 L123 16.6 L120.2 17.8 L123 19 L120.2 19.8"
            fill="none"
            stroke="#7d8aa0"
            strokeWidth="0.7"
          />
          <path d="M121 15.6 L114 17 L121 18.4 Z" fill="#5f6c82" />
          <circle cx="89" cy="26.6" r="1.1" fill="#4ade80" />
          <circle
            className="animate-beacon"
            cx="132"
            cy="-9.4"
            r="1.2"
            fill="#f87171"
          />
          <circle
            className="animate-strobe"
            cx="5.5"
            cy="-3"
            r="1"
            fill="#fff"
          />
        </g>
        <Clouds layer={LAYERS[2]} />
      </svg>
      <p
        aria-hidden="true"
        className="text-mist [&>b]:text-gold flex flex-wrap justify-center gap-x-3.5 gap-y-1.5 font-mono text-[0.75rem] tracking-[0.08em] [&>b]:inline-block [&>b]:min-w-[4.2ch] [&>b]:text-right [&>b]:font-bold"
      >
        ALT <b ref={altRef} /> GS <b ref={gsRef} /> PITCH <b ref={pitchRef} />
      </p>
      <p className="text-mist text-center text-[0.9rem]">{t("flight.cap")}</p>
    </article>
  );
}
