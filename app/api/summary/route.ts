import { NextResponse } from "next/server";
import { fetchYesterdayPosts } from "@/lib/nitter";
import { summarizePosts } from "@/lib/claude";
import { readSummary, writeSummary } from "@/lib/cache";
import { mockPosts } from "@/lib/mock";
import { tokyoDateString, tokyoYesterdayString } from "@/lib/date";
import type { Summary } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const force = url.searchParams.get("force") === "1";
  const useMock =
    url.searchParams.get("mock") === "1" || process.env.USE_MOCK === "1";

  const now = new Date();
  const yesterday = tokyoYesterdayString(now);
  const today = tokyoDateString(now);

  if (!force) {
    const cached = await readSummary(yesterday);
    if (cached) return NextResponse.json(cached);
  }

  const fetched = useMock
    ? {
        posts: mockPosts(yesterday),
        instance: "mock" as const,
        errors: [] as string[],
      }
    : await fetchYesterdayPosts(yesterday, today);

  const source: Summary["source"] = useMock ? "mock" : "nitter";
  if (!useMock && fetched.posts.length === 0) {
    return NextResponse.json(
      {
        error: "X 投稿を取得できませんでした",
        detail: fetched.errors,
        hint: "?mock=1 を付けるとモックデータで動作確認できます",
      },
      { status: 502 },
    );
  }

  const raw = await summarizePosts(fetched.posts, yesterday);
  const summary: Summary = {
    date: yesterday,
    generatedAt: new Date().toISOString(),
    postCount: fetched.posts.length,
    source,
    sourceInstance: fetched.instance ?? undefined,
    headline: raw.headline,
    overview: raw.overview,
    topics: raw.topics,
    highlights: raw.highlights,
    posts: fetched.posts,
  };

  await writeSummary(summary).catch(() => undefined);
  return NextResponse.json(summary);
}
