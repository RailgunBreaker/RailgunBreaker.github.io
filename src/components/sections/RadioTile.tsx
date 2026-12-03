import { useEffect, useRef, useState } from "react";
import { useContent } from "@/hooks/useContent";
import { audioContext } from "@/lib/audio";
import { btn, card, cardFill, chip, eyebrowSm, reveal } from "../ui/classes";

const CALLSIGNS = ["BG2FGI", "VK1ABA"];
const MORSE: Record<string, string> = {
  A: ".-",
  B: "-...",
  F: "..-.",
  G: "--.",
  I: "..",
  K: "-.-",
  V: "...-",
  1: ".----",
  2: "..---",
};
const UNIT = 0.075;
const SCOPE_BARS = Array.from({ length: 48 }, (_, i) => ({
  delay: `${i * -90}ms`,
  amp: (2.5 + Math.abs(Math.sin(i * 1.7)) * 5.5).toFixed(2),
}));

type Lit = { letters: Set<number>; symbol: number | null };

/** Plays a callsign in Morse at 650 Hz, lighting each symbol and the scope as it sounds. */
export function RadioTile() {
  const { t } = useContent();
  const [call, setCall] = useState(CALLSIGNS[0]);
  const [playing, setPlaying] = useState(false);
  const [lit, setLit] = useState<Lit>({ letters: new Set(), symbol: null });
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const osc = useRef<OscillatorNode | null>(null);

  const stop = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    try {
      osc.current?.stop();
    } catch {
      /* already stopped */
    }
    osc.current = null;
    setPlaying(false);
    setLit({ letters: new Set(), symbol: null });
  };

  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const play = () => {
    if (playing) {
      stop();
      return;
    }
    const ctx = audioContext();
    setPlaying(true);
    const start = ctx.currentTime + 0.08;
    let at = start;
    const tone = ctx.createOscillator();
    const gain = ctx.createGain();
    tone.type = "sine";
    tone.frequency.value = 650;
    gain.gain.value = 0;
    tone.connect(gain).connect(ctx.destination);
    tone.start(start);
    osc.current = tone;

    let k = 0;
    [...call].forEach((ch, letter) => {
      for (const symbol of MORSE[ch]) {
        const d = (symbol === "." ? 1 : 3) * UNIT;
        gain.gain.setValueAtTime(0, at);
        gain.gain.linearRampToValueAtTime(0.16, at + 0.006);
        gain.gain.setValueAtTime(0.16, at + d - 0.006);
        gain.gain.linearRampToValueAtTime(0, at + d);
        const index = k++;
        const on = (at - ctx.currentTime) * 1000;
        const off = (at + d - ctx.currentTime) * 1000;
        timers.current.push(
          setTimeout(
            () =>
              setLit((prev) => ({
                letters: new Set(prev.letters).add(letter),
                symbol: index,
              })),
            on,
          ),
          setTimeout(() => setLit((prev) => ({ ...prev, symbol: null })), off),
        );
        at += d + UNIT;
      }
      at += 2 * UNIT;
    });
    tone.stop(at + 0.05);
    timers.current.push(setTimeout(stop, (at - ctx.currentTime) * 1000 + 80));
  };

  /* Index of each letter's first symbol in the whole callsign. */
  const firstSymbol = [...call].map((_, i) =>
    [...call].slice(0, i).reduce((n, ch) => n + MORSE[ch].length, 0),
  );

  return (
    <article
      data-reveal
      data-spot
      className={`${card} ${cardFill} ${reveal} col-span-full flex min-w-0 flex-col gap-3.5 p-6 min-[1001px]:col-[1/span_3]`}
    >
      <p className={eyebrowSm}>{t("hobbies.radio.title")}</p>
      <div className="flex flex-wrap gap-2.5">
        {CALLSIGNS.map((c) => (
          <button
            key={c}
            type="button"
            aria-pressed={c === call}
            onClick={() => {
              stop();
              setCall(c);
            }}
            className={`font-code rounded-[14px] border px-3.5 py-1 text-[clamp(1.7rem,4vw,2.7rem)] leading-[1.2] font-bold tracking-[0.04em] transition-colors ${
              c === call
                ? "border-[rgb(125_211_252/0.45)] bg-[rgb(125_211_252/0.08)] text-white"
                : "border-line text-dim hover:text-[#c7d6e8]"
            }`}
          >
            {c}
          </button>
        ))}
      </div>
      <div aria-hidden="true" className="flex flex-wrap gap-[18px]">
        {[...call].map((ch, letter) => (
          <span key={letter} className="grid justify-items-center gap-1.5">
            <b
              className={`font-code text-[0.85rem] font-bold ${
                lit.letters.has(letter) ? "text-glow" : "text-mist"
              }`}
            >
              {ch}
            </b>
            <span className="flex h-2.5 items-center gap-1">
              {[...MORSE[ch]].map((symbol, s) => {
                const on = lit.symbol === firstSymbol[letter] + s;
                return (
                  <i
                    key={s}
                    className={`block h-2 rounded transition-[background-color,box-shadow] duration-50 ${
                      symbol === "." ? "w-2" : "w-6"
                    } ${on ? "bg-glow shadow-[0_0_12px_var(--color-glow)]" : "bg-[rgb(148_197_255/0.28)]"}`}
                  />
                );
              })}
            </span>
          </span>
        ))}
      </div>
      <div
        aria-hidden="true"
        className="border-line flex min-h-24 flex-1 items-center gap-[3px] overflow-hidden rounded-xl border bg-[rgb(2_10_22/0.5)] px-0.5"
      >
        {SCOPE_BARS.map((bar, i) => (
          <i
            key={i}
            style={{
              animationDelay: bar.delay,
              transform: lit.symbol !== null ? `scaleY(${bar.amp})` : undefined,
            }}
            className={`h-[10%] min-h-1.5 flex-1 rounded-[3px] transition-transform duration-[60ms] ease-linear ${
              lit.symbol !== null
                ? "bg-glow shadow-[0_0_10px_rgb(125_211_252/0.5)]"
                : "animate-scope-idle bg-[rgb(125_211_252/0.3)]"
            }`}
          />
        ))}
      </div>
      <div className="mt-auto flex flex-wrap items-center justify-between gap-3.5">
        <div className="flex flex-wrap gap-2">
          {["typeA", "acma", "station", "senhaix"].map((key) => (
            <span key={key} className={chip}>
              {t(`hobbies.radio.${key}`)}
            </span>
          ))}
        </div>
        <button type="button" onClick={play} className={btn.primarySm}>
          <span aria-hidden="true">{playing ? "■" : "▶"}</span>{" "}
          {t(playing ? "radio.stop" : "radio.play")}
        </button>
      </div>
    </article>
  );
}
