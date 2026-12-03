import { useContent } from "@/hooks/useContent";
import { useLanguage, type Language } from "@/hooks/stores/useLanguage";

const LANGUAGES: Language[] = ["en", "zh", "ja"];

export function LanguageSelector() {
  const { t, language } = useContent();
  const setLanguage = useLanguage((state) => state.setLanguage);

  return (
    <div
      role="group"
      aria-label={t("languageSelector.label")}
      className="border-line flex gap-0.5 rounded-full border bg-[rgb(2_10_22/0.55)] p-[3px]"
    >
      {LANGUAGES.map((option) => (
        <button
          key={option}
          type="button"
          aria-pressed={option === language}
          aria-label={t(`languageSelector.${option}`)}
          onClick={() => setLanguage(option)}
          className={`h-[30px] min-w-11 rounded-full px-2.5 text-[0.8rem] font-bold transition-colors ${
            option === language
              ? "bg-azure text-[#03121f]"
              : "text-mist hover:text-white"
          }`}
        >
          {t(`languageSelector.${option}Short`)}
        </button>
      ))}
    </div>
  );
}
