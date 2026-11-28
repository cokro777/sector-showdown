[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![make.fun rank · cokro777/sector-showdown](https://make.fun/badge/token-radar-01/cokro777/sector-showdown/rank.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![make.fun reward · cokro777/sector-showdown](https://make.fun/badge/token-radar-01/cokro777/sector-showdown/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

# Sector Showdown — Token Launch Radar

A token launch radar that judges every pre-token protocol **against its own sector first**:
protocols are grouped by DefiLlama category, compared side by side inside the sector, and each
sector gets one marked winner — **TERBAIK DI SEKTOR** ("best in sector"). The dashboard leads with a
"Showdown of the Day" versus card, a prominent sector filter, and a *Pemenang per Sektor*
(Sector Winners) section over a light match-table board.

## At a glance

Every figure below is printed by the program on each run (see the build log and the dashboard's
own integrity strip — none of it is typed by hand):

| Fact | Value |
|---|---|
| Board rows | exactly 200 |
| Watchlist coverage | 40 / 40 slugs |
| Sectors / marked winners | 34 / 34 (one TERBAIK DI SEKTOR per sector) |
| Value fit | log-log OLS, ln(market cap) on ln(TVL), over 128 token peers |
| Held-out error (median abs log) — walk-forward | global 1.6730 · sector 1.5722 |
| Held-out error (median abs log) — leave-one-out | global 1.2243 · sector 1.2517 |
| Sector fit kept | Dexs only (20 rows; WF 1.2641 vs 1.7111, LOO 1.5979 vs 1.6642) — all other sectors use the global fit |
| Growth term | dropped (fitted coefficient −0.0371, failed leave-one-out) |
| Scenario range on every row | Bear / Bull = base × e^±(leave-one-out error of the fit that priced the row) |
| Rows capped by the honesty cap | 1 — Bittensor dTAO, base $1,196,665,953 at the Dexs peer cap ×3.1824 |
| Deterministic rebuild | re-running `main.ts` reproduces `board.json` byte-for-byte, sha256 `5b246fdec65f…` |
| Screenshots | `1-board.jpg` board + winners strip · `2-detail.jpg` Bittensor dTAO detail · `3-filtered.jpg` Risk Curators filter — the board's closest race (top two $90,185,322 vs $90,123,744) |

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
3. Rows are ranked by implied value (the base case), ranks 1–200, values non-increasing with rank.
4. Every row carries an implied value, a low–high scenario range around it, a launch-odds
   figure, its sector rank, a winner flag (exactly one winner per sector, 34 sectors), and a
   6-step farm plan.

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
  other sector uses the global fit. The dashboard prints which fit each row used (hero cards
  and every detail view).
- **Growth term — dropped.** The 7-day-change tilt (fitted coefficient −0.0371) fails
  leave-one-out, so it is not used; 7d change is still shown per row for the reader.
- **Launch odds** are the sector's tokenisation base rate in the snapshot — the share of that
  sector's protocols that already carry a token — Laplace-smoothed toward the global rate
  (weight 20). It is a base rate, not a launch prediction.
- **Sector winner** = the sector's #1 row by implied value (tie-break: slug order via the board
  sort). Winner criteria are therefore exactly the model's ranking inside the sector.

**Scenario ranges (v2).** A single point estimate hides how wide that error is, so every row now
carries a low–high range: the base case scaled by e^±e, where e is the held-out leave-one-out
median absolute log error of the exact fit variant that priced the row (1.2243 for global-fit
rows, 1.5979 for Dexs sector-fit rows). The board ranks by the base case; the range beside it is
the model's own measured error on peers it had not seen, printed on the board, the winner cards
and every detail view.

**The honesty cap (v2).** A fitted curve can extrapolate past anything the market has ever paid.
The base case is therefore winsorised at the richest market-cap/TVL multiple actually observed
among the peers behind the fit used — the sector's own peers for a sector fit, all 128 peers for
the global fit. On this snapshot the cap binds exactly once: the Dexs fit's raw curve priced
Bittensor dTAO at 3.66× its TVL ($1,374,603,073), above every Dexs peer (richest: THORChain DEX
at 3.1824×), so the board prints the capped $1,196,665,953 with a $242M–$5,915M scenario range,
and the detail view states plainly that the row is capped. The gate in `lib/model.ts`
(`boardIssue()`) refuses any board whose base multiple exceeds its peer cap or whose range does
not bracket its base case.

**Fit quality, honestly:** a median absolute log error of ~1.22 means a typical implied value is
within roughly a ×3.4 band of the peer-consistent value. These are peer-relative estimates with
wide error; the ranges above exist precisely so nobody has to read them as precise.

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
  snapshot), its top 3 head to head with scenario ranges, winner badged.
- **Winners strip** — directly under the hero, one scrollable line carries all 34 sector
  winners with their base implied values, so every sector verdict is on the first screen;
  each chip clicks through to that winner's detail.
- **The Board** — filter by sector (a dropdown with per-sector row counts), search by
  name/chain, sort by implied value, TVL, launch odds, 7d change or age. Every row shows its
  Bear / Base / Bull scenario columns with a per-row range bar. Click any row for its model
  breakdown (base, range, the held-out error behind the range, the peer multiple cap), its
  sector versus bars (log scale, values labelled at the bar ends), and its farm plan.
- **Pemenang per Sektor** — every sector's winner card with its Base · Bear · Bull figures;
  click through to its detail.
- **Model & integrity strip** (top of the page) — five generated boxes: coverage, the fit
  method, **Validation** (both held-out test scores, which terms were kept or dropped and
  why), **Scenarios & cap** (how ranges are derived, the honesty cap, how many rows it
  binds), and **Reproducibility & limits** (the snapshot source and date, the byte-identical
  rebuild note, and the model's headline limitation). Every figure in the strip is generated
  by the model run into `data.js`; none is typed into the page, so the strip and `board.json`
  cannot disagree (a coherence check samples 50 rows × 12 fields and all 34 sector aggregates
  against `board.json` and passes).
- **Already trading** — the snapshot's largest token-bearing protocols, shown only to prove they
  are kept off the ranked board.

## Limitations

- The snapshot has only ten fields: no revenue, users, audits, unlocks or team data, so the fit
  can only price TVL (and test growth/age signals). Age is shown but was not kept as a value term.
- Sector fits rest on few peers (7 sectors have ≥8 token peers; the smallest kept decision rests
  on 11 Dexs peers) and the Dexs slope (1.78) extrapolates aggressively. In v1 that extrapolation
  stood as printed ($1.37B for Bittensor dTAO on $376M TVL); v2 mitigates it two ways — the base
  case is capped at the richest observed Dexs peer multiple (3.1824×, giving $1.197B) and the row
  carries the widest scenario range on the board ($242M–$5,915M) — but a cap is a guardrail, not
  knowledge: treat top-of-board Dexs values as the model's least certain numbers.
- The global peer cap (×400.2) is set by a single outlier peer (Rain: $2.65B market cap on
  $6.6M TVL), so for global-fit rows the cap almost never binds; their discipline comes from
  the fit itself and their ×3.4 scenario ranges. The cap's real work is on sector fits, whose
  peer sets are small enough for the richest observed multiple to mean something.
- Scenario ranges are symmetric in log space by construction (base × e^±e); real valuation
  error is not obligated to be symmetric, and the range is a fit-error band, not a confidence
  interval with a stated coverage probability.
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
- The dashboard's versus bars in the detail view use a log scale (three decades below the
  sector max, values labelled at the bar ends, axis note printed above the bars), because on
  a linear scale the Dexs #1 outlier — even after capping — would leave the #2 and #3 bars
  near-empty. The trade-off: bar lengths now compare orders of magnitude, not ratios, so a
  bar half as long is roughly a thirtieth of the value, not half of it. The labelled values
  are exact.

## What was not faked

- No protocol is named anywhere in the model code; no value is hard-coded per protocol; every
  number on the board is computed from the snapshot at run time by `main.ts` → `lib/model.ts`.
- The validation scores above are printed by the program itself on every run.
- Screenshots are real renders of the built dashboard (headless Chromium, 1280×900):
  `1-board.jpg` (integrity strip + hero versus + the all-34-winners strip + one-line
  sector/search/sort controls + the top of the board with Bear / Base / Bull scenario columns
  and a per-row range bar — 16 board rows fully visible),
  `2-detail.jpg` (Bittensor dTAO detail: Bear / Base / Bull scenarios, cap note, log-scale
  versus bars with end labels, farm plan, and a peer table — the protocol against its
  sector's top peers by TVL),
  `3-filtered.jpg` (Risk Curators sector filter applied — all 31 rows; the closest race on
  the board, Sentora Curator $90,185,322 vs Steakhouse Financial $90,123,744, a 1.001× gap).
  The dashboard itself is unchanged in substance since v2 — same generated `data.js`, same
  board bytes; v3 presented it denser (a sector dropdown replaces 34 filter pills) and v4
  adds the winners strip, splits the integrity strip into labelled Validation /
  Reproducibility & limits boxes, and puts the detail versus bars on a log scale.
- `vendor/makefun-board.ts` is the kit's file, unmodified.

## Layout

```
main.ts                  entry point: snapshot in, board/dashboard/dossier out
lib/model.ts             selection, peer fit, held-out validation, odds, farm plans
vendor/makefun-board.ts  kit dossier builder (unmodified)
dashboard/               index.html, app.css, app.js (static, no network)
screenshots/             3 real renders
```
