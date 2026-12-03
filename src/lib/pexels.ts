import snapshot from "@/assets/data/pexels.json";

/* Snapshot written by `pnpm sync:pexels` (scripts/rolling-images/src/pexels.ts). */

export const PEXELS_PROFILE_URL = "https://www.pexels.com/@railgunbreaker/";

export const PHOTO_FILTERS = [
  "all",
  "aviation",
  "festivals",
  "cities",
  "architecture",
  "nature",
] as const;
export type PhotoFilter = (typeof PHOTO_FILTERS)[number];
export type PhotoCategory = Exclude<PhotoFilter, "all">;

type SnapshotPhoto = (typeof snapshot.photos)[number];
export type Photo = SnapshotPhoto & { category: PhotoCategory };

const KEYWORDS: Record<PhotoCategory, RegExp> = {
  aviation:
    /\b(airplanes?|aircraft|airliners?|airlines?|jets?|planes?|helicopters?|aviation|airports?|space shuttle|boeing|airbus|osprey|tiltrotor|tanker)\b/,
  festivals: /\b(festivals?|matsuri|parades?|procession|mikoshi)\b/,
  cities:
    /\b(skyline|cityscape|streets?|urban|downtown|skyscrapers?|station|city)\b/,
  nature:
    /\b(fuji|mountains?|waterfalls?|forest|trees?|leaves|maple|autumn|blossoms?|cherry|flowers?|hydrangeas?|roses?|birds?|deer|squirrels?|heron|sunset|sunrise|sea|ocean|lake|river|landscape|snow|snowfall|whales?|valley|meadow|plum|ginkgo|garden|coast|beach|wildlife)\b/,
  architecture:
    /\b(library|architecture|buildings?|interior|dome|capitol|court|museum|mansion|staircase|pagoda|shrine|temple|torii|palace|hall|atrium|tower|church)\b/,
};

function categorize(photo: SnapshotPhoto): PhotoCategory {
  const title = photo.title.toLowerCase();
  const all = `${title} ${photo.tags.join(" ").toLowerCase()}`;
  if (KEYWORDS.aviation.test(all)) return "aviation";
  if (KEYWORDS.festivals.test(all)) return "festivals";
  if (KEYWORDS.cities.test(title)) return "cities";
  if (KEYWORDS.nature.test(all)) return "nature";
  if (KEYWORDS.architecture.test(all)) return "architecture";
  return "cities";
}

export const pexelsProfile = snapshot.profile;
export const pexelsUpdatedAt = snapshot.updatedAt;

/** Latest featured photos, newest first. */
export const photos: Photo[] = snapshot.photos.map((photo) => ({
  ...photo,
  category: categorize(photo),
}));

/* Curated picks, in display order (Pexels photo IDs). */
const HIGHLIGHT_IDS = [
  37438020, 38607811, 35707221, 41335741, 39241862, 36063404, 37438026,
  41319351, 34938651, 36108759, 39241826, 38221594,
];
const byId = new Map(photos.map((photo) => [photo.id, photo]));

export const highlights = HIGHLIGHT_IDS.map((id) => byId.get(id)).filter(
  (photo): photo is Photo => photo !== undefined,
);

export const photoUrl = (photo: Photo, width: number) =>
  `https://images.pexels.com/photos/${photo.id}/pexels-photo-${photo.id}.jpeg?auto=compress&cs=tinysrgb&w=${width}`;

export const photoPage = (photo: Photo) =>
  `https://www.pexels.com/photo/${photo.slug}-${photo.id}/`;

export const photoAlt = (photo: Photo) => photo.alt || photo.title;
