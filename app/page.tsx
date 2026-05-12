"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { Summary } from "@/lib/types";
import { formatTokyoDateLong, formatTokyoTime } from "@/lib/date";

type ApiError = { error: string; detail?: string[]; hint?: string };

type FetchState =
  | { status: "loading" }
  | { status: "ready"; data: Summary }
  | { status: "error"; error: ApiError };

async function loadSummary(force = false): Promise<Summary> {
  const res = await fetch(`/api/summary${force ? "?force=1" : ""}`, {
    cache: "no-store",
  });
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as ApiError;
    throw body.error ? body : { error: `HTTP ${res.status}` };
  }
  return (await res.json()) as Summary;
}

export default function Page() {
  const [state, setState] = useState<FetchState>({ status: "loading" });
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async (force = false) => {
    if (force) setRefreshing(true);
    else setState({ status: "loading" });
    try {
      const data = await loadSummary(force);
      setState({ status: "ready", data });
    } catch (e) {
      setState({ status: "error", error: e as ApiError });
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load(false);
  }, [load]);

  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col safe-top safe-bottom px-4">
      <Header
        date={state.status === "ready" ? state.data.date : undefined}
        onRefresh={() => load(true)}
        refreshing={refreshing}
      />
      {state.status === "loading" && <Skeleton />}
      {state.status === "error" && (
        <ErrorView error={state.error} onRetry={() => load(true)} />
      )}
      {state.status === "ready" && <SummaryView summary={state.data} />}
      <footer className="mt-10 pb-2 text-center text-xs text-slate-400">
        Salesforce Daily · Powered by Claude
      </footer>
    </main>
  );
}

function Header({
  date,
  onRefresh,
  refreshing,
}: {
  date?: string;
  onRefresh: () => void;
  refreshing: boolean;
}) {
  const label = date ? formatTokyoDateLong(date) : "昨日の Salesforce 動向";
  return (
    <header className="sticky top-0 z-10 -mx-4 mb-3 flex items-center justify-between border-b border-slate-200/60 bg-[#f5f7fb]/85 px-4 py-3 backdrop-blur dark:border-slate-700/40 dark:bg-[#050a12]/85">
      <div>
        <p className="text-[11px] font-medium uppercase tracking-widest text-brand">
          Salesforce Daily
        </p>
        <h1 className="text-lg font-bold leading-tight">{label}</h1>
      </div>
      <button
        type="button"
        onClick={onRefresh}
        disabled={refreshing}
        className="rounded-full bg-brand px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition active:scale-95 disabled:opacity-60"
      >
        {refreshing ? "更新中…" : "更新"}
      </button>
    </header>
  );
}

function Skeleton() {
  return (
    <div className="space-y-4 pt-2">
      {[0, 1, 2, 3].map((i) => (
        <div
          key={i}
          className="h-24 animate-pulse rounded-2xl bg-slate-200/70 dark:bg-slate-800/60"
        />
      ))}
    </div>
  );
}

function ErrorView({
  error,
  onRetry,
}: {
  error: ApiError;
  onRetry: () => void;
}) {
  return (
    <div className="mt-6 rounded-2xl border border-red-200 bg-red-50 p-5 text-sm dark:border-red-900/40 dark:bg-red-950/30">
      <p className="mb-2 text-base font-semibold text-red-700 dark:text-red-300">
        {error.error}
      </p>
      {error.hint && (
        <p className="text-red-700/80 dark:text-red-300/80">{error.hint}</p>
      )}
      <button
        type="button"
        onClick={onRetry}
        className="mt-4 rounded-full bg-red-600 px-3 py-1.5 text-xs font-semibold text-white"
      >
        再試行
      </button>
    </div>
  );
}

function SummaryView({ summary }: { summary: Summary }) {
  const postsById = useMemo(
    () => Object.fromEntries(summary.posts.map((p) => [p.id, p])),
    [summary.posts],
  );

  return (
    <div className="space-y-5 pb-8">
      <section className="rounded-3xl bg-gradient-to-br from-brand to-brand-dark p-5 text-white shadow-lg shadow-brand/20">
        <p className="text-[11px] uppercase tracking-widest opacity-80">
          ヘッドライン · 投稿 {summary.postCount} 件
        </p>
        <h2 className="mt-1 text-xl font-bold leading-snug">
          {summary.headline || "—"}
        </h2>
        {summary.overview && (
          <p className="mt-3 text-sm leading-relaxed opacity-95">
            {summary.overview}
          </p>
        )}
        {summary.source === "mock" && (
          <p className="mt-3 inline-flex items-center rounded-full bg-white/20 px-2 py-0.5 text-[10px] font-semibold">
            MOCK DATA
          </p>
        )}
      </section>

      {summary.topics.length > 0 && (
        <section>
          <h3 className="mb-2 px-1 text-sm font-semibold text-slate-500 dark:text-slate-400">
            主なトピック
          </h3>
          <ul className="space-y-2">
            {summary.topics.map((t, i) => (
              <li
                key={i}
                className="rounded-2xl bg-white p-4 shadow-sm dark:bg-slate-900"
              >
                <p className="text-base font-semibold">{t.title}</p>
                <p className="mt-1 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  {t.detail}
                </p>
                {t.postIds.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {t.postIds.map((id) => {
                      const p = postsById[id];
                      if (!p) return null;
                      return (
                        <a
                          key={id}
                          href={p.url}
                          target="_blank"
                          rel="noreferrer noopener"
                          className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-200"
                        >
                          @{p.handle}
                        </a>
                      );
                    })}
                  </div>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {summary.highlights.length > 0 && (
        <section>
          <h3 className="mb-2 px-1 text-sm font-semibold text-slate-500 dark:text-slate-400">
            注目ポスト
          </h3>
          <ul className="space-y-2">
            {summary.highlights.map((h, i) => {
              const p = postsById[h.postId];
              if (!p) return null;
              return (
                <li
                  key={i}
                  className="rounded-2xl bg-white p-4 shadow-sm dark:bg-slate-900"
                >
                  <p className="text-xs font-medium text-brand">{h.reason}</p>
                  <PostCard post={p} />
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <section>
        <h3 className="mb-2 px-1 text-sm font-semibold text-slate-500 dark:text-slate-400">
          投稿一覧 ({summary.posts.length})
        </h3>
        <ul className="space-y-2">
          {summary.posts.map((p) => (
            <li
              key={p.id}
              className="rounded-2xl bg-white p-4 shadow-sm dark:bg-slate-900"
            >
              <PostCard post={p} />
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function PostCard({ post }: { post: { author: string; handle: string; text: string; url: string; publishedAt: string } }) {
  return (
    <a
      href={post.url}
      target="_blank"
      rel="noreferrer noopener"
      className="mt-2 block"
    >
      <div className="flex items-center justify-between text-xs">
        <span className="font-semibold text-slate-700 dark:text-slate-200">
          {post.author || `@${post.handle}`}
        </span>
        <span className="text-slate-400">
          {formatTokyoTime(post.publishedAt)}
        </span>
      </div>
      <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-slate-800 dark:text-slate-100">
        {post.text}
      </p>
      <p className="mt-2 text-[11px] text-brand">x.com で開く →</p>
    </a>
  );
}
