import type { Post } from "./types";

export function mockPosts(yesterdayYmd: string): Post[] {
  const base = `${yesterdayYmd}T`;
  return [
    {
      id: "mock-1",
      author: "Salesforce News JP",
      handle: "salesforce_jp",
      text:
        "【新機能】Agentforce 2.0 がリリース。Slack や Tableau との連携が強化され、営業現場でのリードナーチャリングが自動化可能に。",
      url: "https://x.com/salesforce_jp/status/1",
      publishedAt: `${base}10:12:00+09:00`,
    },
    {
      id: "mock-2",
      author: "Trailhead Watcher",
      handle: "trailhead_watch",
      text:
        "Data Cloud のクエリ最適化に関する Tips をまとめた記事を公開。CDP 移行時のハマりポイントを整理。",
      url: "https://x.com/trailhead_watch/status/2",
      publishedAt: `${base}13:40:00+09:00`,
    },
    {
      id: "mock-3",
      author: "SI consultant",
      handle: "sf_consultant",
      text:
        "Marketing Cloud Growth Edition、中小規模の導入で十分使えるとの実感。Account Engagement との切り分けがまだ難しい。",
      url: "https://x.com/sf_consultant/status/3",
      publishedAt: `${base}15:05:00+09:00`,
    },
    {
      id: "mock-4",
      author: "Dreamforce Fan",
      handle: "df_fan",
      text:
        "次回 Dreamforce のキーノートテーマが「AI Trust Layer の本番運用」になるとの噂。エンタープライズ事例待ち。",
      url: "https://x.com/df_fan/status/4",
      publishedAt: `${base}18:22:00+09:00`,
    },
    {
      id: "mock-5",
      author: "Admin Tips",
      handle: "admin_tips",
      text:
        "Flow Builder の Sub Flow 整理術。再利用性を高めるために命名規則をリポジトリ単位で揃える運用が良さそう。",
      url: "https://x.com/admin_tips/status/5",
      publishedAt: `${base}20:48:00+09:00`,
    },
  ];
}
