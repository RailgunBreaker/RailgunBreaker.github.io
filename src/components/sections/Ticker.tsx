import { pexelsProfile } from "@/lib/pexels";

const views = new Intl.NumberFormat("en", {
  notation: "compact",
  maximumFractionDigits: 2,
}).format(pexelsProfile.viewsAllTime);

const ITEMS = [
  "BG2FGI",
  "VK1ABA",
  "Waseda · Political Science",
  "SSCIM · pre-MVP",
  "太鼓の達人 · ACT No.1",
  "Nikon Z7II",
  "Bronica ECTL 6×6",
  "Microsoft Flight Simulator",
  "Boeing 787-10 · FL350",
  "宋国华 · 宋 国華",
  `${views} Pexels views`,
  "Gion Matsuri · 祇園祭",
  "Mt Fuji · 富士山",
  "Quomodo eradicari potest malum?",
];

/* Doubled so the loop can scroll by half its width without a seam. */
const LOOP = [...ITEMS, ...ITEMS];

export function Ticker() {
  return (
    <div
      aria-hidden="true"
      className="group border-line overflow-hidden border-y bg-[rgb(3_14_29/0.6)] py-3.5"
    >
      <div className="animate-marquee flex w-max group-hover:[animation-play-state:paused]">
        {LOOP.map((item, i) => (
          <span
            key={i}
            className="text-mist after:text-glow px-5 font-mono text-[0.8rem] font-bold tracking-[0.14em] whitespace-nowrap uppercase after:ml-10 after:content-['✦']"
          >
            {item}
          </span>
        ))}
      </div>
    </div>
  );
}
