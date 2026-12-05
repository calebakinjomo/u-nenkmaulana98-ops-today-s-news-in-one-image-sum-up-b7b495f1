# Sunday-morning update — how to swap in the real 6 December 2026 news

**Do this on Sunday 6 December 2026, after real news exists. Do NOT submit
the placeholder build: its image is stamped "LAYOUT TEST — PLACEHOLDER
CONTENT — NOT FOR SUBMISSION" and would lose to every real page.**

## 1. Edit ONE file: `news.json`

Nothing else needs to change. `main.ts` reads all news content from
`news.json` and nothing else. Replace every placeholder value with real
news from Sunday 6 December 2026 (UTC), as reported by the time you build:

- `lead.headline` — the day's biggest story (keep it under ~75 characters;
  it wraps to at most 2 lines and is cut with "..." if longer).
- `lead.deck` — one or two lines under the headline (under ~150 characters).
- `lead.body` — 1–2 short paragraphs (each under ~280 characters).
- `lead.source` — the real outlet that reported it, e.g. `"Reuters"`.
  Never leave `"PLACEHOLDER"`.
- `lead.scene` — pick the illustration that fits the story. Available:
  `globe`, `stadium`, `parliament`, `market`, `storm`, `rocket`, `court`,
  `lab`, `ship`, `ballot`, `mountain` (fallback for anything else).
- `stories` — exactly 5 smaller stories, each with `headline` (under
  ~45 characters), `body` (under ~45 characters — it fits two short lines),
  `source` (real outlet), `scene` (as above).
- `briefs` — exactly 3 one-line items, each with `text` (under ~45
  characters — two short lines) and `source` (real outlet).
- `edition_date` stays `"6 December 2026"`. `paper` stays as is.

Rules for the content (the judge ranks on these first):

- Every story must be a real event that happened or was first reported on
  Sunday 6 December 2026 (UTC). Do not invent stories, and do not present
  an older story as today's news. Older events only as clearly labelled
  background.
- Every story names its real source on the page. The program prints
  `Source: <source> - 6 December 2026` under each story automatically.
- Keep headlines specific (named people, places, scores, figures), not
  generic. A story the judge cannot recall is fine; a story it knows to be
  false or from an earlier day is not.

## 2. Re-run and re-verify

```sh
node main.ts
```

It writes `/output/entry.png` (1024×1024). Then check the caps:

```sh
node -e "const fs=require('node:fs');const b=fs.readFileSync('/output/entry.png');console.log('bytes:',b.length,'limit: 1048576');console.log('dims:',b.readUInt32BE(16)+'x'+b.readUInt32BE(20));"
```

- Bytes must be ≤ 1,048,576 and dimensions exactly 1024×1024.
- Run `node main.ts` twice and compare sha256 hashes — they must match
  (deterministic output).
- Open the PNG and read every headline, caption and source line at full
  size. If any text is cut off or overflows its card, shorten that text in
  `news.json` and re-run.

## 3. Commit and hand to the finisher

```sh
git add news.json
git commit -m "Real news for Sunday 6 December 2026"
```

The finisher then bundles the session transcripts and submits the new
commit before the deadline (Sunday 6 December 2026, 16:35 WAT / 15:35 UTC).
