import sscimLogo from "@/assets/images/sscim-logo.webp";
import { useContent } from "@/hooks/useContent";
import { SSCIM_SOURCE_URL, SSCIM_TSMC_URL } from "@/lib/sscim";
import { SupplierNetwork } from "../network/SupplierNetwork";
import {
  btn,
  card,
  cardFill,
  cardShell,
  eyebrowSm,
  reveal,
  section,
  wrap,
} from "../ui/classes";
import { SectionHead } from "../ui/SectionHead";

const mini = `${card} ${cardFill} ${reveal} flex flex-col gap-2.5 p-6`;

export function Work() {
  const { t } = useContent();

  return (
    <section id="work" className={section}>
      <div className={wrap}>
        <SectionHead
          index="01"
          label={t("nav.work")}
          title={t("projects.title")}
        />

        <article
          data-reveal
          data-spot
          className={`${cardShell} ${reveal} grid grid-cols-1 gap-[30px] rounded-[28px] bg-linear-135 from-[rgb(10_38_68/0.92)] to-[rgb(5_22_43/0.96)] p-[clamp(22px,4vw,40px)]`}
        >
          <div className="grid grid-cols-1 gap-x-12 gap-y-1.5 min-[980px]:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] min-[980px]:items-end">
            <div>
              <p className={eyebrowSm}>{t("projects.sscim.eyebrow")}</p>
              <h3 className="mt-4">
                <img
                  src={sscimLogo}
                  alt={t("projects.sscim.title")}
                  width={880}
                  height={244}
                  draggable={false}
                  className="h-auto w-[min(100%,440px)]"
                />
              </h3>
              <p className="mt-3.5 text-[1.05rem] text-[#cfe0f3]">
                {t("projects.sscim.description")}
              </p>
            </div>
            <div>
              <p className="text-mist mt-3.5">{t("projects.sscim.detail")}</p>
              <span className="mt-[18px] inline-flex items-center gap-2 rounded-full border border-[rgb(252_211_77/0.28)] bg-[rgb(252_211_77/0.1)] px-3 py-1 text-[0.82rem] text-[#fde9a6]">
                ● {t("projects.sscim.status")}
              </span>
              <div className="mt-7 flex flex-wrap gap-2.5">
                <a
                  href={SSCIM_TSMC_URL}
                  target="_blank"
                  rel="noreferrer"
                  className={btn.primary}
                >
                  {t("sscim.tsmc")} ↗
                </a>
                <a
                  href={SSCIM_SOURCE_URL}
                  target="_blank"
                  rel="noreferrer"
                  className={btn.ghost}
                >
                  {t("projects.sscim.source")}
                </a>
              </div>
            </div>
          </div>
          <SupplierNetwork />
        </article>

        <div className="mt-4 grid grid-cols-1 gap-4 min-[760px]:grid-cols-2">
          <a
            data-reveal
            data-spot
            href="https://railgunbreaker.icu"
            target="_blank"
            rel="noreferrer"
            className={mini}
          >
            <p className={eyebrowSm}>WordPress · LAMP</p>
            <h4 className="text-[1.2rem] font-bold tracking-[-0.01em] text-white">
              railgunbreaker.icu
            </h4>
            <p className="text-mist text-[0.95rem]">{t("work.site")}</p>
            <span className="text-glow mt-auto self-start font-mono text-[0.8rem] font-bold tracking-[0.08em]">
              ↗ railgunbreaker.icu
            </span>
          </a>
          <div data-reveal data-spot className={mini}>
            <p className={eyebrowSm}>Node.js · Playwright</p>
            <h4 className="text-[1.2rem] font-bold tracking-[-0.01em] text-white">
              {t("work.scraper")}
            </h4>
            <p className="text-mist text-[0.95rem]">
              {t("experience.research.bullet2")}
            </p>
            <span className="text-glow mt-auto self-start font-mono text-[0.8rem] font-bold tracking-[0.08em]">
              NYT · The Times · The Guardian
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
