import { useEffect, useRef, useState, type PointerEvent } from "react";
import { translate, useContent } from "@/hooks/useContent";
import { useInView } from "@/hooks/useInView";
import { useReducedMotion } from "@/hooks/useMediaQuery";
import {
  createExploreFlight,
  readLandingBest,
  type Control,
  type ExploreFlight,
  type ExploreStatus,
} from "@/lib/flightExplore";
import {
  createFlightGame,
  readFlightBest,
  type FlightGame,
  type FlightStatus,
  type Telemetry,
} from "@/lib/flightGame";
import { SPOTS } from "@/lib/tokyoMap";
import { btn, card, cardFill, eyebrowSm, reveal } from "../ui/classes";

/*
 * The ANA 787-10 over Tokyo at night, in two modes: Arcade (one button, climb between
 * towers and storm clouds) and Explore (fly the city's landmarks and land at Haneda).
 */

type Mode = "arcade" | "explore";

const MODES: Mode[] = ["arcade", "explore"];
const CLIMB_KEYS = new Set([" ", "arrowup", "w", "enter"]);
const CONTROLS: Record<string, Control> = {
  arrowup: "up",
  w: "up",
  " ": "up",
  arrowdown: "down",
  s: "down",
  arrowleft: "left",
  a: "left",
  arrowright: "right",
  d: "right",
};

const overlay =
  "absolute inset-0 z-10 grid place-content-center justify-items-center gap-2.5 bg-[radial-gradient(ellipse_at_center,rgb(2_10_22/0.55),rgb(2_10_22/0.15)_70%)] p-4 text-center animate-fade-up";
const bestChip =
  "font-code text-gold rounded-full border border-[rgb(252_211_77/0.35)] bg-[rgb(252_211_77/0.14)] px-2.5 py-[3px] text-[0.72rem] font-bold tracking-[0.1em]";
const overLabel =
  "text-mist font-mono text-[0.7rem] tracking-[0.16em] uppercase";

export function FlightTile() {
  const { t, language, locale } = useContent();
  const reduced = useReducedMotion();
  const tileRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const padRef = useRef<HTMLButtonElement>(null);
  const altRef = useRef<HTMLElement>(null);
  const gsRef = useRef<HTMLElement>(null);
  const pitchRef = useRef<HTMLElement>(null);
  const game = useRef<FlightGame | ExploreFlight | null>(null);
  const visibleRef = useRef(false);
  const reducedRef = useRef(reduced);
  const [mode, setMode] = useState<Mode>("arcade");
  const [arcade, setArcade] = useState<FlightStatus>(() => ({
    phase: "idle",
    score: 0,
    best: readFlightBest(),
    newBest: false,
  }));
  const [explore, setExplore] = useState<ExploreStatus>(() => ({
    phase: "idle",
    landing: null,
    cause: null,
    best: readLandingBest(),
    newBest: false,
  }));

  useInView(
    tileRef,
    (v) => {
      visibleRef.current = v;
      game.current?.setVisible(v);
    },
    0,
  );

  useEffect(() => {
    reducedRef.current = reduced;
    game.current?.setReducedMotion(reduced);
  }, [reduced]);

  /* One engine at a time draws to the canvas; switching modes swaps it. */
  useEffect(() => {
    const numbers = new Intl.NumberFormat("en");
    const onTelemetry = ({ alt, gs, pitch }: Telemetry) => {
      if (altRef.current) altRef.current.textContent = numbers.format(alt);
      if (gsRef.current) gsRef.current.textContent = String(gs);
      if (pitchRef.current) {
        const p = Math.abs(pitch) < 0.05 ? 0 : pitch;
        pitchRef.current.textContent = `${p < 0 ? "−" : "+"}${Math.abs(p).toFixed(1)}°`;
      }
    };
    const instance =
      mode === "arcade"
        ? createFlightGame(canvasRef.current!, {
            onStatus: setArcade,
            onTelemetry,
          })
        : createExploreFlight(canvasRef.current!, {
            onStatus: setExplore,
            onTelemetry,
          });
    instance.setReducedMotion(reducedRef.current);
    instance.setVisible(visibleRef.current);
    game.current = instance;
    return () => {
      instance.destroy();
      game.current = null;
    };
  }, [mode]);

  useEffect(() => {
    const g = game.current;
    if (g?.kind !== "explore") return;
    g.setLabels(
      Object.fromEntries(
        SPOTS.map(({ id }) => [id, translate(language, `flight.spot.${id}`)]),
      ),
    );
  }, [mode, language]);

  const phase = mode === "arcade" ? arcade.phase : explore.phase;
  const flying =
    phase === "playing" || phase === "crashed" || phase === "rollout";

  const pick = (next: Mode) => {
    if (next === mode) return;
    if (next === "arcade") {
      setArcade((s) => ({ ...s, phase: "idle", score: 0, newBest: false }));
    } else {
      setExplore((s) => ({
        ...s,
        phase: "idle",
        landing: null,
        cause: null,
        newBest: false,
      }));
    }
    setMode(next);
  };

  /* Overlay buttons hand keyboard focus to the pad so the keys keep working. */
  const act = (action: "start" | "resume" | "respawn") => {
    const g = game.current;
    if (action !== "respawn") g?.[action]();
    else if (g?.kind === "explore") g.respawn();
    padRef.current?.focus({ preventScroll: true });
  };

  const steer = (e: PointerEvent<HTMLButtonElement> | null) => {
    const g = game.current;
    if (g?.kind !== "explore") return;
    if (!e) {
      g.steer(null);
      return;
    }
    const box = e.currentTarget.getBoundingClientRect();
    g.steer({
      fx: (e.clientX - box.left) / box.width,
      fy: (e.clientY - box.top) / box.height,
    });
  };

  const number = (n: number) => new Intl.NumberFormat(locale).format(n);
  const clockTime = (seconds: number) =>
    `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
  const best =
    mode === "arcade"
      ? number(arcade.best)
      : explore.best === null
        ? "—"
        : `−${number(explore.best)} fpm`;
  const { landing, cause } = explore;

  return (
    <article
      ref={tileRef}
      data-reveal
      data-spot
      className={`${card} ${cardFill} ${reveal} col-span-full flex min-w-0 flex-col gap-3.5 p-6 min-[1001px]:col-[4/span_3]`}
    >
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <p className={eyebrowSm}>{t("hobbies.flightSimulation.title")}</p>
        <div className="flex items-center gap-3">
          <p className="text-dim font-mono text-[0.7rem] tracking-[0.12em] uppercase">
            {t("game.best")} <b className="text-gold font-code">{best}</b>
          </p>
          <div
            role="group"
            aria-label={t("flight.mode")}
            className="border-line inline-flex rounded-full border bg-[rgb(2_10_22/0.4)] p-[3px]"
          >
            {MODES.map((m) => (
              <button
                key={m}
                type="button"
                aria-pressed={mode === m}
                onClick={() => pick(m)}
                className={`h-7 rounded-full px-3 text-[0.78rem] font-semibold transition-colors ${
                  mode === m
                    ? "bg-[rgb(125_211_252/0.16)] text-white"
                    : "text-mist hover:text-white"
                }`}
              >
                {t(`flight.mode.${m}`)}
              </button>
            ))}
          </div>
        </div>
      </div>
      <div className="border-line relative h-[clamp(220px,24vw,280px)] overflow-hidden rounded-2xl border bg-[#030c1e]">
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          className="absolute inset-0 size-full"
        />
        <button
          ref={padRef}
          type="button"
          tabIndex={flying ? 0 : -1}
          aria-label={t(mode === "arcade" ? "flight.climb" : "flight.steer")}
          onPointerDown={(e) => {
            if (e.button !== 0) return;
            if (game.current?.kind === "explore") {
              e.currentTarget.setPointerCapture(e.pointerId);
              steer(e);
            } else game.current?.press();
          }}
          onPointerMove={(e) => {
            if (e.currentTarget.hasPointerCapture(e.pointerId)) steer(e);
          }}
          onPointerUp={() => steer(null)}
          onPointerCancel={() => steer(null)}
          onKeyDown={(e) => {
            const key = e.key.toLowerCase();
            const g = game.current;
            if (key === "escape") {
              g?.pause();
              return;
            }
            if (g?.kind === "explore") {
              const control = CONTROLS[key];
              if (!control) return;
              e.preventDefault();
              g.setControl(control, true);
              return;
            }
            if (!CLIMB_KEYS.has(key)) return;
            e.preventDefault();
            if (!e.repeat) g?.press();
          }}
          onKeyUp={(e) => {
            const g = game.current;
            const control = CONTROLS[e.key.toLowerCase()];
            if (g?.kind === "explore" && control) g.setControl(control, false);
          }}
          onBlur={() => {
            const g = game.current;
            if (g?.kind === "explore") g.release();
          }}
          className={`absolute inset-0 size-full select-none focus-visible:outline-offset-[-3px] ${
            flying ? "cursor-pointer touch-none" : "pointer-events-none"
          }`}
        />
        {phase === "idle" && (
          <div className={overlay}>
            <button
              type="button"
              onClick={() => act("start")}
              className={btn.primarySm}
            >
              <span aria-hidden="true">✈</span> {t("flight.play")}
            </button>
            <p className="text-mist font-mono text-[0.7rem] tracking-[0.08em]">
              {t(mode === "arcade" ? "flight.hint" : "flight.exploreHint")}
            </p>
          </div>
        )}
        {phase === "paused" && (
          <div className={overlay}>
            <button
              type="button"
              onClick={() => act("resume")}
              className={btn.primarySm}
            >
              <span aria-hidden="true">▶</span> {t("game.resume")}
            </button>
          </div>
        )}
        {phase === "over" && mode === "arcade" && (
          <div role="status" className={overlay}>
            <p className={overLabel}>{t("game.score")}</p>
            <p className="font-display -mt-2 text-5xl leading-none font-bold text-white">
              {number(arcade.score)}
            </p>
            {arcade.newBest ? (
              <span className={bestChip}>★ {t("game.newBest")}</span>
            ) : (
              <p className="text-mist font-mono text-[0.75rem]">
                {t("game.best")} {number(arcade.best)}
              </p>
            )}
            <button
              type="button"
              onClick={() => act("start")}
              className={`${btn.primarySm} mt-1`}
            >
              <span aria-hidden="true">↻</span> {t("flight.retry")}
            </button>
          </div>
        )}
        {phase === "over" && mode === "explore" && landing && (
          <div role="status" className={overlay}>
            <p className={overLabel}>{t("flight.landed")}</p>
            <p className="font-display -mt-1 text-5xl leading-none font-bold text-white">
              −{number(landing.fpm)}
              <span className="text-mist ml-1.5 font-mono text-base font-normal">
                fpm
              </span>
            </p>
            <p className="text-mist font-mono text-[0.75rem]">
              <b className="text-gold">{t(`flight.grade.${landing.grade}`)}</b>
              {" · "}
              {t("flight.time")} {clockTime(landing.seconds)}
            </p>
            {explore.newBest && (
              <span className={bestChip}>★ {t("game.newBest")}</span>
            )}
            <button
              type="button"
              onClick={() => act("start")}
              className={`${btn.primarySm} mt-1`}
            >
              <span aria-hidden="true">↻</span> {t("flight.again")}
            </button>
          </div>
        )}
        {phase === "over" && mode === "explore" && cause && (
          <div role="status" className={overlay}>
            <p className="font-display text-2xl leading-tight font-bold text-white">
              {t(`flight.crash.${cause}`)}
            </p>
            <div className="mt-1 flex flex-wrap justify-center gap-2">
              <button
                type="button"
                onClick={() => act("respawn")}
                className={btn.primarySm}
              >
                <span aria-hidden="true">↻</span> {t("flight.retry")}
              </button>
              <button
                type="button"
                onClick={() => act("start")}
                className={btn.ghostSm}
              >
                {t("flight.restart")}
              </button>
            </div>
          </div>
        )}
      </div>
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
