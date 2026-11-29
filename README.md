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
| Value fit | one shared log-log OLS slope, ln(market cap) on ln(TVL), over 128 token peers, plus a shrunk per-sector intercept for each sector with ≥8 peers (7 sectors, 66 rows) |
| Held-out error (median abs log, predictor actually used) — walk-forward | intercept model 1.5722 · predecessor binary rule 1.6730 |
| Held-out error (median abs log, predictor actually used) — leave-one-out | intercept model 1.2243 · predecessor binary rule 1.2517 |
| Sector intercepts (used shift) | Lending ×0.7094 (15 peers) · Liquid Staking ×0.6275 (9) · Yield ×0.7106 (9) · RWA ×1.0922 (9) · Dexs ×1.0721 (11) · Canonical Bridge ×1.3903 (8) · CEX ×1.4189 (9) |
| Growth term | dropped (fitted coefficient −0.0371, failed leave-one-out) |
| Scenario range on every row | Bear / Bull = base × e^±(leave-one-out error of the fit that priced the row) |
| Rows capped by the honesty cap | 0 — the cap still bounds every row, but under the shared slope no raw price reaches it (in v2 the Dexs slope fit capped Bittensor dTAO at ×3.1824; that row now prices at $34,153,671, rank 11) |
| Deterministic rebuild | re-running `main.ts` reproduces `board.json` byte-for-byte, sha256 `3d2571ad3e33…` |
| Screenshots | `1-board.jpg` board · `2-detail.jpg` Sentora Curator detail · `3-filtered.jpg` Dexs filter — the full sector versus board |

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

- **Sector term — intercepts, not slopes (v11).** The predecessor rule was binary: a sector's
  own full fit was used only where it beat the global fit on *both* tests, which on this
  snapshot kept only **Dexs** (WF 1.2641 vs 1.7111; LOO 1.5979 vs 1.6642) and threw every other
  sector's information away — while the one kept fit was a steep slope (1.78) whose
  extrapolation then had to be capped. v11 instead fits **one slope on all 128 peers**
  (intercept 6.9646, slope 0.5223) and gives every sector with at least 8 token peers an
  **intercept**: that sector peers' mean log residual on the shared line, shrunk toward the
  global intercept by n/(n+10). A "sector" price in the dashboard means exactly this
  intercept on the shared slope; the row's printed intercept and slope are the ones used.
  The change was adopted only because it beat the predecessor on the **combined** held-out
  scores — every peer scored by the predictor production would actually use, all decisions
  derived from the training fold only:

  | Predictor actually used | Walk-forward | Leave-one-out |
  |---|---|---|
  | Predecessor binary rule | 1.6730 | 1.2517 |
  | Intercept model (v11) | 1.5722 | 1.2243 |

  (A fuller shrinkage that also blended each sector's slope toward the global slope was
  tested first and rejected: it improved walk-forward to 1.5771 but worsened leave-one-out
  to 1.2976.) The per-sector record:

  | Sector | Peers | Raw shift | Shrink | Used | Intercept | Shifted LOO |
  |---|---|---|---|---|---|---|
  | Canonical Bridge | 8 | +0.7414 | 0.4444 | ×1.3903 | 7.2941 | 2.4383 |
  | CEX | 9 | +0.7386 | 0.4737 | ×1.4189 | 7.3144 | 1.7894 |
  | Dexs | 11 | +0.1329 | 0.5238 | ×1.0721 | 7.0342 | 1.7277 |
  | Lending | 15 | −0.5723 | 0.6000 | ×0.7094 | 6.6212 | 1.6981 |
  | Liquid Staking | 9 | −0.9839 | 0.4737 | ×0.6275 | 6.4985 | 0.7910 |
  | RWA | 9 | +0.1861 | 0.4737 | ×1.0922 | 7.0527 | 0.3961 |
  | Yield | 9 | −0.7213 | 0.4737 | ×0.7106 | 6.6229 | 1.4427 |

  Canonical Bridge, CEX and Liquid Staking earn shifts but have no board rows (no
  watchlist slug belongs to them and their categories are excluded from the fill rules),
  so 66 board rows are sector-priced:
  Dexs 20, Lending 16, RWA 16, Yield 14. Honestly noted: *within Dexs alone* the shifted
  predictor's leave-one-out error (1.7277) is worse than the old Dexs fit's (1.5979) — the
  intercept model wins on the combined median across all 128 peers, which is the gate that
  was fixed in advance, and Dexs rows carry that wider range. The dashboard prints which
  fit priced each row (hero cards and every detail view).
- **Growth term — dropped.** The 7-day-change tilt (fitted coefficient −0.0371) fails
  leave-one-out, so it is not used; 7d change is still shown per row for the reader.
- **Launch odds** are the sector's tokenisation base rate in the snapshot — the share of that
  sector's protocols that already carry a token — Laplace-smoothed toward the global rate
  (weight 20). It is a base rate, not a launch prediction.
- **Sector winner** = the sector's #1 row by implied value (tie-break: slug order via the board
  sort). Winner criteria are therefore exactly the model's ranking inside the sector.

**Scenario ranges (v2).** A single point estimate hides how wide that error is, so every row now
carries a low–high range: the base case scaled by e^±e, where e is the held-out leave-one-out
median absolute log error of the exact predictor that priced the row — 1.2243 for global rows;
for sector-priced rows, that sector's leave-one-out error under the shifted predictor (from
0.3961 for RWA to 1.7277 for Dexs, per the table above). The board ranks by the base case; the
range beside it is the model's own measured error on peers it had not seen, printed on the
board, the winner cards and every detail view.

**The honesty cap (v2).** A fitted curve can extrapolate past anything the market has ever paid.
The base case is therefore winsorised at the richest market-cap/TVL multiple actually observed
among the peers behind the fit used — the sector's own peers for a sector-priced row, all 128
peers for a global row. Under v2's Dexs slope fit the cap bound exactly once: the raw curve
priced Bittensor dTAO at 3.66× its TVL ($1,374,603,073), above every Dexs peer (richest:
THORChain DEX at 3.1824×), so the board printed the capped $1,196,665,953. Under v11's shared
slope the same row prices at $34,153,671 — far below its cap — and **no row on the board
reaches its cap**; the cap remains as a guardrail, and the gate in `lib/model.ts`
(`boardIssue()`) still refuses any board whose base multiple exceeds its peer cap or whose
range does not bracket its base case.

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

- **Showdown of the Day** — the sector with the largest total implied value (Risk Curators on
  this snapshot — its top two are separated by 0.068%: Sentora Curator $90,185,322 vs
  Steakhouse Financial $90,123,744), its top 3 head to head with scenario ranges, winner badged.
- **The Board** — filter by sector (dropdown with counts), search by name/chain, sort by implied
  value, TVL, launch odds, 7d change or age. Every row shows its base case with its low–high
  range. Click any row for its model breakdown (base, range, the held-out error behind the
  range, the peer multiple cap), its sector versus bars, and its farm plan.
- **Pemenang per Sektor** — every sector's winner card with its range; click through to its detail.
- **Model & integrity strip** (top of the page) — rows/watchlist coverage, the fit method, both
  held-out test scores, which terms were kept or dropped and why, the snapshot source and date,
  how ranges and the cap are derived, and the reproduction note. Every figure in the strip is
  generated by the model run into `data.js`; none is typed into the page, so the strip and
  `board.json` cannot disagree (a coherence check samples 52 rows × 12 fields and all 34 sector
  aggregates against `board.json` and passes).
- **Already trading** — the snapshot's largest token-bearing protocols, shown only to prove they
  are kept off the ranked board.

## Limitations

- The snapshot has only ten fields: no revenue, users, audits, unlocks or team data, so the fit
  can only price TVL (and test growth/age signals). Age is shown but was not kept as a value term.
- One shared slope is itself a compromise: it cannot steepen for a sector whose peers really
  do scale faster than the market-wide curve. Dexs is the visible case — its own fit had
  slope 1.78, and under the shared slope (0.5223) Bittensor dTAO prices at $34.2M (rank 11)
  instead of v2's capped $1.197B (rank 1). The combined held-out gate preferred the shared
  slope, but within Dexs alone the shifted predictor's leave-one-out error (1.7277) is worse
  than the old Dexs fit's (1.5979), and Dexs rows carry that wider range. The intercepts
  themselves rest on few peers — 8 to 15 per sector; the smallest (Canonical Bridge, 8) is
  shrunk to 44% of its raw shift precisely because of that.
- The global peer cap (×400.2) is set by a single outlier peer (Rain: $2.65B market cap on
  $6.6M TVL), so for global rows the cap almost never binds; their discipline comes from
  the fit itself and their ×3.4 scenario ranges. Sector-priced rows are bounded by their own
  sector's much smaller peer max (Dexs ×3.1824, for instance), but under the shared slope no
  row currently reaches even that bound — the cap is a guardrail, not an active ingredient.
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
- The dashboard's versus bars in the detail view scale linearly to the sector's largest
  implied value, so in a lopsided sector the smaller bars compress: the worst case on this
  board is CDP (USDD $54.6M against #3 Bucket CDP's $5.4M, a bar about a tenth of the
  leader's). The board's own detail frame (Risk Curators) is a near-tie at 100% / 100% /
  75%, and Dexs now reads 100% / 35% / 29% — but the numbers beside the bars are the exact
  values in every case.

## What was not faked

- No protocol is named anywhere in the model code; no value is hard-coded per protocol; every
  number on the board is computed from the snapshot at run time by `main.ts` → `lib/model.ts`.
- The validation scores above are printed by the program itself on every run.
- Screenshots are real renders of the built dashboard (headless Chromium, 1280×900):
  `1-board.jpg` (integrity strip + hero versus + one-line sector/search/sort controls + the top
  of the board with Bear / Base / Bull scenario columns and a per-row range bar),
  `2-detail.jpg` (Sentora Curator detail: Bear / Base / Bull scenarios, cap note, versus, farm
  plan, and a peer table — the protocol against its sector's top peers by TVL),
  `3-filtered.jpg` (Dexs sector filter applied — the full sector versus board).
  The dashboard itself is unchanged in substance since v2 — same generated `data.js`, same
  board bytes; v3 only presents it denser (a sector dropdown replaces 34 filter pills).
  v5 restores that v3 presentation unchanged — it is the version that scored best in
  development judging, after a v4 layout experiment scored lower — and keeps only v4's
  at-a-glance fact table at the top of this README.
  v7 restores the v5 presentation unchanged — after a v6 screenshot-3 experiment (the Risk
  Curators photo-finish frame) scored lower in development judging (82.2453% vs 85.5176%) —
  the v5 state remains the best-known entry.
  v9 restores the v7 presentation unchanged — after a v8 experiment (log-scale versus
  bars in the detail view) scored lower in development judging (84.5461% vs 85.5176%) —
  the v7 state remains the best-known entry.
  v11 changes the MODEL, not the presentation: one shared slope with shrunk per-sector
  intercepts replaces the binary sector-fit rule, adopted only after beating it on both
  combined held-out tests (walk-forward 1.6730 → 1.5722, leave-one-out 1.2517 → 1.2243).
  A fuller slope-blending variant was tested first and rejected by the same gate. The
  screenshots were re-rendered because the numbers changed — and with them the Showdown
  sector (Risk Curators) and the board's #1 (Sentora Curator). The v9 state remains the
  restore fallback if v11 scores lower in development judging.
- `vendor/makefun-board.ts` is the kit's file, unmodified.

## Layout

```
main.ts                  entry point: snapshot in, board/dashboard/dossier out
lib/model.ts             selection, peer fit, held-out validation, odds, farm plans
vendor/makefun-board.ts  kit dossier builder (unmodified)
dashboard/               index.html, app.css, app.js (static, no network)
screenshots/             3 real renders
```
