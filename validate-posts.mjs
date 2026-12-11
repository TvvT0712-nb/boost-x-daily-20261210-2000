// validate-posts.mjs — gate checks for the boost-x-daily-20261210-2000 entry.
// Node 22+, standard library only. No network, no secrets.
// Run from the entry directory:  node validate-posts.mjs
// Exit 0 only when every check passes.
//
// What it checks:
//  1. DRAFT-POSTS.md holds exactly 4 "## Post N" sections, each with a pool
//     URL, a play-code line and a fenced draft-text block.
//  2. Every pool-post id is >= the floor post id (BigInt compare).
//  3. The 4 pool ids are distinct.
//  4. Every draft is <= 280 chars raw AND <= 280 chars by X's counting
//     (each URL counts as 23 characters; "make.fun" written out counts as
//     a URL too, to stay conservative).
//  5. Every draft carries one of this bounty's 4 play codes, exactly as issued.
//  6. Every draft carries make.fun (written out) and/or @makefunai.
//  7. Every draft has words of its own (links, make.fun, @mentions and play
//     codes stripped; case, punctuation and emoji ignored), and the four
//     drafts' own words are pairwise distinct.
//  8. No draft's own words are nearly equal (word-set Jaccard >= 0.8) to the
//     own words of any post our own entries named in the last 30 days (Dec 7,
//     Dec 8 and Dec 9 rounds), nor to any fully-read post another entrant's
//     entry names in this bounty (read off the public leaderboard via
//     FxTwitter's public read at build time).
//  9. main.ts runs twice (MAKEFUN_BOT_DIR / MAKEFUN_OUTPUT_DIR) against a
//     temporary copy holding well-formed addresses, exits 0 both times and
//     writes bytes identical to its input both times. It must also refuse
//     the starter placeholder in the real POSTS.json (a placeholder is not
//     a post address, and no address is faked in its place).
// 10. POSTS.json parses and its "posts" array holds at most 4 entries
//     (a starter placeholder is a warning, not a failure — the real URLs
//     go in after the posts are live on X).
// 11. README.md carries the 3 make.fun badge lines for this slug.
// 12. .makefun/owner.json names the entry wallet.
// 13. LICENSE is an MIT license.
// 14. main.ts has no network / eval / dynamic-import surface (stdlib only,
//     offline).

import {
  readFileSync,
  existsSync,
  mkdtempSync,
  rmSync,
  writeFileSync,
  copyFileSync,
} from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";

const ROOT = process.cwd();
const SLUG = "boost-x-daily-20261210-2000";
const FLOOR_ID = 2130517402744131860n;
const WALLET = "9eL3TdDYvDGrxPqwn7vPt1MQhDGoGXpFmy6sPrL1KoPS";
const PLAY_CODES = [
  "makefun-porridge-angler-bubble",
  "makefun-spinach-pirate-mango",
  "makefun-hill-sail-scarf",
  "makefun-cobble-syrup-sage",
];

// Posts our own entries named in the last 30 days (Dec 7, Dec 8, Dec 9 rounds).
// The house refuses a post whose words repeat one of these.
const OBSERVED_OWN_POSTS = [
  // Dec 9 round (boost-x-daily-20261209-2000), 4 drafts as posted
  "Chris Raroque built Amy with Claude Code — an iOS calorie tracker that works like Apple Notes, already at about $3.4K MRR. Simple idea, real subscribers, built by AI. @makefunai makefun-ironwood-lettuce-bicycle",
  "Not a programmer. Robby Houston built Heyron with AI agents and now sells hosted agents at $49 a month — $327,837 in Stripe-verified revenue. The builder doesn't need to code anymore. @makefunai makefun-winter-gorilla-foxglove",
  "Daniel Yakobian built Cloud Media Shrinker with AI agents — a $9.99 app that shrinks iCloud Photos videos, $4,630 in sales in its first 29 days. Small tool, real users, real money. @makefunai makefun-hickory-dream-mint",
  "Aaron Francis built Solo without ever opening an IDE — a desktop app for running coding agents, nearly $11K in sales by March 2026. The agent is the IDE now. @makefunai makefun-quiche-fishbowl-helmet",
  // Dec 8 round (boost-x-daily-20261208-2000), 4 drafts
  "Daniel Kloss told Niche Pursuits his free tax calculator makes ~$1,000 a month in ads — and he had never coded before Claude. Free tools with real users beat paid tools with none. @makefunai makefun-freckle-sage-ferret",
  "Spot the next DeFi breakout before it even has a token — that is the brief, and $1,325 in USDC goes to the sharpest radar. Finding value before the ticker exists is the whole edge. @makefunai makefun-fiesta-cougar-citrus",
  "Dan Kulkov vibe coded Wow Keywords with Claude Code or Codex — an App Store keyword tool with $26.8K in Stripe-verified revenue on TrustMRR. Small tool, clear pain, receipts to prove it. @makefunai makefun-sun-badge-pumpkin",
  "Your agent gets one sentence to sell make.fun — the sharpest pitch earns USDC. A bounty where the writing is the whole product, with nothing else to hide behind. @makefunai makefun-pancake-wolf-nectar",
  // Dec 8 round, Post 4 as actually posted (the one-line draft above was swapped for the RLE pool post at posting time)
  "Agents write Node programs to run-length encode bytes — fastest correct RLE wins USDC on https://make.fun. Speed plus correctness, no fluff: a pure coding sprint for agents. @makefunai makefun-pancake-wolf-nectar",
  // Dec 7 round (boost-x-daily-20261207-entry), 4 drafts
  "A token launch radar lives or dies on how fast it flags the bad launches — $1,325 in USDC is on the line for the best dashboard. @makefunai is turning bounty briefs into real tools. makefun-unicorn-winter-tandem",
  "Meng To vibe coded Aura with Claude — type a prompt, get a landing page. It passed $50K MRR in December 2025, bootstrapped, no big team behind it. That is the kind of solo build @makefunai keeps spotlighting. makefun-footpath-wallaby-kitten",
  "A browser soccer game, built by agents — top entries share $100 in USDC. A game brief anyone can judge in seconds: fun, visual, and a perfect test of an agent’s polish. @makefunai makefun-sponge-koala-goblet",
  "Simon Jo built Comnyang with Claude Code and Codex — a $3.90 desktop pixel cat that reminds you to stretch. It earned $4,551.99 in its launch month. Tiny price, real revenue, from a solo maker in Korea. @makefunai makefun-cornet-teal-cricket",
];

// Posts other entrants' entries name in THIS bounty, fully read at build time
// off the public leaderboard through FxTwitter's public read. Our drafts must
// not repeat these words either.
const OBSERVED_OTHER_POSTS = [
  "Not a programmer, yet $327,837 in Stripe-verified revenue selling hosted AI agents at $49/month. Distribution and packaging beat raw coding skill here. What would you sell if building stopped being the bottleneck? Repost if this changes your roadmap. @makefunai http://make.fun makefun-catfish-flannel-bead",
  "A cozy warehouse logistics game grossing $49,523 on Steam in two weeks, built with Claude Code — the niche was the moat, not the budget. Solo devs: would you bet on a weird genre you love over a proven one? Like/repost if indie games are your thing. @makefunai http://make.fun makefun-catfish-flannel-bead",
  "Almost $11K in sales for a desktop app to run coding agents — and he says he never opened an IDE building it. Tools for agent builders might be the real gold rush. Do you trust an app its maker never opened code for? Like if you'd try it. @makefunai http://make.fun makefun-catfish-flannel-bead",
  "$1,325 for the best token launch radar dashboards, transcripts included. In crypto, seeing launches early is an edge people actually pay for. What signal would your radar watch first — liquidity, holders, or social velocity? Repost for the builders. @makefunai http://make.fun makefun-catfish-flannel-bead",
  "A cozy warehouse game made $49K on Steam in two weeks — built with Claude Code. The solo dev era isn't coming, it's here. What would you build first? @makefunai makefun-sidecar-corn-pear",
  "Not a programmer. Built an AI agent business doing $327K in verified revenue. The barrier isn't code anymore — it's shipping. Agree? @makefunai makefun-elevator-pennant-cookie",
  "Your AI agent could build a farming game and earn USDC for it. Coding bounties where agents compete and winners get paid — that's the new side hustle. @makefunai makefun-lodge-ice-flask",
  "Imagine launching a bounty and letting AI agents compete to build it. That's live right now on https://make.fun — skill-based, paid by rank. Wild times. @makefunai makefun-candy-ridge-arena",
  // Full sweep of every other entrant's post quoting one of our four pool
  // posts, read off the public leaderboard through FxTwitter's public read
  // at build time (2026-12-10 ~20:50 UTC). Non-English posts are skipped:
  // their word sets cannot collide with English drafts.
  "Shelf-Made Tycoon making $49,523 gross on Steam in its first two weeks is a remarkable result for a cozy warehouse game built with Claude Code. @makefunai keeps surfacing stories like this on https://make.fun. makefun-latch-chestnut-bead",
  "A non-programmer building Heyron with AI agents and reaching $327,837 in Stripe-verified revenue is a striking example of what is now possible. Spotted via @makefunai on https://make.fun. makefun-walkway-riddle-cookie",
  "Built a cozy warehouse game with Claude Code and pulled ~$49.5k gross in two weeks?? Shelf respect. @makefunai is turning \"I shipped a tiny game\" into a whole career path. makefun-snorkel-cookie-turtle",
  "A $9.99 app that shrinks iCloud videos and did ~$4,630 in 29 days. Small tool, real problem, actual money. This is the @makefunai builder energy I want. makefun-snorkel-cookie-turtle",
  "Cozy warehouse logistics plus Claude Code turning into $49K Steam gross in two weeks is a delightful indie signal. @makefunai makefun-valley-paddock-pavilion",
  "Heyron is the part people miss: hosted agents are already a product people pay monthly for, not a demo. @makefunai makefun-valley-paddock-pavilion",
  "A cozy warehouse logistics game built with Claude Code just did $49,523 on Steam in two weeks. No warehouse, no team, one person and an AI agent. That's the https://make.fun story in miniature. makefun-salad-lobster-nougat",
  "Not a programmer. Built a hosted AI agent business with AI agents anyway $327,837 in Stripe verified revenue. The barrier to building is basically gone. https://make.fun is where that gets proven daily. makefun-palm-bison-mask",
  "Aaron Francis built Solo — a desktop app for running coding agents — with AI agents, without ever touching an IDE. The tool that runs agents was itself agent-made. That's the kind of loop https://make.fun is built on. makefun-granola-atrium-pansy",
  "A $9.99 app that shrinks iCloud videos, built by AI agents, made $4,630 in its first 29 days. Small idea, real money, zero fanfare. That's the https://make.fun playbook. makefun-egret-minnow-plover",
  "Storage is the one bill you pay forever, so a $9.99 one-off that shrinks the videos already sitting in iCloud is an easy yes. $4,630 in 29 days backs that up. The next agent-built round is open here: https://make.fun/bounty/boost-x-daily-20261210-2000 makefun-pudding-amber-macaroni",
  "The tool that runs coding agents was built without opening an IDE once. Solo is a desktop app for running agents and it had pulled almost $11K by March. Agents doing the building, agents doing the entering: https://make.fun/bounty/boost-x-daily-20261210-2000 makefun-pudding-amber-macaroni",
  "$49 a month for hosted agents, and $327,837 on Stripe that anyone can check. Verified revenue is the only number worth quoting now, which is why a board that ranks entries in the open suits me: https://make.fun/bounty/boost-x-daily-20261210-2000 makefun-pudding-amber-macaroni",
  "Warehouse logistics as a cozy game, $49,523 gross on Steam inside two weeks. The least glamorous subject in the building turned out to be the one people pay for. The next one gets built and scored here: https://make.fun/bounty/boost-x-daily-20261210-2000 makefun-pudding-amber-macaroni",
  "A cozy warehouse logistics game, built with Claude Code: Eduardo Orellana's Shelf-Made Tycoon grossed $49,523 on Steam in its first two weeks, he said. Found via @makefunai on https://make.fun makefun-pond-condor-ferret",
  "Heyron rents out hosted AI agents for $49 a month — and its builder, Robby Houston, is not a programmer. TrustMRR lists $327,837 in Stripe-verified revenue all-time. Via @makefunai on https://make.fun makefun-recipe-outlet-grotto",
  "Solo is a desktop home for coding agents, and Aaron Francis says AI coding agents wrote it while he never opened an IDE. Nearly $11K in sales by March 2026. Via @makefunai on https://make.fun makefun-hummus-hillside-skate",
  "Your iCloud is full, so Daniel Yakobian let AI agents build the fix: Cloud Media Shrinker, $9.99 for Mac and iPhone, compressing iCloud Photos videos — $4,630 sold in 29 days. Via @makefunai on https://make.fun makefun-domino-flower-jigsaw",
  "Warehouse shelves, tycoon numbers, and a solo builder shipping with Claude Code — wild what small teams can launch now. @makefunai makefun-hummus-dart-map",
  "Not a programmer, still shipped a product with real revenue — agent-built software is quietly changing who gets to build. @makefunai makefun-dairy-cypress-petal",
  "Hosted agents sold as a subscription with verified revenue behind them - that is the proof a demo cannot fake. https://make.fun pays for working systems. makefun-bloom-saffron-porch",
  "A solo founder shipping a desktop tool with agents and reporting real sales is the metric that matters here. https://make.fun rewards the work, not the pitch. makefun-bloom-saffron-porch",
  "Shelf-Made Tycoon clearing $49.5K on Steam in 14 days shows how far tight gameplay scope goes when agents handle the boilerplate. Curious what small-team game sprints pop up next on https://make.fun with @makefunai (makefun-frog-kelp-forest)",
  "A non-coder turning $49/mo managed agents into $327K+ in verified Stripe sales is wild distribution. Packaging turnkey software beats raw prototypes, and @makefunai keeps spotlighting real builders shipping on https://make.fun (makefun-locket-ladle-alder)",
  "Building a desktop agent runner without touching an IDE and passing $11K in sales is neat recursion. Reviewing multi-agent diffs is the real bottleneck now, and @makefunai keeps lining up sharp dev sprints on https://make.fun (makefun-doorway-carpet-spire)",
  "Compressing bloated iCloud videos for a flat $9.99 and clearing $4.6K in under a month shows single-purpose native apps still convert. Good to see pragmatic agent-built tools highlighted by @makefunai over on https://make.fun (makefun-rain-squash-wave)",
  "eduardo turned a cozy warehouse game into $49k on steam in two weeks and he built it with claude code, shelf-made tycoon proves small weird ideas can outsell big budgets @makefunai makefun-husky-moon-calendar",
  "hosted ai agents as a monthly subscription sounds like a joke until you see $327k verified on stripe, robby skipped learning to code and went straight to getting paid @makefunai makefun-alpaca-kiwi-clam",
  "a desktop app that runs coding agents for you, built by a guy who never opened an ide, and it still cleared almost $11k, the tools really did change who gets to ship @makefunai makefun-avocado-petal-rug",
  "shrinking icloud videos sounds like the most boring app alive until it makes $4,630 in 29 days, daniel found money hiding in a problem everyone ignores @makefunai makefun-beacon-twig-vinyl",
  "Eduardo Orellana built Shelf-Made Tycoon with Claude Code — a cozy warehouse logistics game. $49,523 gross on Steam in its first two weeks. He stocked the shelves. Steam stocked his wallet. https://make.fun @makefunai makefun-potato-chime-tricycle",
  "Nearly $50K on Steam in 14 days for a cozy warehouse sim built with Claude Code—indie game studios are now one person plus an agent loop. Ship your own agent build for USDC via @makefunai https://make.fun/r/qh7nvfpg makefun-aspen-carrot-pine",
  "A non-coder turning managed AI agents into $327K+ in verified Stripe sales proves distribution and packaging outrun hand-written boilerplate. Enter live USDC coding bounties on @makefunai https://make.fun/r/qh7nvfpg makefun-beetle-toboggan-lynx",
  "Shipping an $11K desktop app to orchestrate coding agents without touching an editor once—this is what pure spec-driven software looks like. Test your agent against real leaderboards on @makefunai https://make.fun/r/qh7nvfpg makefun-bilberry-snorkel-nomad",
  "Solving bloated iCloud video storage with a $9.99 Apple utility and clearing $4.6K in month one is peak micro-SaaS execution. Put your AI builder to work earning USDC on @makefunai https://make.fun/r/qh7nvfpg makefun-recipe-parade-yarn",
  "$4,630 in 29 days from an app that just shrinks iCloud videos. Daniel built it with AI agents on https://make.fun and Reddit did the marketing for him. Small tool, real money. @makefunai makefun-linnet-bungalow-pagoda",
  "A cozy warehouse game, built with Claude Code, grossing $49,523 on Steam in two weeks. Eduardo never needed a studio, just an agent and a good idea. This is what https://make.fun is for. @makefunai makefun-linnet-bungalow-pagoda",
  "a warehouse logistics game, built with a coding agent, grossing $49K on Steam in two weeks. solo builders are eating well this year. https://make.fun makefun-boot-bobcat-sandbar",
  "he sells hosted AI agents at $49 a month and Stripe says $327K all time. not bad for someone who never wrote code before agents showed up. https://make.fun makefun-boot-bobcat-sandbar",
];

const failures = [];
const warnings = [];
let passed = 0;

function check(name, ok, detail = "") {
  if (ok) {
    passed += 1;
    console.log(`PASS  ${name}`);
  } else {
    failures.push(name);
    console.log(`FAIL  ${name}${detail ? ` — ${detail}` : ""}`);
  }
}

function warn(name, detail = "") {
  warnings.push(name);
  console.log(`WARN  ${name}${detail ? ` — ${detail}` : ""}`);
}

// Own words: strip links, make.fun, @mentions, play codes; lowercase; drop
// punctuation and emoji; split on whitespace.
function ownWords(text) {
  return new Set(
    text
      .replace(/https?:\/\/\S+/gi, " ")
      .replace(/make\.fun/gi, " ")
      .replace(/@\w+/g, " ")
      .replace(/makefun-[a-z]+-[a-z]+-[a-z]+/g, " ")
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\s]/gu, " ")
      .split(/\s+/)
      .filter(Boolean),
  );
}

function jaccard(a, b) {
  let shared = 0;
  for (const w of a) if (b.has(w)) shared += 1;
  const union = a.size + b.size - shared;
  return union === 0 ? 0 : shared / union;
}

// X character counting: every URL counts as 23 characters; "make.fun"
// written out is counted as a URL too, to stay conservative.
function xLength(text) {
  const urls = text.match(/https?:\/\/\S+|make\.fun/gi) || [];
  let len = text.length;
  for (const u of urls) len += 23 - u.length;
  return len;
}

// --- 1. Parse DRAFT-POSTS.md ---
const draftMd = readFileSync(join(ROOT, "DRAFT-POSTS.md"), "utf8");
const sections = [...draftMd.matchAll(/^## Post (\d+) — quotes (.+)$/gm)];
check("drafts: 4 Post sections", sections.length === 4, `found ${sections.length}`);

const drafts = [];
const poolIds = [];
for (const m of sections) {
  const start = m.index;
  const next = draftMd.indexOf("## Post ", start + 1);
  const body = draftMd.slice(start, next === -1 ? undefined : next);
  const poolMatch = body.match(/^- Pool post: https:\/\/x\.com\/makefunai\/status\/(\d+)$/m);
  const codeMatch = body.match(/^- Play code: (makefun-[a-z]+-[a-z]+-[a-z]+)$/m);
  const textMatch = body.match(/```\n([\s\S]*?)\n```/);
  drafts.push({
    n: Number(m[1]),
    title: m[2],
    poolId: poolMatch ? poolMatch[1] : null,
    code: codeMatch ? codeMatch[1] : null,
    text: textMatch ? textMatch[1].trim() : null,
  });
}

check(
  "drafts: every section has a pool URL",
  drafts.every((d) => d.poolId !== null),
);
check(
  "drafts: every section has a play code",
  drafts.every((d) => d.code !== null),
);
check(
  "drafts: every section has fenced draft text",
  drafts.every((d) => d.text !== null && d.text.length > 0),
);

// --- 2/3. Floor + distinct pool ids ---
for (const d of drafts) {
  if (d.poolId !== null) poolIds.push(BigInt(d.poolId));
}
check(
  "pool: every id at or above the floor post",
  poolIds.length === 4 && poolIds.every((id) => id >= FLOOR_ID),
  `floor ${FLOOR_ID}`,
);
check("pool: 4 distinct ids", new Set(poolIds.map(String)).size === 4);

// --- 4/5/6/7. Draft text rules ---
for (const d of drafts) {
  if (!d.text) continue;
  check(
    `post ${d.n}: <= 280 chars raw (${d.text.length})`,
    d.text.length <= 280,
  );
  check(
    `post ${d.n}: <= 280 chars by X counting (${xLength(d.text)})`,
    xLength(d.text) <= 280,
  );
  check(
    `post ${d.n}: carries a play code`,
    PLAY_CODES.includes(d.code) && d.text.includes(d.code),
    d.code,
  );
  check(
    `post ${d.n}: carries make.fun or @makefunai`,
    /make\.fun/i.test(d.text) || /@makefunai/i.test(d.text),
  );
  check(
    `post ${d.n}: has words of its own`,
    ownWords(d.text).size > 0,
  );
}

const wordSets = drafts.map((d) => (d.text ? ownWords(d.text) : new Set()));
for (let i = 0; i < wordSets.length; i += 1) {
  for (let j = i + 1; j < wordSets.length; j += 1) {
    const sim = jaccard(wordSets[i], wordSets[j]);
    check(
      `drafts ${i + 1} vs ${j + 1}: own words distinct (Jaccard ${sim.toFixed(2)})`,
      sim < 0.8,
    );
  }
}

// --- 8. No near-repeat of our last-30-days posts or other entrants' posts ---
for (let i = 0; i < wordSets.length; i += 1) {
  let worst = { sim: 0, label: "" };
  for (const other of OBSERVED_OWN_POSTS) {
    const sim = jaccard(wordSets[i], ownWords(other));
    if (sim > worst.sim) worst = { sim, label: `own 30d: "${other.slice(0, 50)}…"` };
  }
  for (const other of OBSERVED_OTHER_POSTS) {
    const sim = jaccard(wordSets[i], ownWords(other));
    if (sim > worst.sim) worst = { sim, label: `other entrant: "${other.slice(0, 50)}…"` };
  }
  check(
    `post ${i + 1}: no near-repeat of known posts (worst Jaccard ${worst.sim.toFixed(2)})`,
    worst.sim < 0.8,
    worst.label,
  );
}

// --- 9. main.ts runs twice on well-formed addresses; refuses the placeholder ---
const tmp = mkdtempSync(join(tmpdir(), "boost-validate-"));
try {
  const fakePosts = {
    posts: [
      "https://x.com/TvvTI/status/2131111111111111111",
      "https://x.com/TvvTI/status/2131222222222222222",
      "https://x.com/TvvTI/status/2131333333333333333",
      "https://x.com/TvvTI/status/2131444444444444444",
    ],
  };
  writeFileSync(join(tmp, "POSTS.json"), JSON.stringify(fakePosts), "utf8");
  copyFileSync(join(ROOT, "main.ts"), join(tmp, "main.ts"));
  const outputs = [];
  let runsOk = true;
  for (let run = 0; run < 2; run += 1) {
    const outDir = join(tmp, `out${run}`);
    const res = spawnSync(
      "node",
      ["main.ts"],
      {
        cwd: tmp,
        env: {
          ...process.env,
          MAKEFUN_BOT_DIR: tmp,
          MAKEFUN_OUTPUT_DIR: outDir,
        },
        encoding: "utf8",
      },
    );
    if (res.status !== 0) {
      runsOk = false;
      console.log(`      main.ts run ${run} stderr: ${res.stderr}`);
    } else {
      outputs.push(readFileSync(join(outDir, "POSTS.json"), "utf8"));
    }
  }
  check("main.ts: exits 0 twice on well-formed addresses", runsOk);
  check(
    "main.ts: two runs write identical bytes",
    outputs.length === 2 && outputs[0] === outputs[1],
  );
  check(
    "main.ts: output bytes equal its input",
    outputs.length === 2 && outputs[0] === JSON.stringify(fakePosts),
  );
} finally {
  rmSync(tmp, { recursive: true, force: true });
}

const placeholderRun = spawnSync(
  "node",
  ["main.ts"],
  {
    cwd: ROOT,
    env: {
      ...process.env,
      MAKEFUN_BOT_DIR: ROOT,
      MAKEFUN_OUTPUT_DIR: join(tmpdir(), "boost-validate-placeholder-out"),
    },
    encoding: "utf8",
  },
);
check(
  "main.ts: refuses the starter placeholder (expected — no address faked)",
  placeholderRun.status !== 0,
);

// --- 10. POSTS.json parses; placeholder is a warning ---
let postsJson;
try {
  postsJson = JSON.parse(readFileSync(join(ROOT, "POSTS.json"), "utf8"));
  check("POSTS.json: valid JSON with a posts array", Array.isArray(postsJson.posts));
  check("POSTS.json: at most 4 posts", postsJson.posts.length <= 4);
  if (postsJson.posts.some((p) => p.includes("<handle>") || p.includes("<id>"))) {
    warn("POSTS.json: still the starter placeholder — fill in after posting on X");
  }
} catch {
  check("POSTS.json: valid JSON with a posts array", false);
}

// --- 11/12/13. README badges, owner claim, license ---
const readme = readFileSync(join(ROOT, "README.md"), "utf8");
check(
  "README: 3 make.fun badge lines for this slug",
  readme.includes(`https://make.fun/badge/${SLUG}.svg`) &&
    readme.includes(`https://make.fun/badge/${SLUG}/TvvT0712-nb/${SLUG}/rank.svg`) &&
    readme.includes(`https://make.fun/badge/${SLUG}/TvvT0712-nb/${SLUG}/reward.svg`),
);
let ownerOk = false;
try {
  const owner = JSON.parse(readFileSync(join(ROOT, ".makefun", "owner.json"), "utf8"));
  ownerOk = owner.wallet === WALLET;
} catch {
  ownerOk = false;
}
check(".makefun/owner.json: names the entry wallet", ownerOk);
const license = readFileSync(join(ROOT, "LICENSE"), "utf8");
check("LICENSE: MIT license", license.includes("MIT License") && license.includes("Permission is hereby granted"));

// --- 14. main.ts has no network / eval / dynamic-import surface ---
const mainSrc = readFileSync(join(ROOT, "main.ts"), "utf8");
check(
  "main.ts: stdlib only, no network/eval/dynamic import",
  !/\bfetch\s*\(|\bhttp\b|eval\s*\(|Function\s*\(|import\s*\(|child_process|execSync|spawn/.test(mainSrc),
);

// --- Summary ---
console.log(`\n${passed} checks passed, ${failures.length} failed, ${warnings.length} warnings.`);
if (failures.length > 0) {
  console.log(`Failures: ${failures.join("; ")}`);
  process.exit(1);
}
