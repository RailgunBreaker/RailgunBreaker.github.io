import { useEffect, useRef } from "react";
import { useContent } from "@/hooks/useContent";
import { useInView } from "@/hooks/useInView";
import { useReducedMotion } from "@/hooks/useMediaQuery";

type CountUpProps = {
  value: number;
  compact?: boolean;
  suffix?: string;
  className?: string;
};

const DURATION = 1700;

/** A number that counts up from zero the first time it scrolls into view. */
export function CountUp({
  value,
  compact,
  suffix = "",
  className,
}: CountUpProps) {
  const { language, locale } = useContent();
  const reduced = useReducedMotion();
  const ref = useRef<HTMLSpanElement>(null);
  const progress = useRef(0);
  const started = useRef(false);

  const paint = () => {
    if (!ref.current) return;
    const shown = value * (reduced ? 1 : progress.current);
    const text = compact
      ? new Intl.NumberFormat(locale, {
          notation: "compact",
          maximumFractionDigits: language === "en" ? 2 : 0,
        }).format(shown)
      : new Intl.NumberFormat(locale).format(Math.round(shown));
    ref.current.textContent = text + suffix;
  };

  useEffect(paint);

  useInView(ref, (visible) => {
    if (!visible || started.current || reduced) return;
    started.current = true;
    const t0 = performance.now();
    const tick = (now: number) => {
      const k = Math.min(1, (now - t0) / DURATION);
      progress.current = 1 - Math.pow(1 - k, 3);
      paint();
      if (k < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });

  return <span ref={ref} className={className} />;
}
