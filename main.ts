// main.ts — carry POSTS.json from the repository into the output directory.
//
// The bounty scores the posts listed in POSTS.json; nothing this program
// writes is scored. So this program does one small job and does it the same
// way every time: read POSTS.json, check it is a short list of X post
// addresses, and write the exact same bytes to the output directory.
// No network, no child processes, no dependencies beyond the Node standard
// library. Runs under Node 22 or later.

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const repoDir = process.env.MAKEFUN_BOT_DIR ?? "/bot";
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
const inputPath = join(repoDir, "POSTS.json");
const outputPath = join(outputDir, "POSTS.json");

function fail(message: string): never {
  throw new Error(`main.ts: ${message}`);
}

function readPostList(): string {
  let text: string;
  try {
    text = readFileSync(inputPath, "utf8");
  } catch {
    fail(`cannot read ${inputPath}`);
  }

  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    fail("POSTS.json is not valid JSON");
  }

  if (typeof data !== "object" || data === null) {
    fail("POSTS.json must be a JSON object");
  }

  const posts = (data as { posts?: unknown }).posts;
  if (!Array.isArray(posts)) {
    fail('POSTS.json must have a "posts" array');
  }
  if (posts.length < 1 || posts.length > 4) {
    fail(`POSTS.json must list 1 to 4 posts, found ${posts.length}`);
  }

  const postAddress =
    /^https:\/\/(www\.|mobile\.)?(x\.com|twitter\.com)\/[^/]+\/status\/[0-9]+([?#].*)?$/;
  const seen = new Set<string>();
  for (const entry of posts) {
    if (typeof entry !== "string" || !postAddress.test(entry)) {
      fail(`not an X post address: ${String(entry)}`);
    }
    if (seen.has(entry)) {
      fail(`duplicate post address: ${entry}`);
    }
    seen.add(entry);
  }

  return text;
}

const bytes = readPostList();
mkdirSync(outputDir, { recursive: true });
writeFileSync(outputPath, bytes, "utf8");

// Prove the copy is faithful: read the output back and compare it with the
// input, byte for byte. A program that cannot confirm its own write should
// fail loudly instead of reporting success.
const written = readFileSync(outputPath, "utf8");
if (written !== bytes) {
  fail(`output ${outputPath} differs from ${inputPath}`);
}
