import { useEffect, useRef, useState } from "react";
import { useContent } from "@/hooks/useContent";
import { useReducedMotion } from "@/hooks/useMediaQuery";
import { reveal } from "../ui/classes";
import ana from "@/assets/images/logos/ana.svg";
import anu from "@/assets/images/logos/anu.svg";
import ritsumeikan from "@/assets/images/logos/ritsumeikan.svg";
import umich from "@/assets/images/logos/umich.svg";
import waseda from "@/assets/images/logos/waseda.svg";

type Status = "boarding" | "inflight" | "landed";

/*
 * Each stop is a "flight": IATA code of the nearest airport, flight number by year, CV status,
 * and the institution's logo where a real board shows the airline's.
 */
const BOARD: {
  code: string;
  flight: string;
  status: Status;
  key: string;
  logo: string;
  bullets: number;
}[] = [
  {
    code: "HND",
    flight: "RB26",
    status: "inflight",
    key: "education.waseda",
    logo: waseda,
    bullets: 2,
  },
  {
    code: "ITM",
    flight: "RB25",
    status: "landed",
    key: "experience.research",
    logo: ritsumeikan,
    bullets: 2,
  },
  {
    code: "KIX",
    flight: "NH25",
    status: "landed",
    key: "experience.ana",
    logo: ana,
    bullets: 2,
  },
  {
    code: "CBR",
    flight: "RB23",
    status: "landed",
    key: "education.anu",
    logo: anu,
    bullets: 3,
  },
  {
    code: "ITM",
    flight: "RB22",
    status: "landed",
    key: "education.ritsumeikan",
    logo: ritsumeikan,
    bullets: 5,
  },
  {
    code: "DTW",
    flight: "RB24",
    status: "landed",
    key: "education.icpsr",
    logo: umich,
    bullets: 1,
  },
];

const FLAP_CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";

const STATUS_CLASS: Record<Status, string> = {
  boarding:
    "bg-[rgb(110_231_183/0.1)] text-mint before:size-[7px] before:animate-st-pulse before:rounded-full before:bg-current",
  inflight:
    "bg-[rgb(125_211_252/0.1)] text-glow before:size-[7px] before:animate-st-pulse before:rounded-full before:bg-current",
  landed: "bg-[rgb(148_197_255/0.06)] text-dim",
};

/* 158px when · 106px logo and flight · 118px code · details · 150px status */
const COLUMNS =
  "grid grid-cols-[158px_106px_118px_1fr_150px] items-center gap-4 px-5";

/** Spins a row of characters through random letters before landing on their own. */
function rollFlaps(spans: HTMLElement[]) {
  spans.forEach((span, i) => {
    const target = span.dataset.c ?? "";
    const token = String(Number(span.dataset.roll ?? 0) + 1);
    span.dataset.roll = token;
    let n = 6 + Math.floor(Math.random() * 8);
    const tick = () => {
      if (span.dataset.roll !== token) return;
      span.classList.remove("animate-flip", "text-[#c7d6e8]");
      if (n-- <= 0) {
        span.textContent = target;
        return;
      }
      span.textContent =
        FLAP_CHARS[Math.floor(Math.random() * FLAP_CHARS.length)];
      void span.offsetWidth;
      span.classList.add("animate-flip", "text-[#c7d6e8]");
      setTimeout(tick, 55);
    };
    setTimeout(tick, i * 60);
  });
}

/** Characters written by the flap animation; React renders the empty cells once. */
function FlapText({ text, className }: { text: string; className: string }) {
  return (
    <span aria-label={text} className="flex gap-[3px]">
      {[...text].map((c, i) => (
        <span
          key={i}
          data-c={c}
          aria-hidden="true"
          className={className}
          ref={(el) => {
            if (el && !el.textContent) el.textContent = c;
          }}
        />
      ))}
    </span>
  );
}

function Clock() {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 15000);
    return () => clearInterval(timer);
  }, []);

  const time = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Tokyo",
    hour: "2-digit",
    minute: "2-digit",
  }).format(now);

  return <span className="text-mist tracking-[0.1em]">TYO {time} JST</span>;
}

export function DepartureBoard() {
  const { t } = useContent();
  const reduced = useReducedMotion();
  const [open, setOpen] = useState<Set<number>>(() => new Set());
  const bodyRef = useRef<HTMLDivElement>(null);

  /* Each row's codes roll whenever the row scrolls into view. */
  useEffect(() => {
    if (reduced) return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          rollFlaps([
            ...entry.target.querySelectorAll<HTMLElement>("[data-c]"),
          ]);
        }
      },
      { threshold: 0.6 },
    );
    bodyRef.current
      ?.querySelectorAll("[data-row]")
      .forEach((row) => observer.observe(row));
    return () => observer.disconnect();
  }, [reduced]);

  const toggle = (i: number) => {
    const next = new Set(open);
    if (next.has(i)) next.delete(i);
    else next.add(i);
    setOpen(next);
  };

  return (
    <div
      data-reveal
      className={`${reveal} border-line overflow-hidden rounded-[22px] border bg-linear-to-b from-[#030c19] to-[#020812] shadow-[inset_0_1px_0_rgb(255_255_255/0.04),0_30px_70px_rgb(0_0_0/0.35)]`}
    >
      <div className="border-line text-gold flex items-center justify-between gap-3 border-b px-5 py-3.5 font-mono text-[0.8rem] font-bold tracking-[0.18em] uppercase">
        <span>{t("board.title")} · RB</span>
        <Clock />
      </div>
      <div
        aria-hidden="true"
        className={`${COLUMNS} border-line text-dim h-[38px] border-b font-mono text-[0.68rem] font-bold tracking-[0.16em] uppercase max-[860px]:hidden`}
      >
        <span>{t("board.when")}</span>
        <span>{t("board.flight")}</span>
        <span>{t("board.to")}</span>
        <span>{t("board.what")}</span>
        <span>{t("board.status")}</span>
      </div>
      <div ref={bodyRef}>
        {BOARD.map((row, i) => {
          const isOpen = open.has(i);
          const id = `board-detail-${i}`;
          return (
            <div
              key={row.key}
              className="border-b border-[rgb(148_197_255/0.07)] last:border-b-0"
            >
              <button
                type="button"
                data-row
                aria-expanded={isOpen}
                aria-controls={id}
                onClick={() => toggle(i)}
                className={`${COLUMNS} min-h-[76px] w-full py-3 text-left transition-colors hover:bg-[rgb(96_165_250/0.06)] max-[860px]:grid-cols-[1fr_auto] max-[860px]:gap-3 max-[860px]:p-4 max-[860px]:[grid-template-areas:'flap_st'_'what_what'_'when_flight'] ${
                  isOpen ? "bg-[rgb(96_165_250/0.06)]" : ""
                }`}
              >
                <span className="font-mono text-[0.8rem] text-[#c7d6e8] max-[860px]:[grid-area:when]">
                  {t(`${row.key}.date`)}
                </span>
                <span className="font-code text-gold flex items-center gap-2.5 text-[0.85rem] font-bold max-[860px]:justify-self-end max-[860px]:[grid-area:flight]">
                  <img
                    src={row.logo}
                    alt=""
                    draggable={false}
                    className="h-8 w-12 flex-none object-contain"
                  />
                  <FlapText text={row.flight} className="inline-block" />
                </span>
                <span className="max-[860px]:[grid-area:flap]">
                  <FlapText
                    text={row.code}
                    className="font-code relative inline-grid h-[1.95em] w-[1.55em] place-items-center rounded-[5px] bg-[linear-gradient(#112540_50%,#0b1a2f_50%)] text-[1.05rem] text-[#f8fafc] shadow-[inset_0_-1px_0_#000,0_1px_0_rgb(255_255_255/0.04)] after:absolute after:inset-x-0 after:top-1/2 after:h-px after:bg-[rgb(0_0_0/0.4)]"
                  />
                </span>
                <span className="max-[860px]:[grid-area:what]">
                  <strong className="block leading-[1.3] font-semibold text-white">
                    {t(`${row.key}.title`)}
                  </strong>
                  <small className="text-mist mt-[3px] block text-[0.85rem] leading-[1.35]">
                    {t(`${row.key}.meta`)}
                  </small>
                </span>
                <span className="flex items-center justify-between gap-2.5 max-[860px]:[grid-area:st]">
                  <span
                    className={`inline-flex items-center gap-2 rounded-md px-2.5 py-1.5 font-mono text-[0.72rem] font-bold tracking-[0.12em] whitespace-nowrap uppercase ${STATUS_CLASS[row.status]}`}
                  >
                    {t(`st.${row.status}`)}
                  </span>
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    aria-hidden="true"
                    className={`ease-snap size-[18px] flex-none transition-[rotate,color] duration-300 ${
                      isOpen ? "text-glow rotate-45" : "text-dim"
                    }`}
                  >
                    <path d="M12 5v14M5 12h14" />
                  </svg>
                </span>
              </button>
              <div
                id={id}
                className={`ease-snap grid transition-[grid-template-rows] duration-400 ${
                  isOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
                }`}
              >
                <div className="overflow-hidden">
                  <ul className="pt-0.5 pr-5 pb-[22px] pl-[calc(20px+158px+106px+118px+48px+18px)] text-[0.93rem] text-[#b9cbe2] max-[860px]:pt-0 max-[860px]:pr-4 max-[860px]:pb-[18px] max-[860px]:pl-[34px] [&>li+li]:mt-1.5">
                    {Array.from({ length: row.bullets }, (_, b) => (
                      <li key={b} className="list-disc">
                        {t(`${row.key}.bullet${b + 1}`)}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
