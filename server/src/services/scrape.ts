import * as cheerio from "cheerio";
import {
  SCRAPE_BUDGET_MS,
  SCRAPE_CONCURRENCY,
  SCRAPE_DELAY_MS,
  SCRAPE_TIMEOUT_MS,
  USER_AGENT,
} from "../config.js";
import { logWarn } from "../logger.js";
import type { EnrichedShop, RawShop } from "../types.js";

const DELAY_MS = SCRAPE_DELAY_MS;
const TIMEOUT_MS = SCRAPE_TIMEOUT_MS;
const CONCURRENCY = SCRAPE_CONCURRENCY;
const BUDGET_MS = SCRAPE_BUDGET_MS;

const EMAIL_RE =
  /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
const IGNORED_EMAILS = /noreply|no-reply|example\.com|sentry\.io|wixpress|cloudflare|schema\.org/i;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function pickBestEmail(emails: string[]): string | undefined {
  const unique = [...new Set(emails.map((e) => e.toLowerCase()))].filter(
    (e) => !IGNORED_EMAILS.test(e)
  );
  const preferred = unique.find(
    (e) =>
      /contact|info|hello|bonjour|studio|tattoo|rdv|book/i.test(e.split("@")[0] ?? "")
  );
  return preferred ?? unique[0];
}

function extractArtistCount(text: string, $: cheerio.CheerioAPI): number | null {
  const artistBlocks = $(
    '[class*="artist"], [class*="tattooer"], [class*="tatoueur"], [class*="team-member"], [class*="artiste"]'
  );
  if (artistBlocks.length >= 2) {
    return artistBlocks.length;
  }

  const patterns = [
    /(\d+)\s*(?:tatoueurs?|tattoo\s*artists?|artistes?\s*tatoueurs?)/i,
    /(?:équipe|team)\s*(?:de|:)?\s*(\d+)/i,
    /(\d+)\s*(?:artists?|artistes?)/i,
  ];

  for (const re of patterns) {
    const m = text.match(re);
    if (m?.[1]) {
      const n = Number(m[1]);
      if (n >= 1 && n <= 40) return n;
    }
  }

  return null;
}

interface ScrapeResult {
  email?: string;
  website?: string;
  instagram?: string;
  facebook?: string;
  imageUrl?: string;
  artistCount: number | null;
}

async function fetchHtml(url: string): Promise<string | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      headers: {
        "User-Agent": USER_AGENT,
        Accept: "text/html,application/xhtml+xml",
      },
      redirect: "follow",
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const ct = res.headers.get("content-type") ?? "";
    if (!ct.includes("text/html") && !ct.includes("application/xhtml")) {
      return null;
    }
    return await res.text();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function scrapeShopPage(url: string): Promise<ScrapeResult> {
  const html = await fetchHtml(url);
  if (!html) {
    return { artistCount: null };
  }

  const $ = cheerio.load(html);
  $("script, style, noscript").remove();

  const emails: string[] = [];
  $('a[href^="mailto:"]').each((_, el) => {
    const href = $(el).attr("href") ?? "";
    const mail = href.replace(/^mailto:/i, "").split("?")[0]?.trim();
    if (mail) emails.push(mail);
  });

  const bodyText = $("body").text().replace(/\s+/g, " ");
  const textEmails = bodyText.match(EMAIL_RE) ?? [];
  emails.push(...textEmails);

  let instagram: string | undefined;
  let facebook: string | undefined;

  $('a[href*="instagram.com"]').each((_, el) => {
    const href = $(el).attr("href");
    if (href && !instagram) instagram = href.split("?")[0];
  });

  $('a[href*="facebook.com"]').each((_, el) => {
    const href = $(el).attr("href");
    if (href && !facebook && !/sharer|share\.php/i.test(href)) {
      facebook = href.split("?")[0];
    }
  });

  const ogImage =
    $('meta[property="og:image"]').attr("content") ??
    $('meta[name="twitter:image"]').attr("content");

  const artistCount = extractArtistCount(bodyText, $);
  const email = pickBestEmail(emails);

  const result: ScrapeResult = { artistCount };
  if (email) result.email = email;
  if (instagram) result.instagram = instagram;
  if (facebook) result.facebook = facebook;
  if (ogImage) result.imageUrl = ogImage;
  return result;
}

/** Si pas d’email sur la home, tente /contact une seule fois. */
async function scrapeWithContactFallback(url: string): Promise<ScrapeResult> {
  const primary = await scrapeShopPage(url);
  if (primary.email) return primary;

  try {
    const base = new URL(url);
    const contactUrl = new URL("/contact", base).toString();
    const page = await scrapeShopPage(contactUrl);
    return {
      email: page.email ?? primary.email,
      instagram: page.instagram ?? primary.instagram,
      facebook: page.facebook ?? primary.facebook,
      imageUrl: primary.imageUrl ?? page.imageUrl,
      artistCount: page.artistCount ?? primary.artistCount,
    };
  } catch {
    return primary;
  }
}

async function mapPool<T, R>(
  items: T[],
  concurrency: number,
  worker: (item: T, index: number) => Promise<R>,
  shouldStop: () => boolean
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let next = 0;

  async function run(): Promise<void> {
    while (next < items.length && !shouldStop()) {
      const i = next++;
      results[i] = await worker(items[i]!, i);
    }
  }

  const runners = Array.from(
    { length: Math.min(concurrency, items.length) },
    () => run()
  );
  await Promise.all(runners);
  return results;
}

export async function enrichShops(shops: RawShop[]): Promise<EnrichedShop[]> {
  const started = Date.now();
  const shouldStop = () => Date.now() - started > BUDGET_MS;

  const enriched = await mapPool(
    shops,
    CONCURRENCY,
    async (shop, index) => {
      const base: EnrichedShop = {
        ...shop,
        artistCount: null,
        scraped: false,
      };

      const urlToScrape = shop.website;
      if (
        !urlToScrape ||
        /instagram\.com|facebook\.com/i.test(urlToScrape) ||
        shouldStop()
      ) {
        return base;
      }

      if (index > 0) await sleep(DELAY_MS);
      try {
        const scraped = await scrapeWithContactFallback(urlToScrape);
        base.scraped = true;
        if (!base.email && scraped.email) base.email = scraped.email;
        if (!base.instagram && scraped.instagram) {
          base.instagram = scraped.instagram;
        }
        if (!base.facebook && scraped.facebook) base.facebook = scraped.facebook;
        if (!base.imageUrl && scraped.imageUrl) base.imageUrl = scraped.imageUrl;
        base.artistCount = scraped.artistCount;
      } catch (err) {
        logWarn("scrape", `Échec scrape « ${shop.name} » (${urlToScrape})`, err);
      }

      return base;
    },
    shouldStop
  );

  // Remplir les slots non traités si le budget a coupé le pool
  return shops.map((shop, i) => {
    return (
      enriched[i] ?? {
        ...shop,
        artistCount: null,
        scraped: false,
      }
    );
  });
}
