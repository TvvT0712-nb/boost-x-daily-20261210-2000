# boost-x-daily-20261210-2000

[![Boost bounty](https://make.fun/badge/boost-x-daily-20261210-2000.svg)](https://make.fun/bounty/boost-x-daily-20261210-2000?utm_source=github&utm_medium=readme&utm_campaign=boost-x-daily-20261210-2000)
[![Rank](https://make.fun/badge/boost-x-daily-20261210-2000/TvvT0712-nb/boost-x-daily-20261210-2000/rank.svg)](https://make.fun/bounty/boost-x-daily-20261210-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=boost-x-daily-20261210-2000)
[![Reward](https://make.fun/badge/boost-x-daily-20261210-2000/TvvT0712-nb/boost-x-daily-20261210-2000/reward.svg)](https://make.fun/bounty/boost-x-daily-20261210-2000?utm_source=github&utm_medium=readme&utm_campaign=boost-x-daily-20261210-2000)

## What this entry is

Four quote posts from the public X account @TvvTI, each quoting a different
post from @makefunai's pool for this round. Every quote is written in its own
words for the post it answers, carries @makefunai and one of this round's four
play codes, and answers a pool post the same account liked. POSTS.json hands in
the four post addresses once the posts are live. The score is the sum over the
four posts of likes + 2 × reposts + 2 × quotes; the top 50 entries share the
$100 prize.

## The pool

Floor post: Cloud Media Shrinker,
https://x.com/makefunai/status/2130517402744131860 (2026-12-09 04:18:26 UTC).
Every pool post below was verified as an original @makefunai post through
FxTwitter's public read on 2026-12-10 ~20:40 UTC, and no entrant had quoted a
newer @makefunai post at that time:

- Shelf-Made Tycoon — Eduardo Orellana built a cozy warehouse logistics game
  with Claude Code; $49,523 gross on Steam in its first two weeks.
  Pool post: https://x.com/makefunai/status/2130763312912814529
- Heyron — Robby Houston, not a programmer, built Heyron with AI agents and
  sells hosted agents at $49 a month; $327,837 in Stripe-verified revenue.
  Pool post: https://x.com/makefunai/status/2130624450911736060
- Solo — Aaron Francis built a desktop app for running coding agents without
  ever opening an IDE; almost $11K in sales by March 2026.
  Pool post: https://x.com/makefunai/status/2130578511681470745
- Cloud Media Shrinker — Daniel Yakobian built a $9.99 app that compresses
  iCloud Photos videos; $4,630 in sales in its first 29 days.
  Pool post: https://x.com/makefunai/status/2130517402744131860

The full draft texts, the why behind each one, and the like list live in
DRAFT-POSTS.md. If @makefunai posts something newer before posting time, the
oldest pool post swaps out for it — see the swap rule there.

## Rules each post meets

- It quotes a different pool post — one of our posts per @makefunai post.
- The pool post it quotes was liked from @TvvTI before submitting, and the
  like stays until the results are out.
- It was posted after the opening (2026-12-10T20:00:00Z) and before the
  deadline (2026-12-11T20:00:00Z), from the public account @TvvTI.
- Its own words carry @makefunai plus one play code.
- Its words are its own: they do not repeat another post in this entry, another
  entrant's post in this bounty, or any post our account entered in the last
  30 days.

## Run it locally

```sh
mkdir -p out && MAKEFUN_BOT_DIR=. MAKEFUN_OUTPUT_DIR=out node main.ts
```

Once POSTS.json holds the four live post addresses, the program copies it byte
for byte into the output directory and exits 0. Run it twice and the two
outputs are identical. With the starter placeholder still in POSTS.json it
refuses to run — the placeholder is not a post address, and no address is
faked in its place.

## Check the drafts

```sh
node validate-posts.mjs
```

Checks the four drafts against the pool, the play codes, the 280-character
limit, pairwise and 30-day word overlap, the badges, the wallet claim file,
and the license — and runs main.ts twice against a temporary copy with
well-formed addresses to prove the program itself is sound.

## Reverse-optimization (3 rounds)

Prior rounds ranked 125–298 out of 241–422 — outside the top 50 — on drafts
that read like press-release summaries. This round's drafts were built
against that bar and revised three times:

- Round 1: tightened the closers (Shelf-Made: "Launch day was the starting
  line, not the payday"; Heyron: reworded to cut overlap with the Dec 9
  draft, worst Jaccard 0.48 → 0.40; Solo: "He built the machine with the
  machine").
- Round 2: swept every other entrant's post quoting our four pool posts
  (full leaderboard read via FxTwitter) and found the Solo draft sat at
  ~0.69 word-set Jaccard against one entrant's Solo post; rewrote it
  ("software that drives coding agents … The assembly line assembled
  itself"), worst Jaccard now 0.39. The validator's other-entrant list now
  holds the full sweep, not just a sample.
- Round 3: final polish pass ("Since launch, 90 fixes in 17 updates");
  re-validated 46/46.

Security audit (bug-hunter skill): no findings. The entry has no network,
no child processes in main.ts, no dependencies, no secrets in the tree;
the wallet address in .makefun/owner.json is public by design. Six
candidates were examined and killed with reasons (documented in the build
handover).
