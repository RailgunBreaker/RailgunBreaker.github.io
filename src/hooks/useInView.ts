import { useEffect, useRef, type RefObject } from "react";

/**
 * Calls `onChange` whenever the element enters or leaves the viewport.
 * The latest callback is always used, so it may close over fresh state.
 */
export function useInView<T extends Element>(
  ref: RefObject<T | null>,
  onChange: (visible: boolean) => void,
  threshold = 0.25,
) {
  const callback = useRef(onChange);

  useEffect(() => {
    callback.current = onChange;
  });

  useEffect(() => {
    const element = ref.current;
    if (!element) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) callback.current(entry.isIntersecting);
      },
      { threshold },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref, threshold]);
}
