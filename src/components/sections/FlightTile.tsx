import { useEffect, useRef, useState } from "react";
import { useContent } from "@/hooks/useContent";
import { useInView } from "@/hooks/useInView";
import { useReducedMotion } from "@/hooks/useMediaQuery";
import {
  createFlightGame,
  readFlightBest,
  type FlightGame,
  type FlightStatus,
} from "@/lib/flightGame";
import { btn, card, cardFill, eyebrowSm, reveal } from "../ui/classes";

/* A one-button flight over Tokyo at night in the ANA 787-10: climb between towers and storm clouds. */

const CLIMB_KEYS = new Set([" ", "arrowup", "w", "enter"]);

const overlay =
  "absolute inset-0 z-10 grid place-content-center justify-items-center gap-2.5 bg-[radial-gradient(ellipse_at_center,rgb(2_10_22/0.55),rgb(2_10_22/0.15)_70%)] p-4 text-center animate-fade-up";

export function FlightTile() {
  const { t, locale } = useContent();
  const reduced = useReducedMotion();
  const tileRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const padRef = useRef<HTMLButtonElement>(null);
  const altRef = useRef<HTMLElement>(null);
  const gsRef = useRef<HTMLElement>(null);
  const pitchRef = useRef<HTMLElement>(null);
  const game = useRef<FlightGame | null>(null);
  const [status, setStatus] = useState<FlightStatus>(() => ({
    phase: "idle",
    score: 0,
    best: readFlightBest(),
    newBest: false,
  }));

  useInView(tileRef, (v) => game.current?.setVisible(v), 0);

  useEffect(() => {
    const numbers = new Intl.NumberFormat("en");
    const instance = createFlightGame(canvasRef.current!, {
      onStatus: setStatus,
      onTelemetry: ({ alt, gs, pitch }) => {
        if (altRef.current) altRef.current.textContent = numbers.format(alt);
        if (gsRef.current) gsRef.current.textContent = String(gs);
        if (pitchRef.current) {
          const p = Math.abs(pitch) < 0.05 ? 0 : pitch;
          pitchRef.current.textContent = `${p < 0 ? "−" : "+"}${Math.abs(p).toFixed(1)}°`;
        }
      },
    });
    game.current = instance;
    return () => {
      instance.destroy();
      game.current = null;
    };
  }, []);

  useEffect(() => game.current?.setReducedMotion(reduced), [reduced]);

  const { phase } = status;
  const flying = phase === "playing" || phase === "crashed";

  /* Overlay buttons hand keyboard focus to the pad so Space keeps working. */
  const act = (action: "start" | "resume") => {
    game.current?.[action]();
    padRef.current?.focus({ preventScroll: true });
  };

  const number = (n: number) => new Intl.NumberFormat(locale).format(n);

  return (
    <article
      ref={tileRef}
      data-reveal
      data-spot
      className={`${card} ${cardFill} ${reveal} col-span-full flex min-w-0 flex-col gap-3.5 p-6 min-[1001px]:col-[4/span_3]`}
    >
      <div className="flex items-center justify-between gap-3">
        <p className={eyebrowSm}>{t("hobbies.flightSimulation.title")}</p>
        <p className="text-dim font-mono text-[0.7rem] tracking-[0.12em] uppercase">
          {t("game.best")}{" "}
          <b className="text-gold font-code">{number(status.best)}</b>
        </p>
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
          aria-label={t("flight.climb")}
          onPointerDown={(e) => {
            if (e.button === 0) game.current?.press();
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              game.current?.pause();
              return;
            }
            if (!CLIMB_KEYS.has(e.key.toLowerCase())) return;
            e.preventDefault();
            if (!e.repeat) game.current?.press();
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
              {t("flight.hint")}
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
        {phase === "over" && (
          <div role="status" className={overlay}>
            <p className="text-mist font-mono text-[0.7rem] tracking-[0.16em] uppercase">
              {t("game.score")}
            </p>
            <p className="font-display -mt-2 text-5xl leading-none font-bold text-white">
              {number(status.score)}
            </p>
            {status.newBest ? (
              <span className="font-code text-gold rounded-full border border-[rgb(252_211_77/0.35)] bg-[rgb(252_211_77/0.14)] px-2.5 py-[3px] text-[0.72rem] font-bold tracking-[0.1em]">
                ★ {t("game.newBest")}
              </span>
            ) : (
              <p className="text-mist font-mono text-[0.75rem]">
                {t("game.best")} {number(status.best)}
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
