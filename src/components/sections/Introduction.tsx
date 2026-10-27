import { Button } from "@heroui/react";
import { useState } from "react";
import { useContent } from "../../hooks/useContent";
import { Section } from "../layout/Section";
import {
  PortfolioSectionCard,
  PortfolioSectionContent,
  PortfolioSectionHeading,
} from "../ui/PortfolioSection";

const stages = ["materials", "processing", "downstream"] as const;
const questions = ["effects", "differences", "adaptation"];
const keys = [
  "title",
  "intro",
  "approach",
  "example",
  "exampleNote",
  "open",
  "scope",
  ...questions.flatMap((k) => [k + ".title", k + ".body"]),
  ...stages.flatMap((k) => [k + ".title", k + ".body"]),
];
const requests = keys.map((contentKey) => ({
  sectionName: "research",
  contentKey,
}));

export function Introduction() {
  const content = useContent(requests);
  const [stage, setStage] = useState<(typeof stages)[number]>("materials");
  return (
    <Section>
      <PortfolioSectionContent>
        <PortfolioSectionHeading>{content.title}</PortfolioSectionHeading>
        <p className="max-w-4xl text-lg leading-8 text-slate-200 md:text-xl">
          {content.intro}
        </p>
        <p className="max-w-4xl leading-7 text-slate-400">{content.approach}</p>
        <div className="grid gap-3 md:grid-cols-3">
          {questions.map((key, index) => (
            <PortfolioSectionCard key={key}>
              <span
                className="text-sm font-semibold tracking-widest text-sky-300"
                aria-hidden
              >
                0{index + 1}
              </span>
              <h3 className="mt-3 text-lg font-bold text-white">
                {content[key + ".title"]}
              </h3>
              <p className="mt-2 text-sm leading-7">{content[key + ".body"]}</p>
            </PortfolioSectionCard>
          ))}
        </div>
        <div className="rounded-2xl border border-sky-200/20 bg-slate-950/30 p-5 md:p-7">
          <h3 className="text-xl font-semibold text-white">
            {content.example}
          </h3>
          <p className="mt-2 text-sm leading-6 text-slate-400">
            {content.exampleNote}
          </p>
          <div
            className="my-5 grid gap-3 sm:grid-cols-3"
            role="group"
            aria-label={content.example}
          >
            {stages.map((key, index) => (
              <Button
                key={key}
                aria-pressed={stage === key}
                aria-controls="research-chain-detail"
                onPress={() => setStage(key)}
                className={
                  "h-auto min-h-16 justify-start rounded-xl border px-4 py-3 text-left whitespace-normal " +
                  (stage === key
                    ? "border-sky-300/60 bg-sky-300/15 text-sky-100"
                    : "border-blue-200/15 bg-slate-950/30 text-slate-300")
                }
              >
                <span className="mr-2 text-sky-300" aria-hidden>
                  0{index + 1}
                </span>
                {content[key + ".title"]}
              </Button>
            ))}
          </div>
          <p
            id="research-chain-detail"
            aria-live="polite"
            className="min-h-28 leading-7 text-slate-200 sm:min-h-21"
          >
            {content[stage + ".body"]}
          </p>
        </div>
        <div className="border-l-2 border-amber-200/40 pl-4">
          <h3 className="font-semibold text-amber-100">{content.open}</h3>
          <p className="mt-2 max-w-4xl text-sm leading-7 text-slate-400">
            {content.scope}
          </p>
        </div>
      </PortfolioSectionContent>
    </Section>
  );
}
