import { useEffect, useRef, useState } from "react";
import { useContent } from "@/hooks/useContent";
import { audioContext } from "@/lib/audio";
import { card, cardFill, chip, eyebrowSm, reveal } from "../ui/classes";

type Hit = "don" | "ka";
type Pop = { id: number; type: Hit; offset: number };

const KA_SHADOW =
  "inset 0 0 0 5px #4b3524, inset 0 0 0 9px #1a1009, 0 0 0 4px var(--color-glow), 0 0 40px rgb(125 211 252 / 0.6)";
const MUSIC = ["taiko", "phigros", "malody", "museDash"];

let noise: AudioBuffer | null = null;

/** Don: a pitched thump from the drum face. Ka: a short filtered click from the rim. */
function playHit(type: Hit) {
  const ctx = audioContext();
  const t0 = ctx.currentTime;
  if (type === "don") {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = "sine";
    o.frequency.setValueAtTime(170, t0);
    o.frequency.exponentialRampToValueAtTime(58, t0 + 0.22);
    g.gain.setValueAtTime(0.7, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.32);
    o.connect(g).connect(ctx.destination);
    o.start(t0);
    o.stop(t0 + 0.34);
    return;
  }
  if (!noise) {
    noise = ctx.createBuffer(1, ctx.sampleRate * 0.08, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    }
  }
  const n = ctx.createBufferSource();
  n.buffer = noise;
  const band = ctx.createBiquadFilter();
  band.type = "bandpass";
  band.frequency.value = 2400;
  band.Q.value = 3;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.9, t0);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.08);
  n.connect(band).connect(g).connect(ctx.destination);
  n.start(t0);
  const o = ctx.createOscillator();
  const og = ctx.createGain();
  o.type = "triangle";
  o.frequency.value = 1150;
  og.gain.setValueAtTime(0.25, t0);
  og.gain.exponentialRampToValueAtTime(0.001, t0 + 0.06);
  o.connect(og).connect(ctx.destination);
  o.start(t0);
  o.stop(t0 + 0.07);
}

export function TaikoTile() {
  const { t } = useContent();
  const [combo, setCombo] = useState(0);
  const [pops, setPops] = useState<Pop[]>([]);
  const drumRef = useRef<HTMLButtonElement>(null);
  const faceRef = useRef<HTMLSpanElement>(null);
  const comboTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const nextId = useRef(0);

  useEffect(() => () => clearTimeout(comboTimer.current), []);

  const hit = (type: Hit) => {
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
    setCombo((c) => c + 1);
    clearTimeout(comboTimer.current);
    comboTimer.current = setTimeout(() => setCombo(0), 1400);
  };

  return (
    <article
      data-reveal
      data-spot
      className={`${card} ${cardFill} ${reveal} col-span-full flex min-w-0 flex-row flex-wrap items-center gap-6 p-6 min-[1001px]:col-[1/span_3]`}
    >
      <div className="flex min-w-0 flex-[1_1_220px] flex-col gap-3">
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
      <div className="relative mx-auto grid flex-none justify-items-center gap-2.5">
        <button
          ref={drumRef}
          type="button"
          aria-label={t("taiko.drum")}
          onPointerDown={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            const dx = e.clientX - (r.left + r.width / 2);
            const dy = e.clientY - (r.top + r.height / 2);
            hit(Math.hypot(dx, dy) < (r.width / 2) * 0.62 ? "don" : "ka");
          }}
          onKeyDown={(e) => {
            const k = e.key.toLowerCase();
            if (k === "f" || k === "j" || k === "enter" || k === " ") {
              e.preventDefault();
              if (!e.repeat) hit("don");
            } else if (k === "d" || k === "k") {
              e.preventDefault();
              if (!e.repeat) hit("ka");
            }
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
        <p className="text-dim font-mono text-[0.7rem]">F J ドン · D K カッ</p>
      </div>
    </article>
  );
}
