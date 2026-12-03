import { useContent } from "@/hooks/useContent";
import { wrap } from "../ui/classes";

export function Footer() {
  const { t } = useContent();

  return (
    <footer className="text-dim pt-7 pb-10 text-[0.85rem]">
      <div className={`${wrap} flex flex-wrap justify-between gap-3`}>
        <span>© 2026 Guohua Song · RailgunBreaker · {t("footer.built")}</span>
        <a href="#top" className="hover:text-glow">
          {t("top")}
        </a>
      </div>
    </footer>
  );
}
