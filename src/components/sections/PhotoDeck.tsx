import { useEffect, useRef, useState, type PointerEvent } from "react";
import { useContent } from "@/hooks/useContent";
import { useInView } from "@/hooks/useInView";
import { useReducedMotion, useWideLayout } from "@/hooks/useMediaQuery";
import { highlights, photoAlt, photoPage, photoUrl } from "@/lib/pexels";
import { roundBtn } from "../ui/classes";

const ITEMS = highlights.slice(0, 8);
const ROT = [0, 4, -5, 7, 0, 0, 0, 0];
const AUTOPLAY_MS = 5200;

type Drag = { x: number; y: number; dx: number; dy: number; el: HTMLElement };

function Chevron({ d }: { d: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      aria-hidden="true"
      className="size-4"
    >
      <path d={d} />
    </svg>
  );
}

/** Swipeable stack of highlight photos: drag, tap or use the arrows to deal the next card. */
export function PhotoDeck() {
  const { t } = useContent();
  const wide = useWideLayout();
  const reduced = useReducedMotion();
  const [top, setTop] = useState(0);
  const deckRef = useRef<HTMLDivElement>(null);
  const cards = useRef<(HTMLDivElement | null)[]>([]);
  const order = useRef(ITEMS.map((_, i) => i));
  const drag = useRef<Drag | null>(null);
  const hovering = useRef(false);
  const visible = useRef(false);

  const layout = (skip?: number) => {
    order.current.forEach((ci, pos) => {
      const el = cards.current[ci];
      if (ci === skip || !el) return;
      el.style.zIndex = String(100 - pos);
      el.style.opacity = pos < 4 ? "1" : "0";
      el.style.transform =
        pos === 0
          ? "none"
          : `translate(${pos * 14}px, ${-pos * 10}px) rotate(${ROT[pos]}deg) scale(${1 - pos * 0.045})`;
    });
  };

  const next = (dir = 1) => {
    const first = order.current[0];
    const el = cards.current[first];
    if (el) {
      el.style.transition = "";
      el.style.transform = `translate(${dir * 130}%, -4%) rotate(${dir * 18}deg)`;
      el.style.opacity = "0";
    }
    order.current.push(order.current.shift()!);
    layout(first);
    setTop(order.current[0]);
    setTimeout(() => layout(), 420);
  };

  const prev = () => {
    order.current.unshift(order.current.pop()!);
    layout();
    setTop(order.current[0]);
  };

  /* Desktop shows each photo whole: a card takes its photo's own aspect ratio inside the deck box. */
  useEffect(() => {
    const deck = deckRef.current!;
    const fit = () => {
      const W = deck.clientWidth;
      const H = deck.clientHeight;
      cards.current.forEach((el, i) => {
        if (!el) return;
        if (!wide) {
          el.style.width = el.style.height = el.style.left = el.style.top = "";
          return;
        }
        const a = ITEMS[i].width / ITEMS[i].height;
        const w = a > W / H ? W : H * a;
        const h = a > W / H ? W / a : H;
        el.style.width = `${w}px`;
        el.style.height = `${h}px`;
        el.style.left = `${(W - w) / 2}px`;
        el.style.top = `${(H - h) / 2}px`;
      });
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(deck);
    return () => observer.disconnect();
  }, [wide]);

  useEffect(() => {
    layout();
    if (reduced) return;
    const timer = setInterval(() => {
      if (
        !hovering.current &&
        !drag.current &&
        visible.current &&
        !document.hidden
      ) {
        next(1);
      }
    }, AUTOPLAY_MS);
    return () => clearInterval(timer);
    // layout/next only touch refs; the timer restarts when motion preference changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reduced]);

  useInView(deckRef, (v) => (visible.current = v), 0.3);

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    const el = cards.current[order.current[0]];
    if (!el || !el.contains(e.target as Node)) return;
    drag.current = { x: e.clientX, y: e.clientY, dx: 0, dy: 0, el };
    el.style.transition = "none";
    el.style.cursor = "grabbing";
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (d) {
      d.dx = e.clientX - d.x;
      d.dy = e.clientY - d.y;
      d.el.style.transform = `translate(${d.dx}px, ${d.dy * 0.25}px) rotate(${d.dx / 16}deg)`;
      return;
    }
    if (e.pointerType !== "mouse" || reduced) return;
    const r = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    const el = cards.current[order.current[0]];
    if (!el) return;
    el.style.transition = "transform 0.15s linear";
    el.style.transform = `rotateY(${x * 12}deg) rotateX(${-y * 12}deg)`;
  };

  const endDrag = () => {
    const d = drag.current;
    if (!d) return;
    drag.current = null;
    d.el.style.transition = "";
    d.el.style.cursor = "";
    if (Math.abs(d.dx) > 90) next(Math.sign(d.dx));
    else if (Math.abs(d.dx) < 6 && Math.abs(d.dy) < 6) next(1);
    else layout();
  };

  const onPointerLeave = () => {
    hovering.current = false;
    const el = cards.current[order.current[0]];
    if (!el || drag.current) return;
    el.style.transition = "";
    el.style.transform = "none";
  };

  const current = ITEMS[top];

  return (
    <>
      <div
        ref={deckRef}
        tabIndex={0}
        role="group"
        aria-roledescription="carousel"
        aria-label={current.title}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") next(1);
          if (e.key === "ArrowLeft") prev();
        }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onPointerEnter={() => (hovering.current = true)}
        onPointerLeave={onPointerLeave}
        className="relative mr-11 aspect-[4/5] w-[min(100%_-_44px,430px)] touch-pan-y select-none perspective-[1400px] before:absolute before:inset-[12%_-10%_-8%] before:-z-10 before:bg-[radial-gradient(closest-side,rgb(56_189_248/0.3),transparent)] before:blur-[30px] min-[980px]:aspect-auto min-[980px]:h-[clamp(420px,66vh,620px)] min-[980px]:w-[calc(100%_-_44px)]"
      >
        {ITEMS.map((photo, i) => (
          <div
            key={photo.id}
            ref={(el) => {
              cards.current[i] = el;
            }}
            className="absolute inset-0 cursor-grab overflow-hidden rounded-3xl border border-[rgb(148_197_255/0.2)] bg-[#0a2240] shadow-[0_30px_70px_rgb(0_0_0/0.5)] will-change-transform [transition:transform_0.6s_var(--ease-snap),opacity_0.45s] min-[980px]:inset-auto"
          >
            <img
              src={photoUrl(photo, wide ? 1280 : 900)}
              alt={photoAlt(photo)}
              draggable={false}
              loading={i < 3 ? "eager" : "lazy"}
              className="pointer-events-none size-full object-cover"
            />
          </div>
        ))}
      </div>
      <div className="text-mist relative z-10 mr-11 flex w-[min(100%_-_44px,430px)] items-center gap-3 text-[0.88rem] min-[980px]:w-[calc(100%_-_44px)]">
        <span className="text-glow font-mono text-[0.78rem] font-bold tracking-[0.08em]">
          {String(top + 1).padStart(2, "0")} /{" "}
          {String(ITEMS.length).padStart(2, "0")}
        </span>
        <a
          href={photoPage(current)}
          target="_blank"
          rel="noreferrer"
          className="min-w-0 flex-1 truncate text-[#dce8f6]"
        >
          {current.title} ↗
        </a>
        <button
          type="button"
          aria-label={t("deck.prev")}
          onClick={prev}
          className={roundBtn}
        >
          <Chevron d="M15 18l-6-6 6-6" />
        </button>
        <button
          type="button"
          aria-label={t("deck.next")}
          onClick={() => next(1)}
          className={roundBtn}
        >
          <Chevron d="M9 18l6-6-6-6" />
        </button>
      </div>
    </>
  );
}
