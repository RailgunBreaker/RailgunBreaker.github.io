/*
 * Snapshot of the Pexels profile for the Photos section: profile stats plus the latest featured photos.
 * It reads the same JSON the profile page loads (Next.js page data + the "Load more" API responses).
 *
 * Usage: node dist/pexels.js <output.json> [load-more clicks, default 8]
 */
import * as fs from "node:fs";
import { chromium, type Response } from "playwright";

const PROFILE_URL = "https://www.pexels.com/@railgunbreaker/";

interface ApiTag {
  name?: string;
  attributes?: { name?: string };
}

interface ApiMedia {
  id: string;
  type: string;
  attributes: {
    slug: string;
    title: string;
    alt: string | null;
    width: number;
    height: number;
    colors?: string[];
    publish_at: string;
    tags?: (string | ApiTag)[];
    image?: unknown;
  };
}

interface PageData {
  props: {
    pageProps: {
      user: {
        attributes: {
          image_views_all_time: number;
          image_views_last_30_days: number;
          leaderboard_all_time_position: number;
          leaderboard_last_30_days_position: number;
          followers_count: number;
          media_count: number;
          homepage_featured_count: number;
          first_uploaded_on: string;
        };
      };
      initialData: {
        data: ApiMedia[];
        pagination: { total_results: number };
      };
    };
  };
}

async function main() {
  const output = process.argv[2];
  const clicks = Number(process.argv[3] ?? 8);
  if (!output) {
    throw new Error("Usage: node dist/pexels.js <output.json> [clicks]");
  }

  const browser = await chromium.launch({
    headless: true,
    args: ["--disable-blink-features=AutomationControlled"],
  });
  const context = await browser.newContext({
    userAgent:
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/136.0.0.0 Safari/537.36",
    locale: "en-US",
    viewport: { width: 1440, height: 900 },
  });
  const page = await context.newPage();
  const batches: ApiMedia[][] = [];

  page.on("response", async (response: Response) => {
    if (!response.url().includes("/api/v3/") || response.status() !== 200) {
      return;
    }
    try {
      const json = (await response.json()) as { data?: ApiMedia[] };
      if (Array.isArray(json.data) && json.data[0]?.attributes?.image) {
        batches.push(json.data);
      }
    } catch {
      // not JSON
    }
  });

  await page.goto(`${PROFILE_URL}featured-uploads/`, {
    waitUntil: "domcontentloaded",
    timeout: 60000,
  });
  await page.waitForTimeout(4000);
  const nextData = await page.evaluate(
    () =>
      JSON.parse(
        document.getElementById("__NEXT_DATA__")?.textContent ?? "{}",
      ) as PageData,
  );
  const user = nextData.props.pageProps.user.attributes;
  const first = nextData.props.pageProps.initialData;

  for (let i = 0; i < clicks; i++) {
    const button = page.getByRole("button", { name: /load more/i }).first();
    if (!(await button.isVisible().catch(() => false))) {
      await page.mouse.wheel(0, 4000);
      await page.waitForTimeout(1500);
    }
    if (!(await button.isVisible().catch(() => false))) break;
    await button.click();
    await page.waitForTimeout(1800);
  }
  await browser.close();

  const seen = new Set<string>();
  const photos = [];
  for (const media of [first.data, ...batches].flat()) {
    if (media.type !== "photo" || seen.has(media.id)) continue;
    seen.add(media.id);
    const a = media.attributes;
    photos.push({
      id: Number(media.id),
      slug: a.slug,
      title: a.title,
      alt: a.alt,
      width: a.width,
      height: a.height,
      color: a.colors?.[2] ?? null,
      publishedAt: a.publish_at,
      tags: (a.tags ?? [])
        .slice(0, 6)
        .map((tag) =>
          typeof tag === "string" ? tag : (tag.name ?? tag.attributes?.name),
        )
        .filter((tag): tag is string => Boolean(tag)),
    });
  }
  if (photos.length === 0) throw new Error("No photos found");

  const snapshot = {
    updatedAt: new Date().toISOString(),
    profile: {
      url: PROFILE_URL,
      viewsAllTime: user.image_views_all_time,
      viewsLast30Days: user.image_views_last_30_days,
      allTimeRank: user.leaderboard_all_time_position,
      rank30Days: user.leaderboard_last_30_days_position,
      followers: user.followers_count,
      uploads: user.media_count,
      featuredUploads: first.pagination.total_results,
      homepageFeatured: user.homepage_featured_count,
      firstUpload: user.first_uploaded_on,
    },
    photos,
  };
  fs.writeFileSync(output, `${JSON.stringify(snapshot)}\n`);
  console.log(
    `Saved ${photos.length} photos, ${snapshot.profile.viewsAllTime} views to ${output}`,
  );
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
