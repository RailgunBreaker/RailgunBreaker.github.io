import tree from "@/assets/images/tree.jpg";
import { useContent } from "@/hooks/useContent";
import { pexelsProfile } from "@/lib/pexels";
import { SSCIM_TSMC_URL } from "@/lib/sscim";
import { btn, reveal, wrap } from "../ui/classes";
import { CountUp } from "../ui/CountUp";
import { PhotoDeck } from "./PhotoDeck";

const NAME_PARTS = ["first", "second"] as const;

const STATS = [
  { key: "stat.views", value: pexelsProfile.viewsAllTime, compact: true },
  { key: "stat.visits", value: 2_000_000, compact: true, suffix: "+" },
  { key: "stat.photos", value: pexelsProfile.uploads },
  { key: "stat.langs", value: 3 },
];

export function Hero() {
  const { t } = useContent();

  return (
    <section className="pt-[clamp(112px,13vw,150px)] pb-12">
      <div
        className={`${wrap} grid grid-cols-1 items-center gap-14 min-[980px]:grid-cols-[minmax(0,0.96fr)_minmax(0,1.04fr)]`}
      >
        <div data-reveal className={reveal}>
          <span className="border-line inline-flex items-center gap-2.5 rounded-full border bg-[rgb(7_26_49/0.6)] py-1.5 pr-3.5 pl-[11px] text-[0.85rem] text-[#b9cbe2]">
            <span className="animate-ping-dot bg-mint size-2 flex-none rounded-full" />
            {t("hero.now")}
          </span>

          <h1 className="font-display mt-6 text-[clamp(3.3rem,8.2vw,6.8rem)] leading-[0.92] font-bold tracking-[-0.05em] text-white">
            <span className="block">
              <span className="via-glow ease-snap mr-[0.16em] inline-block size-[0.84em] rounded-full bg-linear-150 from-[#e0f2fe] via-45% to-[#1d4ed8] p-[0.04em] align-[-0.05em] shadow-[0_18px_44px_rgb(0_0_0/0.45)] transition-[rotate,scale] duration-600 hover:scale-105 hover:-rotate-[14deg]">
                <img
                  src={tree}
                  alt=""
                  className="size-full rounded-full border-[0.025em] border-[#04121f] object-cover"
                />
              </span>
              Railgun
            </span>
            <span className="block">
              <a
                href="https://en.wikipedia.org/wiki/Bromine"
                target="_blank"
                rel="noreferrer"
                aria-label="Br, Bromine"
                className="ease-snap relative mt-[0.06em] mr-[0.02em] inline-grid place-items-center rounded-[0.16em] border border-[rgb(148_197_255/0.38)] bg-linear-150 from-[rgb(96_165_250/0.32)] to-[rgb(11_43_80/0.92)] px-[0.16em] pt-[0.12em] pb-[0.26em] tracking-[-0.03em] shadow-[inset_0_1px_0_rgb(255_255_255/0.14),0_18px_44px_rgb(0_0_0/0.35)] transition-[translate,rotate,box-shadow] duration-400 hover:-translate-y-1.5 hover:-rotate-4 hover:shadow-[0_0_0_1px_rgb(125_211_252/0.55),0_26px_60px_rgb(56_189_248/0.25)]"
              >
                <span className="font-code text-glow absolute top-[0.2em] left-[0.22em] text-[0.13em] leading-none font-bold tracking-normal">
                  35
                </span>
                <span className="font-code absolute top-[0.2em] right-[0.22em] text-[0.1em] leading-none font-normal tracking-normal text-[rgb(219_232_247/0.55)]">
                  79.904
                </span>
                Br
                <span className="font-code absolute inset-x-0 bottom-[0.2em] text-center text-[0.105em] leading-none font-normal tracking-[0.04em] text-[rgb(219_232_247/0.72)]">
                  Bromine
                </span>
              </a>
              eaker
            </span>
          </h1>

          <div className="mt-[22px] inline-flex items-end gap-[0.35em] text-[clamp(1.2rem,2.2vw,1.55rem)] font-medium text-[#a9bcd5]">
            {NAME_PARTS.map((part) => {
              const text = t(`overview.legalName.${part}.text`);
              const reading = t(`overview.legalName.${part}.annotation`);
              return reading === "__none__" ? (
                <span key={part}>{text}</span>
              ) : (
                <ruby key={part}>
                  {text}
                  <rt className="text-glow pb-0.5 text-[0.5em]">{reading}</rt>
                </ruby>
              );
            })}
          </div>

          <p className="mt-4 max-w-[36ch] text-[clamp(1.12rem,1.7vw,1.32rem)] leading-normal text-[#cfe0f3]">
            {t("overview.summary")}
          </p>
          <p className="text-mist mt-3.5 max-w-[60ch] text-[0.98rem]">
            {t("introduction.academic")}
          </p>
          <p className="mt-3.5 max-w-[60ch] border-l-2 border-[rgb(125_211_252/0.45)] pl-3.5 text-[0.98rem] text-[#b9cde3]">
            <span className="text-glow mb-1 block font-mono text-[0.68rem] font-bold tracking-[0.16em] uppercase">
              {t("hero.researchTag")}
            </span>
            {t("introduction.researchFocus")}
          </p>

          <div className="mt-7 flex flex-wrap gap-2.5">
            <a href="#photos" className={btn.primary}>
              {t("hero.photos")} <span aria-hidden="true">↓</span>
            </a>
            <a
              href={SSCIM_TSMC_URL}
              target="_blank"
              rel="noreferrer"
              className={btn.ghost}
            >
              {t("hero.sscim")} <span aria-hidden="true">↗</span>
            </a>
            <a href="#contact" className={btn.ghost}>
              {t("hero.email")}
            </a>
          </div>

          <div className="border-line bg-line mt-9 grid grid-cols-2 gap-px overflow-hidden rounded-[18px] border sm:grid-cols-4">
            {STATS.map(({ key, ...stat }) => (
              <div
                key={key}
                className="bg-[rgb(4_17_34/0.88)] px-[18px] py-3.5"
              >
                <CountUp
                  {...stat}
                  className="font-display block text-[1.7rem] font-semibold tracking-[-0.02em] text-white tabular-nums"
                />
                <span className="text-mist text-[0.8rem] leading-[1.3]">
                  {t(key)}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div
          data-reveal
          className={`${reveal} grid grid-cols-1 justify-items-center gap-[34px]`}
        >
          <PhotoDeck />
        </div>
      </div>
    </section>
  );
}
