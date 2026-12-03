import { useRef, useState, type KeyboardEvent } from "react";
import { useContent } from "@/hooks/useContent";
import {
  btn,
  card,
  cardFill,
  chip,
  eyebrowSm,
  reveal,
  section,
  wrap,
} from "../ui/classes";
import { SectionHead } from "../ui/SectionHead";
import { DepartureBoard } from "./DepartureBoard";

const SKILLS: [string, string[]][] = [
  [
    "skills.category.languages",
    ["chinese", "english", "japanese"].map((k) => `overview.language.${k}`),
  ],
  [
    "skills.category.programming",
    [
      "python",
      "r",
      "javascript",
      "java",
      "php",
      "html",
      "css",
      "markdown",
      "latex",
    ].map((k) => `skills.programming.${k}`),
  ],
  [
    "skills.category.statisticalData",
    [
      "regression",
      "bayesian",
      "network",
      "machineLearning",
      "quantitativeMethods",
    ].map((k) => `skills.statistical.${k}`),
  ],
  [
    "skills.category.technologiesTools",
    [
      "linux",
      "github",
      "git",
      "apache",
      "vscode",
      "pycharm",
      "spss",
      "arcgis",
      "nodejs",
      "playwright",
      "wordpress",
      "lamp",
    ].map((k) => `skills.tools.${k}`),
  ],
  [
    "skills.category.researchAnalysis",
    [
      "contentAnalysis",
      "mediaBias",
      "geopoliticalRisk",
      "macroeconomicRisk",
    ].map((k) => `skills.research.${k}`),
  ],
  [
    "skills.category.certifications",
    ["drivingLicense", "acma"].map((k) => `skills.certifications.${k}`),
  ],
];

const AWARDS = [
  "ritsumeikanTuition2022To2026",
  "glaStudyAbroad2024",
  "studyAbroadChallenge",
  "monbukagakusho2022",
  "ucr2022",
];

const panel = `${card} ${cardFill} ${reveal} p-6`;
const panelTitle = "mt-2 text-[1.3rem] font-bold tracking-[-0.01em] text-white";

function Toolkit() {
  const { t } = useContent();
  const [tab, setTab] = useState(1);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    const next =
      (tab + (e.key === "ArrowRight" ? 1 : -1) + SKILLS.length) % SKILLS.length;
    setTab(next);
    tabs.current[next]?.focus();
  };

  return (
    <div data-reveal data-spot className={panel}>
      <p className={eyebrowSm}>{t("journey.toolkit")}</p>
      <h3 className={panelTitle}>{t("skills.title")}</h3>
      <div role="tablist" className="my-4 flex flex-wrap gap-1.5">
        {SKILLS.map(([titleKey], i) => (
          <button
            key={titleKey}
            ref={(el) => {
              tabs.current[i] = el;
            }}
            type="button"
            role="tab"
            id={`skill-tab-${i}`}
            aria-selected={i === tab}
            aria-controls="skill-panel"
            tabIndex={i === tab ? 0 : -1}
            onClick={() => setTab(i)}
            onKeyDown={onKeyDown}
            className={`h-8 rounded-full border px-3 text-[0.82rem] transition-colors ${
              i === tab
                ? "border-[rgb(125_211_252/0.5)] bg-[rgb(125_211_252/0.14)] text-[#e6f6ff]"
                : "border-line text-mist hover:text-white"
            }`}
          >
            {t(titleKey)}
          </button>
        ))}
      </div>
      <div
        id="skill-panel"
        role="tabpanel"
        aria-labelledby={`skill-tab-${tab}`}
        className="flex flex-wrap gap-2"
      >
        {SKILLS[tab][1].map((key, i) => (
          <span
            key={`${tab}-${key}`}
            style={{ animationDelay: `${i * 25}ms` }}
            className={`${chip} animate-[fade-up_0.4s_var(--ease-snap)_both]`}
          >
            {t(key)}
          </span>
        ))}
      </div>
    </div>
  );
}

export function Journey() {
  const { t } = useContent();

  return (
    <section id="journey" className={section}>
      <div className={wrap}>
        <SectionHead
          index="03"
          label={t("nav.journey")}
          title={t("background.title")}
          sub={t("background.detail")}
        />

        <DepartureBoard />

        <div className="mt-4 grid grid-cols-1 gap-4 min-[900px]:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
          <Toolkit />
          <div data-reveal data-spot className={panel}>
            <p className={eyebrowSm}>{t("journey.recognition")}</p>
            <h3 className={panelTitle}>{t("awards.title")}</h3>
            <ul className="mt-3.5">
              {AWARDS.map((key) => (
                <li
                  key={key}
                  className="border-line before:text-gold grid grid-cols-[auto_1fr] gap-3 border-t border-dashed py-[11px] text-[0.92rem] leading-[1.45] text-[#c3d3e7] before:content-['✦']"
                >
                  {t(`awards.${key}`)}
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div
          data-reveal
          data-spot
          className={`${card} ${cardFill} ${reveal} mt-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 px-6 py-5`}
        >
          <p className="text-mist">{t("experience.cv.description")}</p>
          <a
            href="/Guohua.S-CV.pdf"
            target="_blank"
            rel="noreferrer"
            className={btn.ghost}
          >
            <span aria-hidden="true">↓</span> {t("experience.cv.action")}
          </a>
        </div>
      </div>
    </section>
  );
}
