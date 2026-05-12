import Anthropic from "@anthropic-ai/sdk";
import type { Post, Summary } from "./types";
import { formatTokyoTime } from "./date";

const MODEL = process.env.ANTHROPIC_MODEL ?? "claude-haiku-4-5";

function buildPostBlock(posts: Post[]): string {
  return posts
    .map((p, i) => {
      const time = formatTokyoTime(p.publishedAt);
      const text = p.text.replace(/\s+/g, " ").trim();
      return `[#${i + 1}] id=${p.id} @${p.handle} (${time} JST)\n${text}`;
    })
    .join("\n\n");
}

const SYSTEM = `あなたは Salesforce エコシステムを継続的にウォッチしている日本語のテクニカルアナリストです。
入力された X (Twitter) の投稿群から、Salesforce 関連の動向を簡潔にまとめます。
- 出力は必ず JSON のみ。前置きや説明文、コードフェンスは禁止。
- 投稿に書かれていない事実は推測しない。誇張しない。
- 投稿が少ない/雑多でも、無理に話題を捻り出さない。
- 重要度順に並べる。プロモーション/スパムらしき投稿は除外。
- 各 topic / highlight には参照した postId を必ず添える。`;

const OUTPUT_SCHEMA = {
  type: "object" as const,
  properties: {
    headline: { type: "string" as const },
    overview: { type: "string" as const },
    topics: {
      type: "array" as const,
      items: {
        type: "object" as const,
        properties: {
          title: { type: "string" as const },
          detail: { type: "string" as const },
          postIds: { type: "array" as const, items: { type: "string" as const } },
        },
        required: ["title", "detail", "postIds"],
        additionalProperties: false,
      },
    },
    highlights: {
      type: "array" as const,
      items: {
        type: "object" as const,
        properties: {
          postId: { type: "string" as const },
          reason: { type: "string" as const },
        },
        required: ["postId", "reason"],
        additionalProperties: false,
      },
    },
  },
  required: ["headline", "overview", "topics", "highlights"],
  additionalProperties: false,
};

const SCHEMA_HINT = `出力フィールドの目安:
- headline: その日の総括見出し (50文字以内)
- overview: 概況の散文要約 (200〜400文字)
- topics: 主要トピック 3〜5件 (title 30文字以内 / detail 60〜140文字 / 該当 postId を必ず指定)
- highlights: 注目ポスト 2〜4件 (postId と注目理由 40〜80文字)`;

type RawSummary = Pick<Summary, "headline" | "overview" | "topics" | "highlights">;

function emptyRaw(reason: string): RawSummary {
  return {
    headline: reason,
    overview: reason,
    topics: [],
    highlights: [],
  };
}

function extractJson(text: string): string {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (fenced) return fenced[1].trim();
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start >= 0 && end > start) return text.slice(start, end + 1);
  return text.trim();
}

export async function summarizePosts(
  posts: Post[],
  dateLabel: string,
): Promise<RawSummary> {
  if (posts.length === 0) {
    return emptyRaw("対象期間の投稿が取得できませんでした");
  }
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    return emptyRaw("ANTHROPIC_API_KEY が未設定です");
  }

  const client = new Anthropic({ apiKey });
  const userMessage =
    `対象日: ${dateLabel} (JST)\n` +
    `投稿数: ${posts.length}\n\n` +
    `${SCHEMA_HINT}\n\n` +
    `--- 投稿一覧 ---\n${buildPostBlock(posts)}`;

  const res = await client.messages.create({
    model: MODEL,
    max_tokens: 2048,
    system: SYSTEM,
    output_config: {
      format: { type: "json_schema", schema: OUTPUT_SCHEMA },
    },
    messages: [{ role: "user", content: userMessage }],
  });

  const textBlock = res.content.find((c) => c.type === "text");
  if (!textBlock || textBlock.type !== "text") {
    return emptyRaw("要約の生成に失敗しました");
  }
  try {
    const parsed = JSON.parse(extractJson(textBlock.text)) as RawSummary;
    return {
      headline: String(parsed.headline ?? "").slice(0, 200),
      overview: String(parsed.overview ?? ""),
      topics: Array.isArray(parsed.topics) ? parsed.topics.slice(0, 6) : [],
      highlights: Array.isArray(parsed.highlights)
        ? parsed.highlights.slice(0, 5)
        : [],
    };
  } catch {
    return emptyRaw("要約 JSON のパースに失敗しました");
  }
}
