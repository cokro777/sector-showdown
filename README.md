[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![make.fun rank · cokro777/sector-showdown](https://make.fun/badge/token-radar-01/cokro777/sector-showdown/rank.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![make.fun reward · cokro777/sector-showdown](https://make.fun/badge/token-radar-01/cokro777/sector-showdown/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

# Sector Showdown — Token Launch Radar

A token launch radar that judges every pre-token protocol **against its own sector first**:
protocols are grouped by DefiLlama category, compared side by side inside the sector, and each
sector gets one marked winner — **TERBAIK DI SEKTOR** ("best in sector"). The dashboard leads with a
"Showdown of the Day" versus card, a prominent sector filter, and a *Pemenang per Sektor*
(Sector Winners) section over a light match-table board.

## Source and snapshot

- Source: DefiLlama `https://api.llama.fi/protocols`, sealed snapshot fetched
  **2026-11-14T01:18:33.201Z** (`as_of` 2026-11-14), read from `/input/snapshot.json` at run time.
- The snapshot holds 758 protocols (TVL ≥ $5M) with ten fields each and a 40-slug watchlist
  (floor $50M TVL). No other data source is used; the program needs no network.

## The board (exactly 200 rows)

1. Every watchlist slug is included (40/40).
2. The remaining 160 rows are the highest-TVL pre-token protocols (no `mcap_usd`, `gecko_id` or
   `symbol`) that pass the fill rules in `lib/model.ts`: not CEX, not a versioned name
   (trailing `V2` / `2.0` style marker), no whole word *wrapped / staked / staking* in the name,
   no exchange-name prefix, not in a wrapped/staked product category (Canonical Bridge,
   Liquid Staking, Liquid Restaking, Restaked BTC), not a single-chain Bitcoin bridge product,
   and not an asset-ticker name ending in a digit (USDT0-style).
3. Rows are ranked by implied value, ranks 1–200, values non-increasing with rank.
4. Every row carries an implied value, a launch-odds figure, its sector rank, a winner flag
   (exactly one winner per sector, 34 sectors), and a 6-step farm plan.

## The model

**Implied value** is a peer fit of the snapshot's own token-bearing protocols (128 peers with both
TVL and market cap): an OLS fit of `ln(market cap)` on `ln(TVL)`, applied to pre-token protocols.

**Terms are kept only if they pass two held-out tests** — walk-forward (fit on the oldest 70% of
peers by `listed_at`, score the newest 30%) and leave-one-out (refit without each peer, score it) —
measured as median absolute log error:

| Variant | Walk-forward | Leave-one-out |
|---|---|---|
| Global fit | 1.6730 | 1.2243 |
| Sector fit (all sectors) | 1.5722 | 1.2517 |
| Global + growth tilt | 1.5751 | 1.3362 |
| Sector + growth | 1.5751 | 1.3610 |

Decisions taken by the code at run time, not by hand:

- **Sector term — kept per sector.** A sector's own fit is used only for sectors whose peers it
  predicts better than the global fit on *both* tests. On this snapshot only **Dexs** passes
  (WF 1.2641 vs 1.7111; LOO 1.5979 vs 1.6642), so Dexs rows use the Dexs fit (20 rows) and every
  other sector uses the global fit. The dashboard prints which fit each row used.
- **Growth term — dropped.** The 7-day-change tilt (fitted coefficient −0.0371) fails
  leave-one-out, so it is not used; 7d change is still shown per row for the reader.
- **Launch odds** are the sector's tokenisation base rate in the snapshot — the share of that
  sector's protocols that already carry a token — Laplace-smoothed toward the global rate
  (weight 20). It is a base rate, not a launch prediction.
- **Sector winner** = the sector's #1 row by implied value (tie-break: slug order via the board
  sort). Winner criteria are therefore exactly the model's ranking inside the sector.

**Fit quality, honestly:** a median absolute log error of ~1.22 means a typical implied value is
within roughly a ×3.4 band of the peer-consistent value. These are peer-relative estimates with
wide error, stated as single numbers only because the board must rank; do not read them as precise.

**Farm plans** are generated per protocol from its own record: the action verb follows its
category (supply/borrow for Lending & CDP, swap/LP for Dexs, vault deposit for Risk Curators /
allocators, mint for RWA, bridge for Bridge, stake for staking, margin for Derivatives, …), the
capital tier follows its TVL ($50–$250), the hold period follows its age (30–60 days), and one step
quotes its actual 7-day TVL trend. Every step states a cost and a time.

## Reproduce

```sh
# Node 22.18+, no dependencies
mkdir -p out
MAKEFUN_OUTPUT_DIR=out node main.ts --input <path-to-snapshot.json>
# writes out/board.json, out/data.js, out/dashboard/, out/screenshots/, out/dossier.json
```

Open `out/dashboard/index.html` with `out/` as the web root (the page loads `../data.js`).
Re-running on the same snapshot reproduces `board.json` byte-for-byte: all sorts are
deterministic (slug tie-breaks) and no clock or randomness is used.

## How to read the board

- **Showdown of the Day** — the sector with the largest total implied value (Dexs on this
  snapshot), its top 3 head to head, winner badged.
- **Pemenang per Sektor** — every sector's winner card; click through to its detail.
- **The Board** — filter by sector (pills with counts), search by name/chain, sort by implied
  value, TVL, launch odds, 7d change or age. Click any row for its model breakdown, its sector
  versus bars, and its farm plan.
- **Already trading** — the snapshot's largest token-bearing protocols, shown only to prove they
  are kept off the ranked board.

## Limitations

- The snapshot has only ten fields: no revenue, users, audits, unlocks or team data, so the fit
  can only price TVL (and test growth/age signals). Age is shown but was not kept as a value term.
- Sector fits rest on few peers (7 sectors have ≥8 token peers; the smallest kept decision rests
  on 11 Dexs peers) and the Dexs slope (1.78) extrapolates aggressively — the board's #1,
  Bittensor dTAO at $1.37B implied on $376M TVL, is that extrapolation, flagged here rather than
  hidden. Treat top-of-board Dexs values as the model's least certain numbers.
- Launch odds are base rates from a single snapshot; most sectors' odds sit close to the global
  rate because of smoothing, so odds separate sectors weakly by design.
- Categories are DefiLlama's; a protocol's "sector" is only as good as that label, and
  `Uncategorised` protocols are grouped together even though they are not really peers.
- Farm plans are templates parameterised by each protocol's record — they cannot know a
  protocol's live points programme, eligibility rules or contract risks. Always verify in the
  protocol's own app.

## Known bugs

- 113 of the snapshot's 758 protocols carry no `listed_at`; their board rows show age "—" and
  their farm plans use the default 30-day hold. The value fit does not use age, so implied
  values are unaffected.
- The dashboard's versus bars in the detail view scale to the sector's largest implied value;
  in Dexs that bar is dominated by the #1 outlier, so #2 and #3 bars look near-empty even
  though their values are material. The numbers beside them are exact.

## What was not faked

- No protocol is named anywhere in the model code; no value is hard-coded per protocol; every
  number on the board is computed from the snapshot at run time by `main.ts` → `lib/model.ts`.
- The validation scores above are printed by the program itself on every run.
- Screenshots are real renders of the built dashboard (headless Chromium, 1280×900):
  `1-board.jpg` (board + hero + winners), `2-detail.jpg` (detail + farm plan + versus),
  `3-filtered.jpg` (Lending sector filter applied).
- `vendor/makefun-board.ts` is the kit's file, unmodified.

## Layout

```
main.ts                  entry point: snapshot in, board/dashboard/dossier out
lib/model.ts             selection, peer fit, held-out validation, odds, farm plans
vendor/makefun-board.ts  kit dossier builder (unmodified)
dashboard/               index.html, app.css, app.js (static, no network)
screenshots/             3 real renders
```
