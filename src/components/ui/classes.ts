/* Shared Tailwind class lists for the repeated page patterns. */

/** Page column. */
export const wrap = "mx-auto w-[min(1180px,100%_-_40px)]";

export const section = "py-[clamp(64px,9vw,120px)]";

/**
 * Fades and lifts in when scrolled into view. Pair with the `data-reveal` attribute;
 * `usePageEffects` sets `data-in` once the element is visible.
 */
export const reveal =
  "translate-y-[22px] opacity-0 [transition:opacity_0.8s_var(--ease-snap),translate_0.8s_var(--ease-snap),border-color_0.3s] data-in:translate-y-0 data-in:opacity-100 motion-reduce:translate-y-0 motion-reduce:opacity-100";

/**
 * Bordered card with a pointer-following spotlight. Pair with the `data-spot` attribute;
 * `usePageEffects` feeds the pointer position into `--mx` / `--my`.
 * `cardShell` leaves the corner radius to the caller; `card` uses the default one.
 */
export const cardShell =
  "relative isolate overflow-hidden border border-line before:pointer-events-none before:absolute before:inset-0 before:-z-10 before:bg-[radial-gradient(440px_circle_at_var(--mx,50%)_var(--my,50%),rgb(96_165_250/0.15),transparent_60%)] before:opacity-0 before:transition-opacity before:duration-350 hover:border-[rgb(148_197_255/0.26)] hover:before:opacity-100";

export const card = `${cardShell} rounded-3xl`;

export const cardFill =
  "bg-linear-150 from-[rgb(9_32_60/0.78)] to-[rgb(5_19_38/0.84)]";

const btnBase =
  "inline-flex items-center justify-center gap-2 rounded-full font-semibold whitespace-nowrap transition-[translate,background-color,border-color,color] duration-200 ease-snap hover:-translate-y-0.5";

export const btn = {
  primary: `${btnBase} h-[46px] bg-glow px-5 text-[0.95rem] text-[#03121f] shadow-[0_10px_30px_rgb(125_211_252/0.22)] hover:bg-white`,
  ghost: `${btnBase} h-[46px] border border-line-strong bg-[rgb(7_26_49/0.5)] px-5 text-[0.95rem] hover:border-[rgb(125_211_252/0.6)] hover:bg-[rgb(96_165_250/0.12)]`,
  primarySm: `${btnBase} h-[38px] bg-glow px-[15px] text-[0.88rem] text-[#03121f] shadow-[0_10px_30px_rgb(125_211_252/0.22)] hover:bg-white`,
  ghostSm: `${btnBase} h-[38px] border border-line-strong bg-[rgb(7_26_49/0.5)] px-[15px] text-[0.88rem] hover:border-[rgb(125_211_252/0.6)] hover:bg-[rgb(96_165_250/0.12)]`,
};

export const roundBtn =
  "grid size-9 flex-none place-items-center rounded-full border border-line-strong bg-[rgb(7_26_49/0.6)] transition-colors hover:border-[rgb(125_211_252/0.6)] hover:bg-[rgb(96_165_250/0.16)]";

export const chip =
  "inline-flex min-h-[30px] items-center gap-1.5 rounded-full border border-[rgb(148_197_255/0.2)] bg-[rgb(96_165_250/0.08)] px-3 py-1 text-[0.85rem] leading-[1.3] text-[#c9d9ec]";

export const eyebrowSm =
  "font-mono text-[0.7rem] font-bold tracking-[0.16em] text-glow uppercase";

export const tileTitle =
  "text-xl leading-tight font-bold tracking-[-0.01em] text-white";

export const eyebrow =
  "flex items-center gap-3 font-mono text-[0.76rem] font-bold tracking-[0.18em] text-glow uppercase before:h-px before:w-7 before:bg-current";

export const sectionTitle =
  "mt-3 text-[clamp(2.1rem,4.6vw,3.5rem)] leading-[1.02] font-bold tracking-[-0.035em] text-white";
