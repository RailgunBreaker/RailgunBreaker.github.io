import { useEffect, useRef, type RefObject } from "react";
import { useContent } from "@/hooks/useContent";
import { photoAlt, photoPage, photoUrl, type Photo } from "@/lib/pexels";
import { btn, eyebrowSm, roundBtn } from "../ui/classes";

type LightboxProps = {
  dialogRef: RefObject<HTMLDialogElement | null>;
  /** The open list and position, or null while closed. */
  viewer: { list: Photo[]; index: number } | null;
  onIndex: (index: number) => void;
  onClose: () => void;
};

const icon = (d: string) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    aria-hidden="true"
    className="size-4"
  >
    <path d={d} />
  </svg>
);

const navBtn =
  "absolute top-1/2 grid size-12 -translate-y-1/2 place-items-center rounded-full border border-line-strong bg-[rgb(3_16_33/0.7)] backdrop-blur-sm transition-colors hover:border-[rgb(125_211_252/0.6)] hover:bg-[rgb(96_165_250/0.16)]";

/** Full-screen photo viewer: arrows, swipe or keyboard to step, preloads its neighbours. */
export function Lightbox({
  dialogRef,
  viewer,
  onIndex,
  onClose,
}: LightboxProps) {
  const { t } = useContent();
  const imgRef = useRef<HTMLImageElement>(null);
  const swipeX = useRef<number | null>(null);
  const list = viewer?.list ?? [];
  const index = viewer?.index ?? 0;
  const photo = viewer ? list[index] : undefined;

  const step = (d: number) => onIndex((index + d + list.length) % list.length);

  /* Show the small cached size at once, then swap in the large one when it arrives. */
  useEffect(() => {
    if (!viewer) return;
    const { list: shown, index: at } = viewer;
    const hi = new Image();
    hi.onload = () => {
      if (imgRef.current) imgRef.current.src = hi.src;
    };
    hi.src = photoUrl(shown[at], 1600);
    for (const d of [1, -1]) {
      new Image().src = photoUrl(
        shown[(at + d + shown.length) % shown.length],
        1600,
      );
    }
    return () => {
      hi.onload = null;
    };
  }, [viewer]);

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") step(1);
        if (e.key === "ArrowLeft") step(-1);
      }}
      className="text-ink m-0 h-dvh max-h-none w-screen max-w-none border-0 bg-[rgb(1_6_15/0.94)] p-0 backdrop:bg-[rgb(1_6_15/0.6)] backdrop:backdrop-blur-[6px]"
    >
      {photo && (
        <div className="grid h-full grid-rows-[auto_1fr_auto] gap-3 px-[clamp(14px,3vw,28px)] py-3.5">
          <div className="text-mist flex items-center justify-between gap-3 font-mono text-[0.82rem]">
            <span>
              {index + 1} / {list.length}
            </span>
            <button
              type="button"
              aria-label={t("lb.close")}
              onClick={() => dialogRef.current?.close()}
              className={roundBtn}
            >
              {icon("M6 6l12 12M18 6L6 18")}
            </button>
          </div>
          <div
            onClick={(e) => {
              if (e.target === e.currentTarget) dialogRef.current?.close();
            }}
            onPointerDown={(e) => (swipeX.current = e.clientX)}
            onPointerUp={(e) => {
              if (swipeX.current === null) return;
              const dx = e.clientX - swipeX.current;
              swipeX.current = null;
              if (Math.abs(dx) > 50) step(dx < 0 ? 1 : -1);
            }}
            className="relative grid min-h-0 touch-pan-y place-items-center"
          >
            <img
              ref={imgRef}
              key={photo.id}
              src={photoUrl(photo, 600)}
              alt={photoAlt(photo)}
              className="max-h-[calc(100dvh_-_150px)] max-w-full rounded-xl object-contain shadow-[0_30px_80px_#000]"
            />
            <button
              type="button"
              aria-label={t("deck.prev")}
              onClick={() => step(-1)}
              className={`${navBtn} left-0`}
            >
              {icon("M15 18l-6-6 6-6")}
            </button>
            <button
              type="button"
              aria-label={t("deck.next")}
              onClick={() => step(1)}
              className={`${navBtn} right-0`}
            >
              {icon("M9 18l6-6-6-6")}
            </button>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-2.5">
            <div>
              <span className={`${eyebrowSm} mb-[3px] block`}>
                {t(`f.${photo.category}`)}
              </span>
              <div className="text-base text-[#e6f0fb]">{photo.title}</div>
              {photo.alt && photo.alt !== photo.title && (
                <div className="text-mist max-w-[72ch] text-[0.85rem]">
                  {photo.alt}
                </div>
              )}
            </div>
            <a
              href={photoPage(photo)}
              target="_blank"
              rel="noreferrer"
              className={btn.ghostSm}
            >
              {t("lb.open")} ↗
            </a>
          </div>
        </div>
      )}
    </dialog>
  );
}
