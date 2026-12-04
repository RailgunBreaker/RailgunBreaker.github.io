/*
 * Rebuilds src/assets/data/sscim-tsmc.json, the TSMC network on the Work section, from SSCIM's
 * public supplier-tier dataset (RailgunBreaker/sscim, supplier-tiers/data/).
 *
 * The walk follows SSCIM's own rules (app/src/engine/supplierTiers.js: traverseSuppliers,
 * bestEvidence, chainGroup): levels 1–3 upstream and downstream of TSMC, a firm keeps the
 * shortest level it is reached at, links between two drawn firms are drawn even when the walk
 * did not use them, and a firm at the depth limit is "frontier" only when it has an undrawn
 * neighbour past that limit.
 *
 * Usage: pnpm sync:sscim            (reads the main branch on GitHub)
 *        pnpm sync:sscim <data dir> (reads a local checkout's supplier-tiers/data)
 */
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const OUTPUT = "src/assets/data/sscim-tsmc.json";
const REMOTE =
  "https://raw.githubusercontent.com/RailgunBreaker/sscim/main/supplier-tiers/data";
const ROOT = "taiwan-semiconductor-manufacturing-company-limited";
const MAX_LEVEL = 3;

type Edge = {
  supplier: string;
  customer: string;
  products: string[];
  sources: string[];
  years: number[];
};
type Company = { name: string; country: string; layer: string };
type Source = { id: string; evidence: string };
type Direction = "upstream" | "downstream";
type Reached = { hop: number; via: number };

async function load<T>(file: string): Promise<T> {
  const local = process.argv[2];
  if (local) return JSON.parse(await readFile(path.join(local, file), "utf8"));
  const res = await fetch(`${REMOTE}/${file}`);
  if (!res.ok) throw new Error(`${file}: HTTP ${res.status}`);
  return (await res.json()) as T;
}

const edgesFile = await load<{ meta: { generated: string }; edges: Edge[] }>(
  "edges.json",
);
const { companies } = await load<{ companies: Record<string, Company> }>(
  "companies.json",
);
const sourcesRaw = (
  await load<{ sources: Source[] | Record<string, Source> }>("sources.json")
).sources;
const sources: Record<string, Source> = Array.isArray(sourcesRaw)
  ? Object.fromEntries(sourcesRaw.map((s) => [s.id, s]))
  : sourcesRaw;

const edges = edgesFile.edges;
const suppliersOf = new Map<string, number[]>();
const customersOf = new Map<string, number[]>();
edges.forEach((e, i) => {
  suppliersOf.set(e.customer, [...(suppliersOf.get(e.customer) ?? []), i]);
  customersOf.set(e.supplier, [...(customersOf.get(e.supplier) ?? []), i]);
});
const side = (dir: Direction) =>
  dir === "upstream"
    ? { from: suppliersOf, other: (e: Edge) => e.supplier, step: -1 }
    : { from: customersOf, other: (e: Edge) => e.customer, step: 1 };

/** SSCIM's traverseSuppliers with direction "both" and no group filter. */
function traverse(hops: number) {
  const nodes = new Map<string, Reached>([[ROOT, { hop: 0, via: -1 }]]);
  const links: number[] = [];
  const atLimit = new Map<string, Direction>();
  for (const dir of ["upstream", "downstream"] as const) {
    const { from, other, step } = side(dir);
    const visited = new Set([ROOT]);
    let layer = [ROOT];
    for (let d = 1; d <= hops && layer.length; d += 1) {
      const next: string[] = [];
      for (const id of layer) {
        for (const i of from.get(id) ?? []) {
          const o = other(edges[i]);
          if (!links.includes(i)) links.push(i);
          if (visited.has(o)) continue;
          visited.add(o);
          const seen = nodes.get(o);
          if (!seen || Math.abs(seen.hop) > d)
            nodes.set(o, { hop: d * step, via: i });
          next.push(o);
        }
      }
      layer = next;
      if (d === hops) for (const id of layer) atLimit.set(id, dir);
    }
  }
  const frontier = new Set<string>();
  for (const [id, dir] of atLimit) {
    const { from, other } = side(dir);
    if ((from.get(id) ?? []).some((i) => !nodes.has(other(edges[i]))))
      frontier.add(id);
  }
  edges.forEach((e, i) => {
    if (nodes.has(e.supplier) && nodes.has(e.customer) && !links.includes(i))
      links.push(i);
  });
  return { nodes, links, frontier };
}

/* Strongest evidence first, as in SSCIM's EVIDENCE_CLASSES ranks. */
const EVIDENCE: [string, string][] = [
  ["P1-buyer", "buyer"],
  ["P1-supplier", "supplier"],
  ["P1-self", "filed"],
  ["P2-institutional", "teardown"],
  ["P3-regulatory", "regulatory"],
];
const bestEvidence = (ids: string[]) => {
  const present = new Set(ids.map((id) => sources[id]?.evidence));
  return (EVIDENCE.find(([c]) => present.has(c)) ?? EVIDENCE[4])[1];
};

/* SSCIM's LAYER_GROUP, keyed by the site's short group names (src/lib/sscim.ts). */
const GROUP: Record<string, string> = {
  equipment: "equipment",
  optics_laser: "equipment",
  wafers: "wafers",
  photomask: "wafers",
  materials: "materials",
  metals: "materials",
  foundry_idm: "chips",
  memory: "chips",
  ic_other: "chips",
  osat_test: "packaging",
  substrates_pcb: "packaging",
  passives: "packaging",
  display_camera: "assembly",
  mechanical: "assembly",
  assembly: "assembly",
  brand: "assembly",
  construction: "build",
  services: "build",
  energy: "build",
};

/* Display names: short forms for well-known firms, then legal suffixes trimmed. */
const SHORT: Record<string, string> = {
  [ROOT]: "TSMC",
  "applied-materials-inc": "Applied Materials",
  "asml-holding-n-v": "ASML",
  "kla-corporation": "KLA",
  "lam-research-corporation": "Lam Research",
  "tokyo-electron-limited": "Tokyo Electron",
  "screen-semiconductor-solutions-co-ltd": "SCREEN",
  "sumco-corporation": "SUMCO",
  "shin-etsu-handotai-co-ltd": "Shin-Etsu Handotai",
  "shin-etsu-chemical-co-ltd": "Shin-Etsu Chemical",
  "tokyo-ohka-kogyo-co-ltd": "Tokyo Ohka Kogyo",
  "disco-corporation": "DISCO",
  "advantest-corporation": "Advantest",
  "asm-international-n-v": "ASM International",
  "jx-advanced-metals-corporation": "JX Advanced Metals",
  "ebara-corporation": "EBARA",
  "kokusai-electric-corporation": "Kokusai Electric",
  "advanced-semiconductor-engineering-technology-holding-co-ltd": "ASE",
  "siliconware-precision-industries-co-ltd": "SPIL",
  "nxp-semiconductors-n-v": "NXP",
  "renesas-electronics-corporation": "Renesas",
  "infineon-technologies-ag": "Infineon",
  "intel-corporation": "Intel",
  "apple-inc": "Apple",
  "broadcom-limited": "Broadcom",
  "qualcomm-incorporated": "Qualcomm",
  "analog-devices-incorporated": "Analog Devices",
  "himax-technologies-inc": "Himax",
  "united-integrated-services-co-ltd": "United Integrated Services",
  "csun-g2c-alliance": "CSUN / G2C+",
  "system-tnsc": "Taiyo Nippon Sanso",
  "namics-corporation": "NAMICS",
  "fujimi-incorporated": "FUJIMI",
  "shibaura-mechatronics-corporation": "Shibaura Mechatronics",
  "topco-quartz-products-co-ltd": "Topco Quartz",
  "hon-hai-precision-industry-co-ltd": "Foxconn (Hon Hai)",
};
const RENAME: Record<string, string> = {
  "Hon Hai Precision Industry Company Limited (Foxconn)": "Foxconn",
  "Zeiss Semiconductor Manufacturing Technology (Carl Zeiss SMT GmbH)":
    "Carl Zeiss SMT",
  "Times Microwave Systems, Inc., an Amphenol Company":
    "Times Microwave Systems",
  "Celestica Electronics SDN. BHD": "Celestica Malaysia",
  "National Electric Vehicle Sweden AB (Nevs)": "NEVS",
  "Easys s.r.o.": "Easys",
  "emtrion GmbH": "emtrion",
  "Robert Bosch GmbH": "Bosch",
  Nvidia: "NVIDIA",
};
const SUFFIX =
  /,?\s+(Co\.,?\s*Ltd\.?|Co\.\s*LTD\.?|Co\.LTD|CO\.,?\s*LTD\.?|Company Limited|Inc\.?|Incorporated|Corporation|CORPORATION|Corp\.?|CORP|Ltd\.?|LTD\.?|Limited|N\.V\.|S\.p\.A\.?|S\.A\.|SE|AG|plc|PLC|LP\.?|Co\.|Holdings?|Group|Technology Holding)$/i;
function displayName(id: string) {
  if (SHORT[id]) return SHORT[id];
  let name = companies[id].name.trim();
  for (let i = 0; i < 3; i += 1) name = name.replace(SUFFIX, "").trim();
  if (name === name.toUpperCase() && name.length > 5)
    name = name.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
  return RENAME[name] ?? name;
}

const full = traverse(MAX_LEVEL);
const frontierAt = Array.from({ length: MAX_LEVEL }, (_, i) =>
  i + 1 === MAX_LEVEL ? full.frontier : traverse(i + 1).frontier,
);

const ids = [...full.nodes.keys()].sort((a, b) =>
  a === ROOT
    ? -1
    : b === ROOT
      ? 1
      : Math.abs(full.nodes.get(a)!.hop) - Math.abs(full.nodes.get(b)!.hop) ||
        displayName(a).localeCompare(displayName(b)),
);
const index = new Map(ids.map((id, i) => [id, i]));
const linkIndex = new Map(full.links.map((e, i) => [e, i]));

const links = full.links.map((i) => {
  const e = edges[i];
  return [
    index.get(e.supplier),
    index.get(e.customer),
    bestEvidence(e.sources),
    [...new Set(e.years)].sort().join(","),
    e.sources.some((s) => s.startsWith("tsmc-scm-"))
      ? "TSMC supplier award"
      : (e.products[0] ?? ""),
  ];
});
const nodes = ids.map((id) => {
  const { hop, via } = full.nodes.get(id)!;
  const c = companies[id];
  const mask = frontierAt.reduce(
    (m, set, i) => (set.has(id) ? m | (1 << i) : m),
    0,
  );
  return [
    displayName(id),
    c.country.toUpperCase(),
    GROUP[c.layer] ?? "build",
    hop,
    mask,
    via < 0 ? -1 : linkIndex.get(via),
    id,
  ];
});

const names = nodes.map((n) => n[0]);
const duplicates = names.filter((n, i) => names.indexOf(n) !== i);
if (duplicates.length) throw new Error(`duplicate names: ${duplicates}`);
const unknownLayers = [...new Set(ids.map((id) => companies[id].layer))].filter(
  (l) => !GROUP[l],
);
if (unknownLayers.length)
  console.warn(`layers filed under "build": ${unknownLayers.join(", ")}`);

await writeFile(
  OUTPUT,
  `${JSON.stringify({ generated: edgesFile.meta.generated, nodes, links })}\n`,
);
const evidence = links.reduce<Record<string, number>>(
  (m, l) => ({ ...m, [l[2] as string]: (m[l[2] as string] ?? 0) + 1 }),
  {},
);
console.log(
  `${OUTPUT}: ${nodes.length - 1} firms, ${links.length} links, data of ${edgesFile.meta.generated}`,
  evidence,
);
