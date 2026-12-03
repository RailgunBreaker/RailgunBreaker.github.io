import { useRef, useState } from "react";
import { useContent } from "@/hooks/useContent";
import {
  highlights,
  PEXELS_PROFILE_URL,
  pexelsProfile,
  pexelsUpdatedAt,
  photoAlt,
  photoPage,
  photos,
  photoUrl,
  PHOTO_FILTERS,
  type Photo,
  type PhotoFilter,
} from "@/lib/pexels";
import {
  btn,
  card,
  cardFill,
  chip,
  reveal,
  section,
  sectionTitle,
  eyebrow,
  wrap,
} from "../ui/classes";
import { CountUp } from "../ui/CountUp";
import { Lightbox } from "./Lightbox";

const PAGE = 24;
const GEAR = ["z7ii", "f3", "d7000", "bronica", "lightroom"];

const filterCounts = photos.reduce<Record<string, number>>(
  (counts, photo) => {
    counts[photo.category] = (counts[photo.category] ?? 0) + 1;
    return counts;
  },
  { all: photos.length },
);

type TileProps = {
  photo: Photo;
  index: number;
  onOpen: () => void;
  width: number;
  /** Mosaic tile: fills its grid cell and shows its number. */
  mosaic?: boolean;
  className?: string;
};

function PhotoTile({
  photo,
  index,
  onOpen,
  width,
  mosaic,
  className = "",
}: TileProps) {
  const { t } = useContent();
  const [loaded, setLoaded] = useState(false);

  return (
    <a
      href={photoPage(photo)}
      onClick={(e) => {
        e.preventDefault();
        onOpen();
      }}
      style={{
        backgroundColor: photo.color ?? "#0b2747",
        animationDelay: `${(index % PAGE) * 25}ms`,
      }}
      className={`group animate-fade-up relative block break-inside-avoid overflow-hidden rounded-2xl border border-[rgb(148_197_255/0.1)] ${mosaic ? "h-full" : "mb-3.5 min-h-[140px]"} ${className}`}
    >
      <img
        src={photoUrl(photo, width)}
        alt={photoAlt(photo)}
        width={photo.width}
        height={photo.height}
        loading="lazy"
        decoding="async"
        onLoad={() => setLoaded(true)}
        onError={() => setLoaded(true)}
        className={`ease-snap w-full transition-[scale,opacity] duration-700 group-hover:scale-106 ${
          loaded ? "opacity-100" : "opacity-0"
        } ${mosaic ? "h-full object-cover" : "h-auto"}`}
      />
      {mosaic && (
        <span
          aria-hidden="true"
          className="font-code absolute top-2.5 left-2.5 rounded-md bg-[rgb(1_8_21/0.55)] px-[7px] py-0.5 text-[0.68rem] font-bold text-white backdrop-blur-xs"
        >
          {String(index + 1).padStart(2, "0")}
        </span>
      )}
      <span className="ease-snap absolute inset-x-0 bottom-0 translate-y-2 bg-linear-to-b from-transparent to-[rgb(1_8_21/0.9)] px-3.5 pt-8 pb-3 text-[0.85rem] leading-[1.35] text-[#e6f0fb] opacity-0 transition-[opacity,translate] duration-300 group-hover:translate-y-0 group-hover:opacity-100 group-focus-visible:translate-y-0 group-focus-visible:opacity-100 [@media(hover:none)]:translate-y-0 [@media(hover:none)]:opacity-100">
        <span className="font-code text-glow mb-[3px] block text-[0.66rem] font-bold tracking-[0.14em] uppercase">
          {t(`f.${photo.category}`)}
        </span>
        {photo.title}
      </span>
    </a>
  );
}

function PexelsCard() {
  const { t, locale } = useContent();
  const when = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Tokyo",
  }).format(new Date(pexelsUpdatedAt));
  const number = new Intl.NumberFormat(locale);
  const cells = [
    ["uploads", number.format(pexelsProfile.uploads)],
    ["featured", number.format(pexelsProfile.featuredUploads)],
    ["rank", `#${number.format(pexelsProfile.allTimeRank)}`],
    ["followers", number.format(pexelsProfile.followers)],
  ];

  return (
    <a
      data-reveal
      data-spot
      href={PEXELS_PROFILE_URL}
      target="_blank"
      rel="noreferrer"
      className={`${card} ${cardFill} ${reveal} grid min-w-[min(100%,380px)] gap-1.5 px-6 py-5`}
    >
      <span className="text-mint inline-flex items-center gap-2 font-mono text-[0.68rem] font-bold tracking-[0.1em] uppercase">
        <span className="animate-ping-dot bg-mint size-2 flex-none rounded-full" />
        {t("px.synced", { when: `${when} JST` })}
      </span>
      <CountUp
        value={pexelsProfile.viewsAllTime}
        className="font-display text-[clamp(2.4rem,4.4vw,3.2rem)] leading-none font-bold tracking-[-0.035em] text-white tabular-nums"
      />
      <span className="text-mist text-[0.88rem]">
        {t("stat.views")} ·{" "}
        <em className="text-glow font-semibold whitespace-nowrap not-italic">
          {t("photos.profile")} ↗
        </em>
      </span>
      <span className="border-line text-mist mt-2.5 grid grid-cols-[repeat(4,auto)] gap-x-5 gap-y-1 border-t pt-3 text-[0.72rem] max-[760px]:grid-cols-[repeat(2,auto)]">
        {cells.map(([key, value]) => (
          <span key={key}>
            <strong className="font-display block text-[1.05rem] font-semibold text-white">
              {value}
            </strong>
            {t(`px.${key}`)}
          </span>
        ))}
      </span>
    </a>
  );
}

export function Photos() {
  const { t, locale } = useContent();
  const [filter, setFilter] = useState<PhotoFilter>("all");
  const [shown, setShown] = useState(PAGE);
  const [viewer, setViewer] = useState<{ list: Photo[]; index: number } | null>(
    null,
  );
  const dialogRef = useRef<HTMLDialogElement>(null);
  const filtered =
    filter === "all" ? photos : photos.filter((p) => p.category === filter);
  const number = new Intl.NumberFormat(locale);

  const open = (list: Photo[], index: number) => {
    setViewer({ list, index });
    dialogRef.current?.showModal();
  };

  return (
    <section id="photos" className={section}>
      <div className={wrap}>
        <div className="mb-[26px] grid grid-cols-1 gap-6 min-[900px]:grid-cols-[minmax(0,1fr)_auto] min-[900px]:items-end">
          <div data-reveal className={reveal}>
            <p className={eyebrow}>02 · {t("nav.photos")}</p>
            <h2 className={sectionTitle}>{t("photos.title")}</h2>
            <p className="text-mist mt-3.5 max-w-[46ch]">{t("photos.lede")}</p>
            <div className="mt-[18px] flex flex-wrap gap-2">
              {GEAR.map((key) => (
                <span key={key} className={chip}>
                  {t(`hobbies.photography.${key}`)}
                </span>
              ))}
            </div>
          </div>
          <PexelsCard />
        </div>

        <div
          data-reveal
          className={`${reveal} mt-10 mb-3.5 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1.5`}
        >
          <h3 className="text-[1.3rem] font-bold tracking-[-0.01em] text-white">
            {t("photos.highlights")}
          </h3>
          <span className="text-mist font-mono text-[0.75rem] tracking-[0.06em]">
            {t("photos.hlNote", {
              n: highlights.length,
              total: number.format(pexelsProfile.featuredUploads),
            })}
          </span>
        </div>
        <div
          data-reveal
          className={`${reveal} grid grid-flow-dense auto-rows-[clamp(150px,15vw,210px)] grid-cols-4 gap-3 max-[760px]:auto-rows-[130px] max-[760px]:grid-cols-2`}
        >
          {highlights.map((photo, i) => (
            <PhotoTile
              key={photo.id}
              photo={photo}
              index={i}
              mosaic
              width={i === 0 ? 1280 : 700}
              onOpen={() => open(highlights, i)}
              className={`${
                i === 0
                  ? "col-span-2 row-span-2 text-[1.05rem]"
                  : i === 5
                    ? "col-span-2"
                    : ""
              }`}
            />
          ))}
        </div>

        <div
          data-reveal
          className={`${reveal} mt-10 mb-3.5 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1.5`}
        >
          <h3 className="text-[1.3rem] font-bold tracking-[-0.01em] text-white">
            {t("photos.latest")}
          </h3>
          <span className="text-mist font-mono text-[0.75rem] tracking-[0.06em]">
            {t("photos.latestNote", { n: number.format(photos.length) })}
          </span>
        </div>
        <div role="group" className="mt-[26px] mb-[22px] flex flex-wrap gap-2">
          {PHOTO_FILTERS.map((key) => (
            <button
              key={key}
              type="button"
              aria-pressed={key === filter}
              onClick={() => {
                setFilter(key);
                setShown(PAGE);
              }}
              className={`h-[38px] rounded-full border px-4 text-[0.9rem] font-medium transition-colors ${
                key === filter
                  ? "border-transparent bg-[#e6f2ff] text-[#03121f]"
                  : "border-line text-mist hover:border-line-strong hover:text-white"
              }`}
            >
              {t(`f.${key}`)}
              <small className="font-code ml-[7px] opacity-60">
                {filterCounts[key] ?? 0}
              </small>
            </button>
          ))}
        </div>
        <div className="columns-[4_230px] gap-x-3.5">
          {filtered.slice(0, shown).map((photo, i) => (
            <PhotoTile
              key={`${filter}-${photo.id}`}
              photo={photo}
              index={i}
              width={600}
              onOpen={() => open(filtered, i)}
            />
          ))}
        </div>
        {shown < filtered.length && (
          <div className="mt-[18px] flex justify-center">
            <button
              type="button"
              onClick={() => setShown(shown + PAGE)}
              className={btn.ghost}
            >
              {t("photos.more")}
            </button>
          </div>
        )}
      </div>

      <Lightbox
        dialogRef={dialogRef}
        viewer={viewer}
        onIndex={(index) => viewer && setViewer({ ...viewer, index })}
        onClose={() => setViewer(null)}
      />
    </section>
  );
}
