import { copyText } from "@/hooks/stores/useToast";
import { useContent } from "@/hooks/useContent";
import { GENSHIN_UID } from "@/lib/profiles";
import { wrap } from "../ui/classes";

/** A tilted top hat with a water drop: the oshi badge's own mark, not character art. */
function HatMark() {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className="size-[18px] flex-none"
    >
      <g className="origin-[11px_17px] -rotate-12 transition-transform duration-300 group-hover:-rotate-3">
        <ellipse cx="11" cy="17.6" rx="8.4" ry="2.1" className="fill-azure" />
        <path
          d="M6.6 8.2Q11 6.6 15.4 8.2V17.2H6.6Z"
          className="fill-[#1e3a6e]"
        />
        <rect x="6.6" y="14.2" width="8.8" height="1.9" className="fill-ink" />
      </g>
      <path
        d="M19.4 2.6c1.5 1.9 2.3 3.2 2.3 4.3a2.3 2.3 0 0 1-4.6 0c0-1.1.8-2.4 2.3-4.3Z"
        className="fill-glow transition-transform duration-300 group-hover:-translate-y-0.5"
      />
    </svg>
  );
}

export function Footer() {
  const { t } = useContent();

  return (
    <footer className="text-dim pt-7 pb-10 text-[0.85rem]">
      <div
        className={`${wrap} flex flex-wrap items-center justify-between gap-3`}
      >
        <span>© 2026 Guohua Song · RailgunBreaker · {t("footer.built")}</span>
        <button
          type="button"
          title={t("footer.oshiCopy")}
          onClick={() => copyText(GENSHIN_UID, t("copied"))}
          className="group text-mist hover:text-glow inline-flex items-center gap-2 rounded-full border border-[rgb(125_211_252/0.22)] bg-[rgb(96_165_250/0.07)] py-1 pr-3.5 pl-2.5 transition-colors hover:border-[rgb(125_211_252/0.5)] hover:bg-[rgb(96_165_250/0.12)]"
        >
          <HatMark />
          {t("footer.oshi")}
        </button>
        <a href="#top" className="hover:text-glow">
          {t("top")}
        </a>
      </div>
    </footer>
  );
}
