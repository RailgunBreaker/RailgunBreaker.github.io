let context: AudioContext | null = null;

/** One shared AudioContext, created on the first user gesture that needs sound. */
export function audioContext() {
  context ??= new AudioContext();
  if (context.state === "suspended") void context.resume();
  return context;
}
