import { z } from "zod";
import { useLanguage, type Language } from "./stores/useLanguage";

const localizedContentSchema = z.object({
  en: z.string().min(1),
  zh: z.string().min(1),
  ja: z.string().min(1),
});
const contentSchema = z.record(z.string().min(1), localizedContentSchema);

const contentSections = import.meta.glob("../assets/i18n/*.json", {
  eager: true,
  import: "default",
}) as Record<string, unknown>;

/* Every i18n file is validated once and merged into one dictionary; keys must be unique across files. */
const dictionary = new Map<string, z.infer<typeof localizedContentSchema>>();

for (const [file, section] of Object.entries(contentSections)) {
  for (const [key, value] of Object.entries(contentSchema.parse(section))) {
    if (dictionary.has(key)) {
      throw new Error(`Duplicate i18n key "${key}" in ${file}`);
    }
    dictionary.set(key, value);
  }
}

export type { Language };
export type TranslationValues = Record<string, string | number>;
export type Translate = (key: string, values?: TranslationValues) => string;

export function translate(
  language: Language,
  key: string,
  values?: TranslationValues,
): string {
  const entry = dictionary.get(key);

  if (!entry) {
    console.warn(`Missing i18n key "${key}"`);
    return key;
  }

  let text = entry[language];

  for (const [name, value] of Object.entries(values ?? {})) {
    text = text.replaceAll(`{${name}}`, String(value));
  }

  return text;
}

/** BCP 47 locale for Intl formatting of the active language. */
export function localeOf(language: Language) {
  return language === "zh" ? "zh-CN" : language;
}

export function useContent() {
  const language = useLanguage((state) => state.language);
  const t: Translate = (key, values) => translate(language, key, values);

  return { t, language, locale: localeOf(language) };
}
