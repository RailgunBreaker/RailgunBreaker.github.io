import { useContent } from "../../hooks/useContent";
import { Awards } from "../sections/Awards";
import { EducationBackground } from "../sections/EducationBackground";
import { Experience } from "../sections/Experience";
import { Hobbies } from "../sections/Hobbies";
import { Introduction } from "../sections/Introduction";
import { Overview } from "../sections/Overview";
import { Projects } from "../sections/Projects";
import { Skills } from "../sections/Skills";

const requests = ["background.title", "background.detail", "background.cv"].map(
  (contentKey) => ({ sectionName: "content", contentKey }),
);

export function App() {
  const content = useContent(requests);
  return (
    <div className="site-page-gradient min-h-dvh px-1.5 py-2 text-(--foreground) sm:px-4 sm:py-6 lg:py-10">
      <main className="site-main-gradient border-border mx-auto w-full max-w-6xl overflow-hidden rounded-xl border shadow-[0_30px_80px_rgb(0_0_0/0.5),inset_0_0_0_1px_rgb(149_193_255/0.08)] sm:rounded-3xl">
        <div className="flex w-full flex-col gap-2 p-2 sm:gap-3 sm:p-3">
          <Overview />
          <Introduction />
          <Projects />
          <Hobbies />
          <details className="group rounded-xl border border-blue-200/20 bg-slate-950/20">
            <summary className="cursor-pointer rounded-xl p-5 text-xl font-bold text-white focus-visible:outline-2 focus-visible:outline-sky-200 md:p-8">
              {content["background.title"]}
              <span className="mt-2 block text-sm font-normal text-slate-400">
                {content["background.detail"]}
              </span>
            </summary>
            <div className="flex flex-col gap-3 p-2 sm:p-3">
              <a
                className="self-start rounded-full border border-sky-200/30 px-5 py-2 text-sky-200 hover:bg-sky-300/10 focus-visible:outline-2 focus-visible:outline-sky-200"
                href="/Guohua.S-CV.pdf"
                target="_blank"
                rel="noreferrer"
              >
                {content["background.cv"]} ↗
              </a>
              <EducationBackground />
              <Experience />
              <Skills />
              <Awards />
            </div>
          </details>
        </div>
      </main>
    </div>
  );
}
