import { useEffect } from "react";

/**
 * Page-wide behaviour shared by many elements:
 * - `[data-reveal]` elements get `data-in` the first time they scroll into view;
 * - `[data-spot]` cards receive the pointer position as `--mx` / `--my` for their spotlight.
 */
export function usePageEffects() {
  useEffect(() => {
    const reveal = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.setAttribute("data-in", "");
          reveal.unobserve(entry.target);
        }
      },
      { threshold: 0.12 },
    );
    const watch = () =>
      document
        .querySelectorAll("[data-reveal]:not([data-in])")
        .forEach((el) => reveal.observe(el));
    watch();
    const added = new MutationObserver(watch);
    added.observe(document.body, { childList: true, subtree: true });

    const spotlight = (event: PointerEvent) => {
      const target = event.target as Element | null;
      const spot = target?.closest?.<HTMLElement>("[data-spot]");
      if (!spot) return;
      const rect = spot.getBoundingClientRect();
      spot.style.setProperty("--mx", `${event.clientX - rect.left}px`);
      spot.style.setProperty("--my", `${event.clientY - rect.top}px`);
    };
    document.addEventListener("pointermove", spotlight);

    return () => {
      reveal.disconnect();
      added.disconnect();
      document.removeEventListener("pointermove", spotlight);
    };
  }, []);
}
