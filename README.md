# Salesforce Daily

昨日の X (Twitter) の **Salesforce 関連投稿** を Claude が要約して、iPhone でサクッと読めるモバイル最適化 Web アプリ (PWA) です。

- **取得**: Nitter インスタンス経由の RSS (複数フォールバック)
- **要約**: Anthropic Claude (`claude-haiku-4-5` をデフォルト)
- **UI**: Next.js 15 App Router + Tailwind, iOS Safari の safe-area 対応
- **キャッシュ**: 日付単位で `.cache/summaries/<YYYY-MM-DD>.json` に保存し、同じ日の再要約コストをゼロに

## クイックスタート

```bash
cp .env.example .env.local
# .env.local に ANTHROPIC_API_KEY を設定

npm install
npm run dev
# → http://localhost:3000
```

API キーなしで UI だけ確認したい場合:

```bash
# Nitter も使わずモックデータで一通り見る
USE_MOCK=1 npm run dev
# またはブラウザで /api/summary?mock=1 を叩く
```

## iPhone での使い方

1. iPhone の Safari で本アプリの URL を開く
2. 共有メニュー → **ホーム画面に追加**
3. ホーム画面アイコンから起動するとフルスクリーン (PWA) で動作

> **ホーム画面アイコン (任意)**: `public/icon.svg` がアイコン元データです。iOS 用の高解像度 PNG が必要な場合は 180x180 で書き出して `public/apple-touch-icon.png` に置き、`app/layout.tsx` の `icons` と `manifest.webmanifest` に追記してください。

## 環境変数

| 変数 | 必須 | 説明 |
| --- | --- | --- |
| `ANTHROPIC_API_KEY` | ✅ | Claude API キー |
| `ANTHROPIC_MODEL` | | 既定 `claude-haiku-4-5` |
| `NITTER_INSTANCES` | | カンマ区切りで Nitter インスタンスを上書き |
| `SEARCH_QUERIES` | | 既定 `Salesforce,セールスフォース` |
| `USE_MOCK` | | `1` で常にモックを返す |

## 構成

```
app/
  layout.tsx          # PWA metadata / safe-area / 日本語フォント
  page.tsx            # モバイルファースト UI (Client Component)
  api/summary/route.ts# 取得 → 要約 → キャッシュ
lib/
  nitter.ts           # 複数インスタンスを順に試す RSS フェッチャ
  claude.ts           # Anthropic SDK で JSON 要約
  cache.ts            # 日付ごとのファイルキャッシュ
  date.ts             # JST 基準の日付ユーティリティ
  mock.ts             # 動作確認用ダミー投稿
  types.ts            # Summary / Post 型
public/
  manifest.webmanifest, icon.svg
```

## データソースについて

Nitter インスタンスは閉鎖や rate limit でしばしば不安定です。本アプリは複数インスタンスを順に試し、すべて失敗した場合は 502 を返します (`hint` フィールドにモックでの動作確認方法が入ります)。安定運用したい場合は、

- `NITTER_INSTANCES` に自前ホスティングの Nitter を指定する
- 取得層 (`lib/nitter.ts`) を X API v2 や別のソースに差し替える (`fetchYesterdayPosts` の戻り値が `FetchResult` であれば置換可能)

のどちらかをおすすめします。

## デプロイ

Vercel が最も簡単です。

1. このリポジトリを Vercel に接続
2. `ANTHROPIC_API_KEY` を環境変数に追加
3. デプロイ後の URL を iPhone でブックマーク → ホーム画面に追加

ファイルキャッシュは Vercel の関数では永続化されないため、本番では Vercel KV や Upstash Redis などへの置き換えを検討してください (`lib/cache.ts` を差し替えるだけで OK)。
