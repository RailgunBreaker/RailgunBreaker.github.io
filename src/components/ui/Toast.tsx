import { useToast } from "@/hooks/stores/useToast";

export function Toast() {
  const message = useToast((state) => state.message);
  const visible = useToast((state) => state.visible);

  return (
    <div
      role="status"
      aria-live="polite"
      className={`ease-snap pointer-events-none fixed bottom-6 left-1/2 z-80 -translate-x-1/2 rounded-full bg-[#e6f2ff] px-[18px] py-2.5 text-[0.9rem] font-semibold text-[#03121f] transition-[translate,opacity] duration-300 ${
        visible ? "translate-y-0 opacity-100" : "translate-y-[30px] opacity-0"
      }`}
    >
      {message}
    </div>
  );
}
