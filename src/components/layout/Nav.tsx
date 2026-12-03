import { useEffect, useState } from "react";
import tree from "@/assets/images/tree.jpg";
import { useContent } from "@/hooks/useContent";
import { btn } from "../ui/classes";
import { LanguageSelector } from "../ui/LanguageSelector";

const LINKS = [
  ["work", "nav.work"],
  ["photos", "nav.photos"],
  ["journey", "nav.journey"],
  ["off", "nav.off"],
] as const;
const SPY = ["work", "photos", "journey", "off", "contact"];

function useActiveSection() {
  const [active, setActive] = useState<string | null>(null);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) setActive(entry.target.id);
        }
      },
      { rootMargin: "-45% 0px -50% 0px" },
    );
    for (const id of SPY) {
      const section = document.getElementById(id);
      if (section) observer.observe(section);
    }
    return () => observer.disconnect();
  }, []);

  return active;
}

export function Nav() {
  const { t } = useContent();
  const active = useActiveSection();

  return (
    <header className="pointer-events-none fixed inset-x-0 top-3.5 z-50">
      <nav
        aria-label="Primary"
        className="border-line pointer-events-auto mx-auto flex w-[min(1180px,100%_-_24px)] items-center justify-between gap-3 rounded-full border bg-[rgb(3_16_33/0.62)] py-[7px] pr-[7px] pl-2.5 shadow-[0_10px_40px_rgb(0_0_0/0.35)] backdrop-blur-lg backdrop-saturate-140"
      >
        <a
          href="#top"
          className="flex items-center gap-2.5 font-bold tracking-[-0.01em] whitespace-nowrap"
        >
          <img
            src={tree}
            alt=""
            className="size-8 rounded-full object-cover shadow-[0_0_0_2px_#04121f,0_0_0_3px_var(--color-glow)]"
          />
          <span className="max-[520px]:hidden">RailgunBreaker</span>
        </a>
        <div className="flex gap-0.5 max-[900px]:hidden">
          {LINKS.map(([id, key]) => (
            <a
              key={id}
              href={`#${id}`}
              aria-current={active === id ? "location" : undefined}
              className={`rounded-full px-3.5 py-[7px] text-[0.92rem] transition-colors ${
                active === id
                  ? "bg-glow text-[#03121f]"
                  : "text-mist hover:bg-white/6 hover:text-white"
              }`}
            >
              {t(key)}
            </a>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <LanguageSelector />
          <a href="#contact" className={btn.primarySm}>
            {t("nav.contact")}
          </a>
        </div>
      </nav>
    </header>
  );
}
