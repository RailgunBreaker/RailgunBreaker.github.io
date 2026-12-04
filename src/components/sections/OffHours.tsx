import { copyText } from "@/hooks/stores/useToast";
import { useContent } from "@/hooks/useContent";
import { GENSHIN_UID } from "@/lib/profiles";
import {
  card,
  cardFill,
  chip,
  eyebrowSm,
  reveal,
  section,
  wrap,
} from "../ui/classes";
import { SectionHead } from "../ui/SectionHead";
import { FlightTile } from "./FlightTile";
import { RadioTile } from "./RadioTile";
import { TaikoTile } from "./TaikoTile";

const PROFILES: { icon: string; key: string; href?: string }[] = [
  { icon: "GH", key: "github", href: "https://github.com/RailgunBreaker" },
  { icon: "WWW", key: "website", href: "https://railgunbreaker.icu" },
  {
    icon: "BILI",
    key: "bilibili",
    href: "https://space.bilibili.com/272949721",
  },
  {
    icon: "STM",
    key: "steam",
    href: "https://steamcommunity.com/id/railgunbreaker/",
  },
  { icon: "GI", key: "genshin" },
];

const ALSO: [string, string[]][] = [
  ["hobbies.video.title", ["hobbies.video.premiere", "hobbies.video.resolve"]],
  [
    "hobbies.badminton.title",
    ["hobbies.badminton.recreational", "hobbies.badminton.racket"],
  ],
  ["hobbies.postcards.title", ["hobbies.postcards.souvenir"]],
];

const tile = `${card} ${cardFill} ${reveal} col-span-full flex min-w-0 flex-col gap-3.5 p-6`;
const profileRow =
  "flex w-full items-center gap-3 rounded-xl border border-[rgb(148_197_255/0.1)] bg-[rgb(2_10_22/0.3)] px-3 py-2.5 text-left transition-[background-color,border-color,translate] duration-200 ease-snap hover:translate-x-[3px] hover:border-[rgb(148_197_255/0.3)] hover:bg-[rgb(96_165_250/0.08)]";

function Profiles() {
  const { t } = useContent();

  return (
    <article
      data-reveal
      data-spot
      className={`${tile} min-[1001px]:col-[1/span_3]`}
    >
      <p className={eyebrowSm}>{t("hobbies.profile.title")}</p>
      <ul className="flex flex-col gap-1.5">
        {PROFILES.map(({ icon, key, href }) => {
          const inner = (
            <>
              <span
                aria-hidden="true"
                className="font-code text-glow grid size-[34px] flex-none place-items-center rounded-[10px] bg-[rgb(96_165_250/0.12)] text-[0.68rem] font-bold"
              >
                {icon}
              </span>
              <span className="text-[0.92rem] font-semibold text-[#e6f0fb]">
                {t(`hobbies.profile.${key}.label`)}
              </span>
              <span className="text-mist ml-auto min-w-0 truncate text-[0.85rem]">
                {t(`hobbies.profile.${key}.value`)} {href ? "↗" : "⧉"}
              </span>
            </>
          );
          return (
            <li key={key}>
              {href ? (
                <a
                  href={href}
                  target="_blank"
                  rel="noreferrer"
                  className={profileRow}
                >
                  {inner}
                </a>
              ) : (
                <button
                  type="button"
                  title={t("copy")}
                  onClick={() => copyText(GENSHIN_UID, t("copied"))}
                  className={profileRow}
                >
                  {inner}
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </article>
  );
}

export function OffHours() {
  const { t } = useContent();

  return (
    <section id="off" className={section}>
      <div className={wrap}>
        <SectionHead
          index="04"
          label={t("nav.off")}
          title={t("off.title")}
          sub={t("introduction.personal")}
        />

        <div className="grid grid-cols-6 gap-4 max-[620px]:grid-cols-1">
          <RadioTile />
          <FlightTile />
          <TaikoTile />
          <Profiles />
          <article
            data-reveal
            data-spot
            className={`${tile} min-[1001px]:col-[4/span_3]`}
          >
            <p className={eyebrowSm}>{t("also")}</p>
            <div className="grid gap-x-7 gap-y-[18px] min-[760px]:max-[1000px]:grid-cols-3">
              {ALSO.map(([title, keys]) => (
                <div key={title}>
                  <h4 className="mb-2.5 text-base font-bold text-white">
                    {t(title)}
                  </h4>
                  <div className="flex flex-wrap gap-2">
                    {keys.map((key) => (
                      <span key={key} className={chip}>
                        {t(key)}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </article>
        </div>
      </div>
    </section>
  );
}
