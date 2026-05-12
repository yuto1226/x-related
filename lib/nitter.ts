import { XMLParser } from "fast-xml-parser";
import type { Post } from "./types";
import { isOnTokyoDate } from "./date";

const DEFAULT_INSTANCES = [
  "https://nitter.net",
  "https://nitter.privacydev.net",
  "https://nitter.poast.org",
  "https://nitter.tiekoetter.com",
];

function instances(): string[] {
  const env = process.env.NITTER_INSTANCES;
  if (!env) return DEFAULT_INSTANCES;
  return env
    .split(",")
    .map((s) => s.trim().replace(/\/$/, ""))
    .filter(Boolean);
}

function searchQueries(): string[] {
  const env = process.env.SEARCH_QUERIES;
  if (env) {
    return env.split(",").map((s) => s.trim()).filter(Boolean);
  }
  return ["Salesforce", "セールスフォース"];
}

type RssItem = {
  title?: string;
  link?: string;
  guid?: string | { "#text"?: string };
  pubDate?: string;
  "dc:creator"?: string;
  description?: string;
};

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
  textNodeName: "#text",
});

function stripHtml(s: string): string {
  return s
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]*>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, " ")
    .trim();
}

function toXLink(nitterLink: string): string {
  try {
    const u = new URL(nitterLink);
    return `https://x.com${u.pathname.replace("#m", "")}`;
  } catch {
    return nitterLink;
  }
}

function parseAuthor(title: string, creator?: string): { author: string; handle: string } {
  const handle = (creator ?? "").replace(/^@/, "");
  const author = title.split(":")[0]?.trim() || handle || "(unknown)";
  return { author, handle };
}

async function fetchOnce(
  instance: string,
  query: string,
  signal: AbortSignal,
): Promise<RssItem[]> {
  const url = `${instance}/search/rss?f=tweets&q=${encodeURIComponent(query)}`;
  const res = await fetch(url, {
    signal,
    headers: { "user-agent": "Mozilla/5.0 (compatible; SalesforceDaily/0.1)" },
  });
  if (!res.ok) throw new Error(`${instance} returned ${res.status}`);
  const text = await res.text();
  const xml = parser.parse(text);
  const items = xml?.rss?.channel?.item;
  if (!items) return [];
  return Array.isArray(items) ? items : [items];
}

function itemToPost(item: RssItem): Post | null {
  const link = item.link ?? "";
  const guid =
    typeof item.guid === "string" ? item.guid : item.guid?.["#text"] ?? link;
  const pub = item.pubDate ? new Date(item.pubDate).toISOString() : "";
  if (!link || !pub) return null;
  const { author, handle } = parseAuthor(item.title ?? "", item["dc:creator"]);
  const text = stripHtml(item.description ?? item.title ?? "");
  return {
    id: guid || link,
    author,
    handle,
    text,
    url: toXLink(link),
    publishedAt: pub,
  };
}

export type FetchResult = {
  posts: Post[];
  instance: string | null;
  errors: string[];
};

export async function fetchYesterdayPosts(
  yesterdayYmd: string,
  todayYmd: string,
  opts: { timeoutMs?: number; maxPosts?: number } = {},
): Promise<FetchResult> {
  const timeoutMs = opts.timeoutMs ?? 8000;
  const maxPosts = opts.maxPosts ?? 60;
  const errors: string[] = [];

  for (const instance of instances()) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const queries = searchQueries();
      const all: RssItem[] = [];
      for (const q of queries) {
        try {
          const items = await fetchOnce(instance, q, controller.signal);
          all.push(...items);
        } catch (e) {
          errors.push(`${instance} q=${q}: ${(e as Error).message}`);
        }
      }
      if (all.length === 0) continue;

      const seen = new Set<string>();
      const posts: Post[] = [];
      for (const item of all) {
        const p = itemToPost(item);
        if (!p) continue;
        if (seen.has(p.id)) continue;
        seen.add(p.id);
        if (!isOnTokyoDate(p.publishedAt, yesterdayYmd)) continue;
        posts.push(p);
      }

      // Fallback: if yesterday yielded very few, mix in recent posts up to today
      if (posts.length < 5) {
        for (const item of all) {
          const p = itemToPost(item);
          if (!p) continue;
          if (seen.has(p.id + "+")) continue;
          if (posts.find((x) => x.id === p.id)) continue;
          if (
            !isOnTokyoDate(p.publishedAt, yesterdayYmd) &&
            !isOnTokyoDate(p.publishedAt, todayYmd)
          )
            continue;
          posts.push(p);
          seen.add(p.id + "+");
          if (posts.length >= maxPosts) break;
        }
      }

      posts.sort((a, b) => (a.publishedAt < b.publishedAt ? 1 : -1));
      return { posts: posts.slice(0, maxPosts), instance, errors };
    } catch (e) {
      errors.push(`${instance}: ${(e as Error).message}`);
    } finally {
      clearTimeout(timer);
    }
  }

  return { posts: [], instance: null, errors };
}
