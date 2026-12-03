import { create } from "zustand";

type ToastState = {
  message: string;
  visible: boolean;
  show: (message: string) => void;
};

let timer: ReturnType<typeof setTimeout> | undefined;

export const useToast = create<ToastState>()((set) => ({
  message: "",
  visible: false,
  show: (message) => {
    clearTimeout(timer);
    set({ message, visible: true });
    timer = setTimeout(() => set({ visible: false }), 1600);
  },
}));

/** Copies text and confirms it with a toast. */
export function copyText(text: string, copiedLabel: string) {
  const { show } = useToast.getState();
  navigator.clipboard?.writeText(text).then(
    () => show(`${copiedLabel} · ${text}`),
    () => show(text),
  );
}
