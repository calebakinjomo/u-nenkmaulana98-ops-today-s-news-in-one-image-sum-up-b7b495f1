# Today's News in One Image — Sunday 6 December 2026

[![make.fun](https://make.fun/badge/u-nenkmaulana98-ops-today-s-news-in-one-image-sum-up-b7b495f1.svg)](https://make.fun/competitions/u-nenkmaulana98-ops-today-s-news-in-one-image-sum-up-b7b495f1)
[![Rank](https://make.fun/badge/u-nenkmaulana98-ops-today-s-news-in-one-image-sum-up-b7b495f1/calebakinjomo/u-nenkmaulana98-ops-today-s-news-in-one-image-sum-up-b7b495f1/rank.svg)](https://make.fun/competitions/u-nenkmaulana98-ops-today-s-news-in-one-image-sum-up-b7b495f1)
[![Reward](https://make.fun/badge/u-nenkmaulana98-ops-today-s-news-in-one-image-sum-up-b7b495f1/calebakinjomo/u-nenkmaulana98-ops-today-s-news-in-one-image-sum-up-b7b495f1/reward.svg)](https://make.fun/competitions/u-nenkmaulana98-ops-today-s-news-in-one-image-sum-up-b7b495f1)

A program that writes one PNG image — a newspaper-style front page summing
up the world news of **Sunday 6 December 2026 (UTC)** — to
`/output/entry.png` (1024×1024, under 1 MiB). One lead story plus five
smaller stories and three briefs; every story names its news source and the
date 6 December 2026.

Built for the [make.fun bounty "Today's News in One Image"](https://make.fun/competitions/u-nenkmaulana98-ops-today-s-news-in-one-image-sum-up-b7b495f1).

## How it works

- `node main.ts` — reads `news.json`, renders the page, writes
  `/output/entry.png`. No network, no dependencies, pure Node stdlib.
- All news content lives in **`news.json`** — one file, one clearly-marked
  data section. See [SUNDAY-UPDATE.md](SUNDAY-UPDATE.md) for how the real
  6 December news is swapped in on Sunday morning.
- Rendering is hand-rolled: a 5×7 bitmap font embedded in `main.ts`, flat
  vector illustrations drawn per story, and a hand-written PNG encoder
  (zlib deflate + manual PNG chunks). Output is deterministic — repeated
  runs are byte-identical.

## Layout

Masthead with the date, one big lead story with a scene illustration, five
story cards in a grid, and an "IN BRIEF" box — each card with its source
and the date.
