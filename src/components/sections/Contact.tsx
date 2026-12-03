import { copyText } from "@/hooks/stores/useToast";
import { useContent } from "@/hooks/useContent";
import { btn, cardShell, eyebrow, reveal, section, wrap } from "../ui/classes";

const MAILS = [
  ["overview.emailWeb.label", "overview.emailWeb.address"],
  ["overview.emailAcademic.label", "overview.emailAcademic.address"],
];

const row =
  "flex flex-wrap items-center gap-x-[18px] gap-y-2.5 rounded-2xl border border-line bg-[rgb(2_10_22/0.4)] px-[18px] py-3.5";
const label =
  "min-w-[140px] font-mono text-[0.72rem] font-bold tracking-[0.12em] text-dim uppercase";

export function Contact() {
  const { t } = useContent();

  return (
    <section id="contact" className={section}>
      <div className={wrap}>
        <div
          data-reveal
          data-spot
          className={`${cardShell} ${reveal} rounded-[32px] bg-[radial-gradient(600px_300px_at_85%_0%,rgb(96_165_250/0.22),transparent_70%),linear-gradient(135deg,rgb(10_38_68/0.95),rgb(4_17_34/0.96))] p-[clamp(28px,6vw,64px)]`}
        >
          <p className={eyebrow}>05 · {t("nav.contact")}</p>
          <h2 className="mt-3 text-[clamp(2.8rem,8vw,5.6rem)] leading-[1.02] font-bold tracking-[-0.035em] text-white">
            {t("contact.title")}
          </h2>
          <p className="mt-4 max-w-[44ch] text-[clamp(1.12rem,1.7vw,1.32rem)] leading-normal text-[#cfe0f3]">
            {t("contact.lede")}
          </p>
          <div className="mt-[30px] grid gap-2.5">
            {MAILS.map(([labelKey, addressKey]) => {
              const address = t(addressKey);
              return (
                <div key={labelKey} className={row}>
                  <span className={label}>{t(labelKey)}</span>
                  <a
                    href={`mailto:${address}`}
                    className="hover:text-glow text-[clamp(1rem,2.4vw,1.35rem)] font-semibold break-all text-white"
                  >
                    {address}
                  </a>
                  <button
                    type="button"
                    onClick={() => copyText(address, t("copied"))}
                    className={`${btn.ghostSm} ml-auto`}
                  >
                    {t("copy")}
                  </button>
                </div>
              );
            })}
            <div className={row}>
              <span className={label}>{t("overview.callsign.label")}</span>
              <span className="font-code text-[1.2rem] font-bold text-white">
                BG2FGI · VK1ABA
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
