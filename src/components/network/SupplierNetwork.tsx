import { useEffect, useRef, useState } from "react";
import { useInView } from "@/hooks/useInView";
import { useReducedMotion } from "@/hooks/useMediaQuery";
import { useContent, type Translate } from "@/hooks/useContent";
import {
  CHAIN_GROUPS,
  GROUP_FILL,
  LEVELS,
  levelStats,
  network,
  rootLinkCount,
  type ChainGroup,
  type NetNode,
} from "@/lib/sscim";
import {
  createNetworkEngine,
  type NetworkCallbacks,
  type NetworkEngine,
} from "./networkEngine";

const pill =
  "rounded-full border border-line px-2.5 py-1 font-mono text-[0.72rem] transition-colors";

function levelText(t: Translate, node: NetNode) {
  if (node.hop === 0) return t("net.root");
  return t(node.hop < 0 ? "net.lvSup" : "net.lvCus", {
    n: Math.abs(node.hop),
  });
}

function Caption({
  focus,
  group,
  level,
}: {
  focus: number | null;
  group: ChainGroup | null;
  level: number;
}) {
  const { t } = useContent();

  if (focus !== null) {
    const node = network.nodes[focus];
    const via = network.links[node.via];
    let detail = t("net.rootLinks", { n: rootLinkCount });

    if (via) {
      const product =
        via.product === "TSMC supplier award" ? t("net.award") : via.product;
      const years = via.years.split(",");
      const span =
        years.length > 1 ? `${years[0]}–${years[years.length - 1]}` : years[0];
      detail = [
        `${network.nodes[via.supplier].name} → ${network.nodes[via.customer].name}`,
        product,
        t(`net.ev.${via.evidence}`),
        span,
      ]
        .filter(Boolean)
        .join(" · ");
    }

    return (
      <>
        <b className="font-bold text-white">{node.name}</b>
        {` · ${node.country} · ${t(`net.g.${node.group}`)} · ${levelText(t, node)}`}
        <br />
        {detail}
      </>
    );
  }

  if (group !== null) {
    const count = network.nodes.filter(
      (n) => n.group === group && n.hop !== 0 && Math.abs(n.hop) <= level,
    ).length;
    return t("net.groupCount", { group: t(`net.g.${group}`), n: count });
  }

  return t("net.idle", {
    firms: levelStats[level - 1].firms,
    links: levelStats[level - 1].links,
    date: network.generated,
  });
}

export function SupplierNetwork() {
  const { t } = useContent();
  const reduced = useReducedMotion();
  const [level, setLevel] = useState(() =>
    window.matchMedia("(max-width: 640px)").matches ? 1 : 2,
  );
  const [group, setGroup] = useState<ChainGroup | null>(null);
  const [focus, setFocus] = useState<number | null>(null);
  const [pins, setPins] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const statusRef = useRef<HTMLSpanElement>(null);
  const engine = useRef<NetworkEngine | null>(null);

  const callbacks: NetworkCallbacks = {
    onFocus: setFocus,
    onPins: setPins,
    statusText: (settling, progress) =>
      settling
        ? t("net.settling", { p: Math.round(progress * 100) })
        : t("net.hint"),
    ariaLabel: (node) =>
      `${node.name}, ${levelText(t, node)}, ${node.country}, ${t(`net.g.${node.group}`)}`,
  };

  useEffect(() => {
    const instance = createNetworkEngine(
      svgRef.current!,
      statusRef.current!,
      callbacks,
    );
    engine.current = instance;
    return () => {
      instance.destroy();
      engine.current = null;
    };
    // The engine is created once; later callbacks are handed over by the effect below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    engine.current?.setCallbacks(callbacks);
    engine.current?.relabel();
  });

  useEffect(() => {
    engine.current?.setReduced(reduced);
  }, [reduced]);

  useEffect(() => {
    engine.current?.build(level);
  }, [level]);

  useEffect(() => {
    engine.current?.setGroup(group);
  }, [group]);

  useInView(rootRef, (visible) => engine.current?.setVisible(visible), 0.2);

  const chooseLevel = (next: number) => {
    if (next === level) return;
    setFocus(null);
    setLevel(next);
  };

  return (
    <div
      ref={rootRef}
      className="border-line rounded-[18px] border bg-[rgb(2_10_22/0.6)] px-3 pt-3 pb-2"
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-1 pt-1 pb-2.5">
        <span className="text-gold mr-auto font-mono text-[0.72rem] font-bold tracking-[0.14em] uppercase">
          {t("net.title")}
        </span>
        <div
          role="group"
          aria-label={t("net.levels")}
          className="flex flex-wrap gap-1.5"
        >
          {LEVELS.map((lv) => (
            <button
              key={lv}
              type="button"
              aria-pressed={lv === level}
              onClick={() => chooseLevel(lv)}
              className={`${pill} ${
                lv === level
                  ? "border-[rgb(51_140_237/0.7)] bg-[rgb(51_140_237/0.16)] text-white"
                  : "text-mist hover:text-white"
              }`}
            >
              {t(lv === 1 ? "net.lv1" : "net.lvPlus", { n: lv })}
              <small className="text-dim ml-1.5 text-[length:inherit]">
                {levelStats[lv - 1].firms}
              </small>
            </button>
          ))}
        </div>
        {pins > 0 && (
          <button
            type="button"
            onClick={() => engine.current?.release()}
            className={`${pill} text-gold border-[rgb(252_211_77/0.4)] bg-[rgb(252_211_77/0.08)] hover:bg-[rgb(252_211_77/0.16)]`}
          >
            {t("net.release", { n: pins })}
          </button>
        )}
      </div>

      <div className="relative rounded-[14px] bg-[radial-gradient(ellipse_at_center,rgb(14_52_92/0.35),transparent_70%)]">
        <svg
          ref={svgRef}
          role="group"
          aria-label={t("net.aria")}
          className="block h-[clamp(360px,44vw,560px)] w-full touch-pan-y select-none"
        />
        <span className="text-dim pointer-events-none absolute top-2 left-2.5 font-mono text-[0.66rem] tracking-[0.14em] uppercase">
          {t("net.axisSup")}
        </span>
        <span className="text-dim pointer-events-none absolute top-2 right-2.5 font-mono text-[0.66rem] tracking-[0.14em] uppercase">
          {t("net.axisCus")}
        </span>
        <span
          ref={statusRef}
          className="text-dim pointer-events-none absolute right-2.5 bottom-2 font-mono text-[0.68rem]"
        />
      </div>

      <p
        aria-live="polite"
        className="text-mist min-h-[2.6em] px-1 pt-2.5 pb-0.5 font-mono text-[0.76rem] leading-normal"
      >
        <Caption focus={focus} group={group} level={level} />
      </p>

      <div className="border-line text-mist mt-2 border-t px-1 pt-2.5 pb-0.5 font-mono text-[0.7rem]">
        <div
          role="group"
          aria-label={t("net.chain")}
          className="flex flex-wrap items-center gap-x-1 gap-y-1.5"
        >
          <span className="text-dim mr-2">{t("net.chain")}</span>
          {CHAIN_GROUPS.map((g) => (
            <button
              key={g}
              type="button"
              aria-pressed={group === g}
              onClick={() => setGroup(group === g ? null : g)}
              className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 transition-colors ${
                group === g
                  ? "border-line-strong bg-white/8 text-white"
                  : "border-transparent hover:text-white"
              }`}
            >
              <i
                className="inline-block size-[9px] rounded-full"
                style={{ background: GROUP_FILL[g] }}
              />
              {t(`net.g.${g}`)}
            </button>
          ))}
        </div>
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1.5 px-2">
          <span className="inline-flex items-center gap-1.5">
            <i
              className="inline-block size-[9px] rounded-[2px] outline-1 outline-[#e6fffa]"
              style={{ background: GROUP_FILL.chips }}
            />
            TSMC
          </span>
          <span className="inline-flex items-center gap-1.5">
            <i className="inline-block size-[11px] rounded-full border border-dashed border-[#a8cff7]" />
            {t("net.frontier")}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <i className="inline-block size-[7px] rounded-full bg-white" />
            {t("net.pinned")}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <i className="inline-block w-[18px] border-t-[1.4px] border-[#9fb9d8]" />
            {t("net.line")}
          </span>
        </div>
      </div>
    </div>
  );
}
