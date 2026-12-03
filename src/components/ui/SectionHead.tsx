import { eyebrow, reveal, sectionTitle } from "./classes";

type SectionHeadProps = {
  index: string;
  label: string;
  title: string;
  sub?: string;
};

/** Numbered eyebrow, section title and an optional side note. */
export function SectionHead({ index, label, title, sub }: SectionHeadProps) {
  return (
    <div
      data-reveal
      className={`${reveal} mb-9 flex flex-wrap items-end justify-between gap-x-10 gap-y-4`}
    >
      <div>
        <p className={eyebrow}>
          {index} · {label}
        </p>
        <h2 className={sectionTitle}>{title}</h2>
      </div>
      {sub && <p className="text-mist max-w-[46ch]">{sub}</p>}
    </div>
  );
}
