import { promises as fs } from "node:fs";
import path from "node:path";
import type { Summary } from "./types";

const CACHE_DIR = path.join(process.cwd(), ".cache", "summaries");

async function ensureDir(): Promise<void> {
  await fs.mkdir(CACHE_DIR, { recursive: true });
}

export async function readSummary(date: string): Promise<Summary | null> {
  try {
    const buf = await fs.readFile(path.join(CACHE_DIR, `${date}.json`), "utf8");
    return JSON.parse(buf) as Summary;
  } catch {
    return null;
  }
}

export async function writeSummary(summary: Summary): Promise<void> {
  await ensureDir();
  await fs.writeFile(
    path.join(CACHE_DIR, `${summary.date}.json`),
    JSON.stringify(summary, null, 2),
    "utf8",
  );
}
