import { useEffect, useEffectEvent, useRef, useState } from "react";
import { useContent } from "@/hooks/useContent";
import { useInView } from "@/hooks/useInView";
import { useReducedMotion } from "@/hooks/useMediaQuery";
import { playHit } from "@/lib/taikoAudio";
import { BPM, type Difficulty, type NoteType } from "@/lib/taikoChart";
import {
  createTaikoGame,
  readTaikoBest,
  type TaikoGame,
  type TaikoStatus,
} from "@/lib/taikoGame";
import { btn, card, cardFill, chip, eyebrowSm, reveal } from "../ui/classes";

type Pop = { id: number; type: NoteType; offset: number };

const KA_SHADOW =
  "inset 0 0 0 5px #4b3524, inset 0 0 0 9px #1a1009, 0 0 0 4px var(--color-glow), 0 0 40px rgb(125 211 252 / 0.6)";
const MUSIC = ["taiko", "phigros", "malody", "museDash"];
const LEVELS: { id: Difficulty; stars: number }[] = [
  { id: "normal", stars: 5 },
  { id: "expert", stars: 9 },
];
const KEYS: Record<string, NoteType> = { f: "don", j: "don", d: "ka", k: "ka" };

const laneOverlay =
  "absolute inset-0 flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 rounded-xl bg-[rgb(2_10_22/0.78)] px-4 animate-fade-up";

export function TaikoTile() {
  const { t, locale } = useContent();
  const reduced = useReducedMotion();
  const tileRef = useRef<HTMLElement>(null);
  const laneRef = useRef<HTMLCanvasElement>(null);
  const drumRef = useRef<HTMLButtonElement>(null);
  const faceRef = useRef<HTMLSpanElement>(null);
  const comboTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const nextId = useRef(0);
  const game = useRef<TaikoGame | null>(null);
  const [freeCombo, setFreeCombo] = useState(0);
  const [pops, setPops] = useState<Pop[]>([]);
  const [status, setStatus] = useState<TaikoStatus>(() => ({
    phase: "idle",
    difficulty: "expert",
    stats: {
      score: 0,
      combo: 0,
      maxCombo: 0,
      great: 0,
      good: 0,
      miss: 0,
      rolls: 0,
      total: 0,
    },
    best: readTaikoBest("expert"),
    newBest: false,
  }));

  useInView(tileRef, (v) => game.current?.setVisible(v), 0);

  useEffect(() => {
    const instance = createTaikoGame(laneRef.current!, setStatus);
    game.current = instance;
    return () => {
      instance.destroy();
      game.current = null;
    };
  }, []);

  useEffect(() => game.current?.setReducedMotion(reduced), [reduced]);

  const great = t("taiko.great");
  const good = t("taiko.good");
  const miss = t("taiko.miss");
  useEffect(
    () => game.current?.setLabels({ great, good, miss }),
    [great, good, miss],
  );

  useEffect(() => () => clearTimeout(comboTimer.current), []);

  const { phase, stats, difficulty } = status;
  const playing = phase === "playing";
  const busy = playing || phase === "paused";

  const hit = (type: NoteType, at: number) => {
    playHit(type);
    const drum = drumRef.current;
    const face = faceRef.current;
    if (drum && face) {
      if (type === "don") {
        drum.style.transform = "scale(0.97)";
        face.style.boxShadow =
          "inset 0 0 0 40px rgb(242 100 63 / 0.55), 0 0 0 2px #2a1b10, 0 0 40px rgb(242 100 63 / 0.6)";
      } else {
        drum.style.boxShadow = KA_SHADOW;
      }
      setTimeout(() => {
        drum.style.transform = "";
        drum.style.boxShadow = "";
        face.style.boxShadow = "";
      }, 110);
    }
    const id = nextId.current++;
    setPops((list) => [
      ...list,
      { id, type, offset: (Math.random() - 0.5) * 60 },
    ]);
    setTimeout(() => setPops((list) => list.filter((p) => p.id !== id)), 720);

    const lane = game.current;
    lane?.hit(type, at);
    if (lane?.phase !== "playing") {
      setFreeCombo((c) => c + 1);
      clearTimeout(comboTimer.current);
      comboTimer.current = setTimeout(() => setFreeCombo(0), 1400);
    }
  };

  /* While a song plays, F J / D K work anywhere on the page. */
  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const key = e.key.toLowerCase();
    if (key === "escape") {
      game.current?.pause();
      return;
    }
    const type = KEYS[key];
    if (!type) return;
    e.preventDefault();
    if (!e.repeat) hit(type, e.timeStamp);
  });
  useEffect(() => {
    if (!playing) return;
    const listener = (e: KeyboardEvent) => onKey(e);
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, [playing]);

  const number = (n: number) => new Intl.NumberFormat(locale).format(n);
  const accuracy = stats.total
    ? (stats.great + stats.good * 0.5) / stats.total
    : 0;
  const verdict =
    stats.miss === 0
      ? "taiko.fullCombo"
      : accuracy >= 0.7
        ? "taiko.clear"
        : "taiko.keepGoing";
  const combo = phase === "idle" ? freeCombo : stats.combo;

  return (
    <article
      ref={tileRef}
      data-reveal
      data-spot
      className={`${card} ${cardFill} ${reveal} col-span-full grid min-w-0 gap-x-8 gap-y-6 p-6 min-[1001px]:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]`}
    >
      <div className="flex min-w-0 flex-col gap-3">
        <p className={eyebrowSm}>{t("hobbies.music.title")}</p>
        <span className="font-code text-gold inline-flex items-center gap-1.5 self-start rounded-full border border-[rgb(252_211_77/0.35)] bg-[rgb(252_211_77/0.14)] px-2.5 py-[3px] text-[0.72rem] font-bold tracking-[0.1em]">
          ★ No.1
        </span>
        <h3 className="text-xl leading-tight font-bold tracking-[-0.01em] text-white">
          {t("experience.taiko.bullet1")}
        </h3>
        <p className="text-mist text-[0.9rem]">{t("experience.taiko.title")}</p>
        <div className="flex flex-wrap gap-2">
          {MUSIC.map((key) => (
            <span key={key} className={chip}>
              {t(`hobbies.music.${key}`)}
            </span>
          ))}
        </div>
      </div>

      <div className="flex min-w-0 flex-col gap-5">
        <div className="relative">
          <canvas
            ref={laneRef}
            aria-hidden="true"
            className="border-line block h-20 w-full rounded-xl border min-[620px]:h-24"
          />
          {phase === "paused" && (
            <div className={laneOverlay}>
              <button
                type="button"
                onClick={() => game.current?.resume()}
                className={btn.primarySm}
              >
                <span aria-hidden="true">▶</span> {t("game.resume")}
              </button>
              <button
                type="button"
                onClick={() => game.current?.stop()}
                className={btn.ghostSm}
              >
                <span aria-hidden="true">■</span> {t("game.stop")}
              </button>
            </div>
          )}
          {phase === "result" && (
            <div role="status" className={laneOverlay}>
              <div className="grid text-center">
                <span className="font-display text-gold text-[1.35rem] leading-tight font-bold tracking-[-0.01em]">
                  {t(verdict)}
                </span>
                <span className="text-mist font-mono text-[0.72rem] tracking-[0.06em]">
                  {t("taiko.accuracy")}{" "}
                  <b className="text-white">
                    {new Intl.NumberFormat(locale, {
                      style: "percent",
                      minimumFractionDigits: 1,
                      maximumFractionDigits: 1,
                    }).format(accuracy)}
                  </b>{" "}
                  · {t("taiko.maxCombo")}{" "}
                  <b className="text-white">{number(stats.maxCombo)}</b>
                </span>
              </div>
              <button
                type="button"
                onClick={() => game.current?.start()}
                className={`${btn.primarySm} max-[619px]:hidden`}
              >
                <span aria-hidden="true">↻</span> {t("game.retry")}
              </button>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-x-8 gap-y-5">
          <div className="relative mx-auto grid flex-none justify-items-center gap-2.5">
            <button
              ref={drumRef}
              type="button"
              aria-label={t("taiko.drum")}
              onPointerDown={(e) => {
                const r = e.currentTarget.getBoundingClientRect();
                const dx = e.clientX - (r.left + r.width / 2);
                const dy = e.clientY - (r.top + r.height / 2);
                const inner = Math.hypot(dx, dy) < (r.width / 2) * 0.62;
                hit(inner ? "don" : "ka", e.timeStamp);
              }}
              onKeyDown={(e) => {
                if (playing) return;
                const k = e.key.toLowerCase();
                const type =
                  k === "enter" || k === " " ? "don" : (KEYS[k] ?? null);
                if (!type) return;
                e.preventDefault();
                if (!e.repeat) hit(type, e.timeStamp);
              }}
              className="relative size-[150px] touch-manipulation rounded-full bg-[radial-gradient(circle_at_50%_45%,#3b2a1c_0_64%,#24170e_65%_100%)] shadow-[inset_0_0_0_5px_#4b3524,inset_0_0_0_9px_#1a1009,0_18px_40px_rgb(0_0_0/0.5)] transition-transform duration-[80ms]"
            >
              <span
                ref={faceRef}
                className="absolute inset-[20%] rounded-full bg-[radial-gradient(circle_at_40%_35%,#fbf3e2,#e6d6b6_70%,#cdb991)] shadow-[inset_0_-4px_10px_rgb(0_0_0/0.18),0_0_0_2px_#2a1b10] transition-shadow duration-100"
              />
            </button>
            {pops.map((pop) => (
              <span
                key={pop.id}
                aria-hidden="true"
                style={{ marginLeft: `${pop.offset}px` }}
                className={`animate-pop pointer-events-none absolute top-[30px] left-1/2 text-[1.3rem] font-bold ${
                  pop.type === "don" ? "text-don" : "text-glow"
                }`}
              >
                {pop.type === "don" ? "ドン" : "カッ"}
              </span>
            ))}
            <div className="text-mist font-mono text-[0.75rem] tracking-[0.1em] uppercase">
              <b className="font-display mr-1 text-[1.35rem] font-bold text-white">
                {combo}
              </b>
              {t("taiko.combo")}
            </div>
            <p className="text-dim font-mono text-[0.7rem]">
              F J ドン · D K カッ
            </p>
          </div>

          <div className="flex min-w-0 flex-[1_1_260px] flex-col gap-3.5">
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <h4 className="text-lg font-bold text-white">
                {t("taiko.song")}
              </h4>
              <span className="text-dim font-mono text-[0.72rem] tracking-[0.08em]">
                {BPM} BPM
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <div
                role="group"
                aria-label={t("taiko.level")}
                className="border-line inline-flex rounded-full border bg-[rgb(2_10_22/0.4)] p-[3px]"
              >
                {LEVELS.map(({ id, stars }) => (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={difficulty === id}
                    disabled={busy}
                    onClick={() => game.current?.setDifficulty(id)}
                    className={`inline-flex h-8 items-center gap-1.5 rounded-full px-3.5 text-[0.85rem] font-semibold transition-colors disabled:cursor-not-allowed ${
                      difficulty === id
                        ? "bg-[rgb(125_211_252/0.16)] text-white"
                        : "text-mist disabled:hover:text-mist hover:text-white"
                    }`}
                  >
                    {t(`taiko.${id}`)}
                    <span className="font-code text-gold text-[0.72rem]">
                      ★{stars}
                    </span>
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() =>
                  busy ? game.current?.stop() : game.current?.start()
                }
                className={busy ? btn.ghostSm : btn.primarySm}
              >
                <span aria-hidden="true">{busy ? "■" : "▶"}</span>{" "}
                {t(busy ? "game.stop" : "game.play")}
              </button>
            </div>
            <div className="text-mist flex flex-wrap items-baseline gap-x-5 gap-y-1 font-mono text-[0.75rem] tracking-[0.08em] uppercase [&_b]:font-bold">
              <span>
                {t("game.score")}{" "}
                <b className="font-display text-[1.2rem] text-white tabular-nums">
                  {number(stats.score)}
                </b>
              </span>
              <span>
                {t("game.best")}{" "}
                <b className="text-gold tabular-nums">{number(status.best)}</b>
                {status.newBest && (
                  <span className="text-gold ml-1.5">
                    ★ {t("game.newBest")}
                  </span>
                )}
              </span>
            </div>
            <p className="text-dim flex flex-wrap gap-x-3.5 font-mono text-[0.72rem] tracking-[0.06em] [&_b]:font-bold">
              <span>
                {great} <b className="text-gold">{stats.great}</b>
              </span>
              <span>
                {good} <b className="text-ink">{stats.good}</b>
              </span>
              <span>
                {miss} <b className="text-mist">{stats.miss}</b>
              </span>
            </p>
          </div>
        </div>
      </div>
    </article>
  );
}
