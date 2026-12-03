import { usePageEffects } from "@/hooks/usePageEffects";
import { Contact } from "../sections/Contact";
import { Hero } from "../sections/Hero";
import { Journey } from "../sections/Journey";
import { OffHours } from "../sections/OffHours";
import { Photos } from "../sections/Photos";
import { Ticker } from "../sections/Ticker";
import { Work } from "../sections/Work";
import { Toast } from "../ui/Toast";
import { Footer } from "./Footer";
import { Nav } from "./Nav";

function Backdrop() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 bg-[radial-gradient(1100px_620px_at_8%_-8%,oklch(0.53_0.16_235/0.24),transparent_62%),radial-gradient(900px_520px_at_96%_4%,oklch(0.58_0.13_210/0.16),transparent_60%),radial-gradient(800px_600px_at_70%_110%,oklch(0.45_0.09_220/0.14),transparent_60%),linear-gradient(180deg,var(--color-night-2)_0%,var(--color-night-1)_45%,var(--color-night-0)_100%)]"
    >
      <div className="absolute inset-0 bg-[linear-gradient(rgb(148_197_255/0.045)_1px,transparent_1px),linear-gradient(90deg,rgb(148_197_255/0.045)_1px,transparent_1px)] [mask-image:radial-gradient(ellipse_85%_60%_at_50%_0%,#000_25%,transparent_75%)] [background-size:64px_64px]" />
    </div>
  );
}

export function App() {
  usePageEffects();

  return (
    <>
      <Backdrop />
      <Nav />
      <main id="top">
        <Hero />
        <Ticker />
        <Work />
        <Photos />
        <Journey />
        <OffHours />
        <Contact />
      </main>
      <Footer />
      <Toast />
    </>
  );
}
