import data from "@/assets/data/sscim-tsmc.json";

export const SSCIM_TSMC_URL =
  "https://sscim.railgunbreaker.icu/sscim-app.html#sel=company%3Atsmc&fac=tsmc_fab18";
export const SSCIM_SOURCE_URL = "https://github.com/RailgunBreaker/sscim";

/** SSCIM's chain groups, upstream to downstream. */
export const CHAIN_GROUPS = [
  "equipment",
  "wafers",
  "materials",
  "chips",
  "packaging",
  "assembly",
  "build",
] as const;
export type ChainGroup = (typeof CHAIN_GROUPS)[number];

/*
 * Node colour = position in the semiconductor chain.
 * Checked with the dataviz palette validator (dark mode, surface #06182e): every colour sits in the
 * lightness band, clears 3:1 contrast, and neighbouring groups in this chain order pass the CVD and
 * normal-vision floors. Seven hues cannot all be told apart at once, so the legend can isolate a group
 * and the caption names the group of any hovered firm.
 */
export const GROUP_FILL: Record<ChainGroup, string> = {
  equipment: "#e24d8b",
  wafers: "#338ced",
  materials: "#d28e05",
  chips: "#00a888",
  packaging: "#e76624",
  assembly: "#9887ef",
  build: "#0aac23",
};

export type Evidence = "buyer" | "supplier" | "filed";

export type NetNode = {
  name: string;
  country: string;
  group: ChainGroup;
  /** Signed level: negative = supplier side, positive = customer side, 0 = TSMC. */
  hop: number;
  /** Bit per level: set when the firm has further documented links past that level. */
  frontier: number;
  /** Index of the link that first reached this firm, or -1 for TSMC. */
  via: number;
  id: string;
};

export type NetLink = {
  supplier: number;
  customer: number;
  evidence: Evidence;
  years: string;
  product: string;
};

type RawData = {
  generated: string;
  nodes: [string, string, ChainGroup, number, number, number, string][];
  links: [number, number, Evidence, string, string][];
};

const raw = data as RawData;

export const network = {
  generated: raw.generated,
  nodes: raw.nodes.map(
    ([name, country, group, hop, frontier, via, id]): NetNode => ({
      name,
      country,
      group,
      hop,
      frontier,
      via,
      id,
    }),
  ),
  links: raw.links.map(
    ([supplier, customer, evidence, years, product]): NetLink => ({
      supplier,
      customer,
      evidence,
      years,
      product,
    }),
  ),
};

export const LEVELS = [1, 2, 3] as const;

export const withinLevel = (node: NetNode, level: number) =>
  Math.abs(node.hop) <= level;

/** Firms (TSMC excluded) and links drawn at each level. */
export const levelStats = LEVELS.map((level) => ({
  firms: network.nodes.filter((n) => n.hop !== 0 && withinLevel(n, level))
    .length,
  links: network.links.filter(
    (l) =>
      withinLevel(network.nodes[l.supplier], level) &&
      withinLevel(network.nodes[l.customer], level),
  ).length,
}));

export const rootLinkCount = new Set(
  network.links.flatMap((l) =>
    l.supplier === 0 ? [l.customer] : l.customer === 0 ? [l.supplier] : [],
  ),
).size;
