export type Post = {
  id: string;
  author: string;
  handle: string;
  text: string;
  url: string;
  publishedAt: string;
};

export type Summary = {
  date: string;
  generatedAt: string;
  postCount: number;
  source: "nitter" | "mock";
  sourceInstance?: string;
  headline: string;
  overview: string;
  topics: Array<{
    title: string;
    detail: string;
    postIds: string[];
  }>;
  highlights: Array<{
    postId: string;
    reason: string;
  }>;
  posts: Post[];
};
