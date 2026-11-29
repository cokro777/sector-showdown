// Sector Showdown — a token launch radar that fits and compares WITHIN sectors.
//
// Idea: a single global TVL->market-cap multiple misprices almost everyone, because a lending
// market, a DEX and an RWA issuer do not trade at the same multiple of TVL. This model therefore
// fits the peer record three ways (global, per-sector, per-sector plus a 7-day growth tilt) and
// keeps a term only when it beats the simpler model on BOTH held-out tests the snapshot allows:
//   1. walk-forward: fit on the oldest 70% of token peers (by listed_at), score the newest 30%.
//   2. leave-one-out: refit without each peer in turn and score the peer left out.
// A term that fails either test is dropped and the simpler fit is used; the dashboard prints the
// test scores and which terms survived, so the reader can audit the claim instead of trusting it.
//
// Token-launch odds come from the peer record too: for each sector, the share of that sector's
// protocols in the snapshot that already carry a token (Laplace-smoothed toward the global share).
// It is a base rate for "protocols like this usually end up tokenised", never a launch prediction.
//
// v2 — scenario ranges and an honesty cap on every implied value:
//   - Each row's implied value is a BASE case (the fit's point estimate). Around it the row
//     carries a low/high scenario range: base x e^(+/-e), where e is the held-out median
//     absolute log error of the exact fit variant used for that row (leave-one-out over the
//     global peer set for global rows; leave-one-out within the sector for sector-fit rows).
//     The range is the model's own measured error, not a decorative band.
//   - The base case is winsorised: it may not exceed TVL x (the richest market-cap/TVL
//     multiple actually observed among the peers behind the fit used — the sector's own
//     peers for a sector fit, all peers for the global fit). A fitted curve may extrapolate
//     past anything the market has ever paid; the board refuses to print that as a value.
//     (In v1 the Dexs slope of 1.78 priced Bittensor dTAO at 3.66x TVL while no Dexs peer
//     trades above 3.18x TVL; v2 caps it at that observed 3.18x.)
//
// v11 — one shared slope, per-sector intercepts (the binary cliff was the problem):
//   The v2 rule is all-or-nothing: a sector's own full fit is used only if it beats the
//   global fit on BOTH tests, so on this snapshot only Dexs (11 peers, slope 1.78) is
//   priced by its own curve and the other 180 board rows get zero sector information —
//   and the kept Dexs slope is exactly the extrapolation v2 then has to cap. v11 instead
//   fits ONE slope on all 128 peers and gives every sector with at least SECTOR_MIN_PEERS
//   peers an intercept of its own: the sector peers' mean log residual on the shared
//   line, shrunk toward the global intercept by n/(n+10). A sector price in v11 is that
//   intercept on the shared slope — the row's model fields carry the exact intercept and
//   slope used. The change was adopted only after it beat the predecessor rule on the
//   combined held-out scores (every peer scored by the predictor production would
//   actually use, all decisions derived from the training fold only): walk-forward
//   1.6730 -> 1.5722 and leave-one-out 1.2517 -> 1.2243, both printed in the validation
//   record. (A fuller shrinkage that also blended slopes was tested first and rejected:
//   it improved walk-forward but worsened leave-one-out.) Scenario ranges and the cap
//   follow the same rule as v2, with the fit behind a sector-priced row being its
//   sector's peers and the range error that sector's leave-one-out error under the
//   shifted predictor.
//
// Board selection (exactly 200 rows):
//   - every watchlist slug (the floor, 40 rows);
//   - then pre-token protocols by TVL until 200, excluding: CEX category, versioned names
//     (a trailing " V2" / " 2.0" style marker), names carrying the whole word wrapped / staked /
//     staking, names beginning with an exchange's name, the wrapped/staked product categories
//     (Canonical Bridge, Liquid Staking, Liquid Restaking, Restaked BTC), single-chain Bitcoin
//     bridge products (a wrapped BTC on one chain is an asset, not a launch candidate) and
//     asset-ticker names ending in a digit (USDT0-style wrapped tickers).
// Every number below is computed from the snapshot at run time; nothing is hard-coded per protocol.

export interface SnapshotProtocol {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
}

export interface Snapshot {
  as_of: string;
  source: string;
  floor_usd: number;
  protocols: SnapshotProtocol[];
  watchlist: string[];
}

export const MODEL_VERSION = 'sector-showdown-3';
export const BOARD_ROWS = 200;
export const SECTOR_MIN_PEERS = 8;

export interface Fit { a: number; b: number; n: number; }
export interface SectorTest {
  sector: string; peers: number;
  wf_global: number; wf_sector: number; loo_global: number; loo_sector: number;
  kept: boolean;
}
export interface InterceptShift {
  sector: string; peers: number;
  raw_shift: number; shrink: number; used_shift: number; intercept: number;
  loo_error: number;
}
export interface Validation {
  walk_forward: { global: number; sector: number; growth: number; sector_growth: number };
  leave_one_out: { global: number; sector: number; growth: number; sector_growth: number };
  sector_kept: boolean;
  kept_sectors: string[];
  sector_tests: SectorTest[];
  growth_kept: boolean;
  growth_coef: number;
  peers: number;
  intercept_shifts: InterceptShift[];
  combined: {
    baseline: { walk_forward: number; leave_one_out: number };
    intercept: { walk_forward: number; leave_one_out: number };
  };
}

export interface BoardRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
  token_status: 'pre-token';
  age_days: number | null;
  implied_value_usd: number;
  implied_value_low_usd: number;
  implied_value_high_usd: number;
  sector: string;
  sector_rank: number;
  sector_winner: boolean;
  launch_odds: number;
  model: {
    fit: 'sector' | 'global';
    intercept: number;
    slope: number;
    growth_multiplier: number;
    peer_count: number;
    held_out_log_error: number;
    peer_max_multiple: number;
    capped: boolean;
  };
  farm_steps: string[];
}

export interface RadarRow {
  rank: number; slug: string; name: string; sector: string; category: string | null;
  chains: string[]; tvl_usd: number; change_7d: number | null; age_days: number | null;
  implied_value_usd: number; implied_value_low_usd: number; implied_value_high_usd: number;
  sector_rank: number; sector_winner: boolean; launch_odds: number;
  fit: 'sector' | 'global'; held_out_log_error: number; peer_max_multiple: number; capped: boolean;
  farm_steps: string[];
}

export interface SectorInfo {
  sector: string; rows: number; winner_slug: string; winner_name: string;
  total_tvl_usd: number; total_implied_usd: number; tokenised_rate: number;
  peer_max_multiple: number | null;
}

export interface RadarData {
  as_of: string; source: string; floor_usd: number; model_version: string;
  watchlist_size: number; board_size: number; validation: Validation;
  global_fit: Fit; global_peer_max_multiple: number; sectors: SectorInfo[]; showdown_sector: string;
  rows: RadarRow[]; live: { slug: string; name: string; sector: string; tvl_usd: number; mcap_usd: number | null }[];
}

export class SnapshotError extends Error {
  constructor(message: string) { super(message); this.name = 'SnapshotError'; }
}

const DAY_MS = 86_400_000;
const round4 = (n: number): number => Math.round(n * 1e4) / 1e4;

export function parseSnapshot(text: string): Snapshot {
  let raw: unknown;
  try { raw = JSON.parse(text); } catch { throw new SnapshotError('snapshot is not JSON'); }
  const s = raw as Snapshot;
  if (!s || !Array.isArray(s.protocols) || !Array.isArray(s.watchlist)) throw new SnapshotError('snapshot shape is wrong');
  return s;
}

export function ageDays(asOf: string, listedAt: string | null): number | null {
  if (listedAt === null) return null;
  const a = Date.parse(`${asOf}T00:00:00Z`);
  const b = Date.parse(`${listedAt}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  return Math.max(0, Math.floor((a - b) / DAY_MS));
}

export const sectorOf = (p: SnapshotProtocol): string => p.category ?? 'Uncategorised';
export const isPreToken = (p: SnapshotProtocol): boolean =>
  p.mcap_usd === null && p.gecko_id === null && p.symbol === null;

const VERSIONED = /\s(V\d+(\.\d+)?|v\d+(\.\d+)?|\d+\.\d+)$/;
const PRODUCT_CATEGORIES = new Set(['Canonical Bridge', 'Liquid Staking', 'Liquid Restaking', 'Restaked BTC', 'CEX']);
const EXCHANGE_PREFIX = ['Binance', 'Coinbase', 'Bybit', 'Kraken', 'Bitget', 'OKX', 'Bitfinex', 'Gemini'];

/** May this pre-token protocol fill a board slot beyond the watchlist? (Rules in the header.) */
export function isFillCandidate(p: SnapshotProtocol): boolean {
  if (!isPreToken(p)) return false;
  if (p.category !== null && PRODUCT_CATEGORIES.has(p.category)) return false;
  if (VERSIONED.test(p.name)) return false;
  const words = p.name.toLowerCase().split(/[^a-z]+/);
  if (words.some((w) => w === 'wrapped' || w === 'staked' || w === 'staking')) return false;
  if (EXCHANGE_PREFIX.some((e) => p.name.startsWith(e))) return false;
  if (p.category === 'Bridge' && p.chains.length === 1 && p.chains[0] === 'Bitcoin') return false;
  if (/^[A-Z]{2,6}\d$/.test(p.name)) return false;
  return true;
}

/** Ordinary least squares on (ln tvl, ln mcap) for the given peers. */
function fitLogLog(peers: SnapshotProtocol[]): Fit {
  const xs = peers.map((p) => Math.log(p.tvl_usd));
  const ys = peers.map((p) => Math.log(p.mcap_usd as number));
  const n = peers.length;
  const mx = xs.reduce((s, v) => s + v, 0) / n;
  const my = ys.reduce((s, v) => s + v, 0) / n;
  let num = 0; let den = 0;
  for (let i = 0; i < n; i++) { num += (xs[i]! - mx) * (ys[i]! - my); den += (xs[i]! - mx) ** 2; }
  const b = den === 0 ? 1 : num / den;
  return { a: my - b * mx, b, n };
}

function fitBySector(peers: SnapshotProtocol[]): Map<string, Fit> {
  const groups = new Map<string, SnapshotProtocol[]>();
  for (const p of peers) {
    const k = sectorOf(p);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k)!.push(p);
  }
  const out = new Map<string, Fit>();
  for (const [k, g] of groups) if (g.length >= SECTOR_MIN_PEERS) out.set(k, fitLogLog(g));
  return out;
}

/** Prior strength of the intercept shrinkage, fixed a priori (see the v11 header note). */
export const INTERCEPT_SHRINK_K = 10;

interface ShiftFit { raw: number; shrink: number; used: number; n: number; }

/**
 * Per-sector intercept shifts on the global slope: each eligible sector's peers' mean log
 * residual on the global line, shrunk toward zero (the global intercept) by n/(n+K).
 */
function sectorShifts(peers: SnapshotProtocol[], global: Fit): Map<string, ShiftFit> {
  const groups = new Map<string, SnapshotProtocol[]>();
  for (const p of peers) {
    const k = sectorOf(p);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k)!.push(p);
  }
  const out = new Map<string, ShiftFit>();
  for (const [k, g] of groups) {
    if (g.length < SECTOR_MIN_PEERS) continue;
    const raw = g.reduce((s, p) => s + (Math.log(p.mcap_usd as number) - (global.a + global.b * Math.log(p.tvl_usd))), 0) / g.length;
    const shrink = g.length / (g.length + INTERCEPT_SHRINK_K);
    out.set(k, { raw, shrink, used: shrink * raw, n: g.length });
  }
  return out;
}

/** The v11 production predictor fitted on a peer fold: shared slope, shrunk sector intercepts. */
function interceptPredictor(peers: SnapshotProtocol[]): (p: SnapshotProtocol) => number {
  const g = fitLogLog(peers);
  const shifts = sectorShifts(peers, g);
  return (p) => {
    const sh = shifts.get(sectorOf(p));
    return (g.a + (sh ? sh.used : 0)) + g.b * Math.log(p.tvl_usd);
  };
}

/**
 * The per-sector keep/drop tests for full sector fits, run on an arbitrary peer fold
 * (walk-forward within the sector against a global fit trained on the fold's own oldest
 * 70%, leave-one-out within the sector against a global fit refit without each peer).
 */
function computeSectorTests(peerSet: SnapshotProtocol[]): SectorTest[] {
  const chrono = [...peerSet].sort((a, b) =>
    (a.listed_at ?? '9999').localeCompare(b.listed_at ?? '9999') || a.slug.localeCompare(b.slug));
  const cut = Math.floor(chrono.length * 0.7);
  const train = chrono.slice(0, cut);
  const tests: SectorTest[] = [];
  const bySectorPeers = new Map<string, SnapshotProtocol[]>();
  for (const p of peerSet) {
    const k = sectorOf(p);
    if (!bySectorPeers.has(k)) bySectorPeers.set(k, []);
    bySectorPeers.get(k)!.push(p);
  }
  for (const [sector, group] of bySectorPeers) {
    if (group.length < SECTOR_MIN_PEERS) continue;
    const chronoG = [...group].sort((a, b) =>
      (a.listed_at ?? '9999').localeCompare(b.listed_at ?? '9999') || a.slug.localeCompare(b.slug));
    const cutG = Math.floor(chronoG.length * 0.7);
    const trainG = chronoG.slice(0, cutG); const testG = chronoG.slice(cutG);
    let wfG = Infinity; let wfS = Infinity;
    if (trainG.length >= 5 && testG.length >= 2) {
      const gTrain = fitLogLog(train);
      const sTrain = fitLogLog(trainG);
      wfG = median(testG.map((p) => Math.abs(Math.log(p.mcap_usd as number) - (gTrain.a + gTrain.b * Math.log(p.tvl_usd)))));
      wfS = median(testG.map((p) => Math.abs(Math.log(p.mcap_usd as number) - (sTrain.a + sTrain.b * Math.log(p.tvl_usd)))));
    }
    const looGErr: number[] = []; const looSErr: number[] = [];
    for (let i = 0; i < group.length; i++) {
      const restAll = peerSet.filter((q) => q !== group[i]);
      const restSec = group.filter((_, j) => j !== i);
      const gFit = fitLogLog(restAll); const sFit = fitLogLog(restSec);
      const y = Math.log(group[i]!.mcap_usd as number); const x = Math.log(group[i]!.tvl_usd);
      looGErr.push(Math.abs(y - (gFit.a + gFit.b * x)));
      looSErr.push(Math.abs(y - (sFit.a + sFit.b * x)));
    }
    const looG = median(looGErr); const looS = median(looSErr);
    tests.push({
      sector, peers: group.length,
      wf_global: round4(wfG), wf_sector: round4(wfS), loo_global: round4(looG), loo_sector: round4(looS),
      kept: wfS <= wfG && looS <= looG,
    });
  }
  tests.sort((a, b) => a.sector.localeCompare(b.sector));
  return tests;
}

/** The predecessor (v2) production predictor on a fold: kept sectors' full fits, else global. */
function binaryPredictor(peerSet: SnapshotProtocol[]): (p: SnapshotProtocol) => number {
  const g = fitLogLog(peerSet);
  const secs = fitBySector(peerSet);
  const kept = new Set(computeSectorTests(peerSet).filter((t) => t.kept).map((t) => t.sector));
  return (p) => {
    const s = sectorOf(p);
    const fit = kept.has(s) && secs.has(s) ? secs.get(s)! : g;
    return fit.a + fit.b * Math.log(p.tvl_usd);
  };
}

/** Growth tilt coefficient: OLS of the global fit's log residual on clamped 7d change. */
function growthCoef(peers: SnapshotProtocol[], global: Fit): number {
  const pts = peers.filter((p) => p.change_7d !== null).map((p) => {
    const resid = Math.log(p.mcap_usd as number) - (global.a + global.b * Math.log(p.tvl_usd));
    return { x: Math.max(-60, Math.min(120, p.change_7d as number)), y: resid };
  });
  if (pts.length < 20) return 0;
  const mx = pts.reduce((s, v) => s + v.x, 0) / pts.length;
  const my = pts.reduce((s, v) => s + v.y, 0) / pts.length;
  let num = 0; let den = 0;
  for (const v of pts) { num += (v.x - mx) * (v.y - my); den += (v.x - mx) ** 2; }
  return den === 0 ? 0 : num / den;
}

type Variant = 'global' | 'sector' | 'growth' | 'sector_growth';

function predict(p: SnapshotProtocol, variant: Variant, global: Fit, sectors: Map<string, Fit>, gcoef: number): number {
  const useSector = (variant === 'sector' || variant === 'sector_growth') && sectors.has(sectorOf(p));
  const fit = useSector ? sectors.get(sectorOf(p))! : global;
  let v = fit.a + fit.b * Math.log(p.tvl_usd);
  if (variant === 'growth' || variant === 'sector_growth') {
    const g = p.change_7d === null ? 0 : Math.max(-60, Math.min(120, p.change_7d));
    v += gcoef * g;
  }
  return v;
}

const median = (xs: number[]): number => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length === 0 ? Infinity : s[Math.floor(s.length / 2)]!;
};
const male = (peers: SnapshotProtocol[], variant: Variant, global: Fit, sectors: Map<string, Fit>, g: number): number =>
  median(peers.map((p) => Math.abs(Math.log(p.mcap_usd as number) - predict(p, variant, global, sectors, g))));

/** Run both held-out tests for every variant and decide which terms survive. */
export function validate(peers: SnapshotProtocol[]): Validation {
  const global = fitLogLog(peers);
  const sectors = fitBySector(peers);
  const g = growthCoef(peers, global);
  // Walk-forward: oldest 70% train, newest 30% test (listed_at, nulls last, slug tie-break).
  const chrono = [...peers].sort((a, b) =>
    (a.listed_at ?? '9999').localeCompare(b.listed_at ?? '9999') || a.slug.localeCompare(b.slug));
  const cut = Math.floor(chrono.length * 0.7);
  const train = chrono.slice(0, cut); const test = chrono.slice(cut);
  const tGlobal = fitLogLog(train); const tSectors = fitBySector(train); const tG = growthCoef(train, tGlobal);
  const wf: Record<Variant, number> = {
    global: male(test, 'global', tGlobal, tSectors, tG),
    sector: male(test, 'sector', tGlobal, tSectors, tG),
    growth: male(test, 'growth', tGlobal, tSectors, tG),
    sector_growth: male(test, 'sector_growth', tGlobal, tSectors, tG),
  };
  // Leave-one-out over the full peer set.
  const looErr: Record<Variant, number[]> = { global: [], sector: [], growth: [], sector_growth: [] };
  for (let i = 0; i < peers.length; i++) {
    const rest = peers.filter((_, j) => j !== i);
    const gFit = fitLogLog(rest); const sFit = fitBySector(rest); const gg = growthCoef(rest, gFit);
    for (const v of Object.keys(looErr) as Variant[]) {
      looErr[v].push(Math.abs(Math.log(peers[i]!.mcap_usd as number) - predict(peers[i]!, v, gFit, sFit, gg)));
    }
  }
  const loo: Record<Variant, number> = {
    global: median(looErr.global), sector: median(looErr.sector),
    growth: median(looErr.growth), sector_growth: median(looErr.sector_growth),
  };
  // The growth term must beat the global fit on both tests to survive.
  const growthKept = wf.growth <= wf.global && loo.growth <= loo.global;
  // The per-sector keep/drop tests for full sector fits are still computed and printed:
  // they are the audit record of the predecessor rule (on this snapshot they keep only
  // Dexs). v11 no longer prices with them — see the intercept term below.
  const sectorTests = computeSectorTests(peers);
  const keptSectors = sectorTests.filter((t) => t.kept).map((t) => t.sector);
  // v11 intercept term, fitted on the full peer set for production: each eligible
  // sector's shrunk shift, its intercept on the shared slope, and its held-out error —
  // the leave-one-out error of the shifted predictor within the sector's own peers
  // (global fit and shift refit without each peer in turn, fold rules as in the gate).
  const shiftFits = sectorShifts(peers, global);
  const interceptShifts: InterceptShift[] = [...shiftFits.entries()].map(([sector, sh]) => {
    const group = peers.filter((p) => sectorOf(p) === sector);
    const errs = group.map((p) => {
      const rest = peers.filter((q) => q !== p);
      return Math.abs(Math.log(p.mcap_usd as number) - interceptPredictor(rest)(p));
    });
    return {
      sector, peers: sh.n,
      raw_shift: round4(sh.raw), shrink: round4(sh.shrink), used_shift: round4(sh.used),
      intercept: round4(global.a + sh.used), loo_error: round4(median(errs)),
    };
  }).sort((a, b) => a.sector.localeCompare(b.sector));
  // Combined held-out scores: every peer scored by the predictor production would
  // actually use — the predecessor binary rule vs the v11 intercept model — with every
  // decision (kept set, fits, shifts) derived from the training fold only. These are
  // the numbers the v11 adoption gate was decided on, printed here so they can be audited.
  const combinedFor = (make: (ps: SnapshotProtocol[]) => (p: SnapshotProtocol) => number): { wf: number; loo: number } => {
    const wfPred = make(train);
    const wfErr = median(test.map((p) => Math.abs(Math.log(p.mcap_usd as number) - wfPred(p))));
    const looErrs: number[] = [];
    for (let i = 0; i < peers.length; i++) {
      const rest = peers.filter((_, j) => j !== i);
      looErrs.push(Math.abs(Math.log(peers[i]!.mcap_usd as number) - make(rest)(peers[i]!)));
    }
    return { wf: wfErr, loo: median(looErrs) };
  };
  const combBase = combinedFor(binaryPredictor);
  const combInt = combinedFor(interceptPredictor);
  const combined = {
    baseline: { walk_forward: round4(combBase.wf), leave_one_out: round4(combBase.loo) },
    intercept: { walk_forward: round4(combInt.wf), leave_one_out: round4(combInt.loo) },
  };
  const r = (o: Record<Variant, number>) => ({
    global: round4(o.global), sector: round4(o.sector), growth: round4(o.growth), sector_growth: round4(o.sector_growth),
  });
  return {
    walk_forward: r(wf), leave_one_out: r(loo),
    sector_kept: keptSectors.length > 0, kept_sectors: keptSectors, sector_tests: sectorTests,
    growth_kept: growthKept, growth_coef: round4(g), peers: peers.length,
    intercept_shifts: interceptShifts, combined,
  };
}

/** Laplace-smoothed tokenisation base rate per sector: the launch-odds figure. */
export function launchOdds(snapshot: Snapshot): Map<string, number> {
  const total = snapshot.protocols.length;
  const tokenised = snapshot.protocols.filter((p) => !isPreToken(p)).length;
  const globalRate = tokenised / total;
  const bySector = new Map<string, { n: number; t: number }>();
  for (const p of snapshot.protocols) {
    const k = sectorOf(p);
    const e = bySector.get(k) ?? { n: 0, t: 0 };
    e.n++; if (!isPreToken(p)) e.t++;
    bySector.set(k, e);
  }
  const out = new Map<string, number>();
  for (const [k, e] of bySector) out.set(k, round4((e.t + 20 * globalRate) / (e.n + 20)));
  return out;
}

function capitalFor(p: SnapshotProtocol): number {
  if (p.tvl_usd >= 5_000_000_000) return 250;
  if (p.tvl_usd >= 1_000_000_000) return 150;
  if (p.tvl_usd >= 100_000_000) return 100;
  if (p.tvl_usd >= 20_000_000) return 75;
  return 50;
}
function holdDaysFor(age: number | null): number {
  if (age === null) return 30;
  if (age < 180) return 60;
  if (age < 365) return 45;
  return 30;
}

function actionFor(p: SnapshotProtocol, capital: number, chain: string): string {
  const c = (p.category ?? '').toLowerCase(); const name = p.name;
  if (c.includes('risk curator') || c.includes('allocator')) return `Deposit $${capital} into one curated vault on ${name} (${chain}) and keep the vault shares in the same wallet.`;
  if (c.includes('lend') || c.includes('cdp') || c.includes('collateral')) return `Supply $${capital} of USDC as collateral on ${name} (${chain}), then borrow a small amount against it and repay once.`;
  if (c.includes('dex')) return `Swap $${capital} of USDC through ${name} on ${chain} and add the proceeds to its main liquidity pool.`;
  if (c.includes('derivative') || c.includes('perpetual')) return `Deposit $${capital} of USDC margin on ${name} (${chain}) and open one small hedged position, then close it.`;
  if (c.includes('rwa')) return `Mint $${capital} of ${name}'s real-world-asset token on ${chain} through its own app and hold the position.`;
  if (c.includes('basis')) return `Open the $${capital} basis position ${name} offers on ${chain} (spot leg plus hedge) and keep both legs open.`;
  if (c.includes('bridge') || c.includes('cross chain')) return `Bridge $${capital} of USDC via ${name} to ${chain} and use the bridged funds in one app on the far side.`;
  if (c.includes('staking') || c.includes('restak')) return `Stake $${capital} of the native asset through ${name} on ${chain} and keep the staking receipt unspent.`;
  if (c.includes('prediction')) return `Fund $${capital} on ${name} and take one position in a liquid market, holding it to settlement.`;
  if (c.includes('insurance')) return `Buy $${capital} of cover from ${name} on ${chain} and keep the policy active for a full term.`;
  if (c.includes('stable') || c.includes('payments')) return `Mint or deposit $${capital} of the stable asset on ${name} (${chain}) and make one payment or transfer with it.`;
  if (c.includes('chain')) return `Bridge $${capital} to ${name}'s chain, deploy or use one app there, and keep a small native balance.`;
  if (c.includes('yield')) return `Deposit $${capital} into ${name}'s main vault on ${chain} and keep the shares for the full hold period.`;
  return `Deposit $${capital} of USDC into ${name} on ${chain} through its own app and keep the position open.`;
}

/** Six concrete steps per protocol, derived from its own category, chain, TVL and age. */
export function farmSteps(p: SnapshotProtocol, age: number | null): string[] {
  const chain = p.chains.length > 0 ? p.chains[0]! : 'its main chain';
  const capital = capitalFor(p);
  const hold = holdDaysFor(age);
  const gas = capital >= 150 ? 8 : 4;
  const trend = p.change_7d === null ? 'unreported this week' : `${p.change_7d >= 0 ? 'up' : 'down'} ${Math.abs(p.change_7d).toFixed(1)}% in 7 days`;
  const steps = [
    `Open a fresh wallet for ${p.name} only, fund it on ${chain}, and keep its seed phrase offline. Cost: under $3 of gas for setup. Time: 5 minutes.`,
    `${actionFor(p, capital, chain)} Cost: $${capital} of capital plus about $${gas} of gas. Time: 15 minutes to set up.`,
    `Repeat one qualifying action on ${p.name} every week (a deposit, swap, borrow or vote) so the wallet shows a real usage pattern, TVL trend currently ${trend}. Cost: about $2 of gas a week. Time: 5 minutes a week.`,
    `Hold the ${p.name} position for at least ${hold} days without withdrawing below half the starting size. Cost: the $${capital} stays locked and exposed to protocol risk. Time: ${hold} days.`,
    `Join ${p.name}'s own community channels and complete any public testnet, quest or governance vote it opens. Cost: $0, or under $1 of gas for an on-chain vote. Time: 20 minutes.`,
    `Recheck ${p.name} monthly: if it announces a token, snapshot or points programme, claim only through its official app and never a link from a DM. Cost: $0 to check. Time: 10 minutes a month.`,
  ];
  return steps.map((s) => (s.length > 600 ? `${s.slice(0, 596)}...` : s));
}

export interface BuiltRadar { board: BoardRow[]; radar: RadarData; }

export function buildRadar(snapshot: Snapshot): BuiltRadar {
  const peers = snapshot.protocols.filter((p) => p.mcap_usd !== null && p.mcap_usd > 0 && p.tvl_usd > 0);
  const validation = validate(peers);
  const global = fitLogLog(peers);
  const odds = launchOdds(snapshot);
  // v11 pricing: one shared slope; a sector with a registered intercept shift is priced
  // on that sector's intercept, every other sector on the global intercept.
  const shiftFits = sectorShifts(peers, global);

  const index = new Map(snapshot.protocols.map((p) => [p.slug, p]));
  const chosen = new Map<string, SnapshotProtocol>();
  for (const slug of snapshot.watchlist) { const p = index.get(slug); if (p) chosen.set(slug, p); }
  const fill = snapshot.protocols
    .filter((p) => !chosen.has(p.slug) && isFillCandidate(p))
    .sort((a, b) => b.tvl_usd - a.tvl_usd || a.slug.localeCompare(b.slug))
    .slice(0, BOARD_ROWS - chosen.size);
  for (const p of fill) chosen.set(p.slug, p);

  // v2 honesty inputs, all computed from the peer record at run time:
  // - peerMaxMult: the richest market-cap/TVL multiple observed among a peer set (rounded UP
  //   at 4dp so the stored figure never understates the cap the gate re-checks).
  // - held-out error per predictor: leave-one-out median abs log error (global variant from
  //   the validation summary; a shifted sector's own within-sector LOO under the shifted
  //   predictor from the validation's intercept-shift record).
  const ceil4 = (n: number): number => Math.ceil(n * 1e4) / 1e4;
  const peerMaxMult = (set: SnapshotProtocol[]): number =>
    ceil4(Math.max(...set.map((q) => (q.mcap_usd as number) / q.tvl_usd)));
  const globalMaxMult = peerMaxMult(peers);
  const sectorMaxMult = new Map<string, number>();
  const shiftLooErr = new Map<string, number>();
  for (const t of validation.sector_tests) {
    const set = peers.filter((q) => sectorOf(q) === t.sector);
    if (set.length > 0) sectorMaxMult.set(t.sector, peerMaxMult(set));
  }
  for (const s of validation.intercept_shifts) shiftLooErr.set(s.sector, s.loo_error);

  const scored = [...chosen.values()].map((p) => {
    const sector = sectorOf(p);
    const shift = shiftFits.get(sector);
    const useSector = shift !== undefined;
    const fit: Fit = useSector ? { a: global.a + shift!.used, b: global.b, n: shift!.n } : global;
    const g = p.change_7d === null ? 0 : Math.max(-60, Math.min(120, p.change_7d));
    const gMult = validation.growth_kept ? Math.exp(validation.growth_coef * g) : 1;
    // Base case: the fit's point estimate, winsorised at the richest multiple the peers
    // behind this fit actually trade at — the curve may not outbid the whole peer record.
    const maxMult = useSector ? sectorMaxMult.get(sector)! : globalMaxMult;
    const cap = Math.floor(p.tvl_usd * maxMult);
    const raw = Math.round(Math.exp(fit.a + fit.b * Math.log(p.tvl_usd)) * gMult);
    const implied = Math.max(1, Math.min(100_000_000_000_000, raw, cap));
    // Scenario range: base scaled by e^(+/- held-out error of the predictor used) —
    // the shifted predictor's within-sector leave-one-out error for sector-priced rows,
    // the global leave-one-out error for global rows.
    const err = useSector ? (shiftLooErr.get(sector) ?? validation.combined.intercept.leave_one_out) : validation.leave_one_out.global;
    const low = Math.max(1, Math.round(implied * Math.exp(-err)));
    const high = Math.round(implied * Math.exp(err));
    return {
      p, sector, implied, low, high, fit, useSector, gMult, age: ageDays(snapshot.as_of, p.listed_at),
      err, maxMult, capped: raw > cap,
    };
  });
  scored.sort((a, b) => b.implied - a.implied || a.p.slug.localeCompare(b.p.slug));

  const sectorCounts = new Map<string, number>();
  const board: BoardRow[] = scored.map((s, i) => {
    const sr = (sectorCounts.get(s.sector) ?? 0) + 1;
    sectorCounts.set(s.sector, sr);
    return {
      rank: i + 1, slug: s.p.slug, name: s.p.name, category: s.p.category, chains: s.p.chains,
      tvl_usd: s.p.tvl_usd, change_7d: s.p.change_7d, mcap_usd: s.p.mcap_usd, listed_at: s.p.listed_at,
      gecko_id: s.p.gecko_id, symbol: s.p.symbol, token_status: 'pre-token', age_days: s.age,
      implied_value_usd: s.implied, implied_value_low_usd: s.low, implied_value_high_usd: s.high,
      sector: s.sector, sector_rank: sr, sector_winner: sr === 1,
      launch_odds: odds.get(s.sector) ?? 0,
      model: {
        fit: s.useSector ? 'sector' : 'global', intercept: round4(s.fit.a), slope: round4(s.fit.b),
        growth_multiplier: round4(s.gMult), peer_count: s.fit.n,
        held_out_log_error: round4(s.err), peer_max_multiple: s.maxMult, capped: s.capped,
      },
      farm_steps: farmSteps(s.p, s.age),
    };
  });

  const sectors: SectorInfo[] = [...sectorCounts.entries()].map(([sector, rows]) => {
    const inSector = board.filter((r) => r.sector === sector);
    const winner = inSector[0]!;
    return {
      sector, rows, winner_slug: winner.slug, winner_name: winner.name,
      total_tvl_usd: inSector.reduce((s, r) => s + r.tvl_usd, 0),
      total_implied_usd: inSector.reduce((s, r) => s + r.implied_value_usd, 0),
      tokenised_rate: odds.get(sector) ?? 0,
      peer_max_multiple: sectorMaxMult.get(sector) ?? null,
    };
  }).sort((a, b) => b.total_implied_usd - a.total_implied_usd);
  const showdown = sectors.length > 0 ? sectors[0]!.sector : 'Uncategorised';

  const radar: RadarData = {
    as_of: snapshot.as_of, source: snapshot.source, floor_usd: snapshot.floor_usd,
    model_version: MODEL_VERSION, watchlist_size: snapshot.watchlist.length, board_size: board.length,
    validation, global_fit: { a: round4(global.a), b: round4(global.b), n: global.n },
    global_peer_max_multiple: globalMaxMult,
    sectors, showdown_sector: showdown,
    rows: board.map((r) => ({
      rank: r.rank, slug: r.slug, name: r.name, sector: r.sector, category: r.category, chains: r.chains,
      tvl_usd: r.tvl_usd, change_7d: r.change_7d, age_days: r.age_days, implied_value_usd: r.implied_value_usd,
      implied_value_low_usd: r.implied_value_low_usd, implied_value_high_usd: r.implied_value_high_usd,
      sector_rank: r.sector_rank, sector_winner: r.sector_winner, launch_odds: r.launch_odds,
      fit: r.model.fit, held_out_log_error: r.model.held_out_log_error,
      peer_max_multiple: r.model.peer_max_multiple, capped: r.model.capped, farm_steps: r.farm_steps,
    })),
    live: snapshot.protocols.filter((p) => p.mcap_usd !== null)
      .sort((a, b) => (b.mcap_usd as number) - (a.mcap_usd as number)).slice(0, 24)
      .map((p) => ({ slug: p.slug, name: p.name, sector: sectorOf(p), tvl_usd: p.tvl_usd, mcap_usd: p.mcap_usd })),
  };
  return { board, radar };
}

export function boardIssue(board: BoardRow[], snapshot: Snapshot): string | null {
  if (board.length !== BOARD_ROWS) return `board holds ${board.length} rows, not exactly ${BOARD_ROWS}`;
  const slugs = new Set(board.map((r) => r.slug));
  const missing = snapshot.watchlist.filter((s) => !slugs.has(s));
  if (missing.length > 0) return `board misses watchlist slugs: ${missing.slice(0, 5).join(', ')}`;
  const ranks = board.map((r) => r.rank).sort((a, b) => a - b);
  for (let i = 0; i < ranks.length; i++) if (ranks[i] !== i + 1) return `rank ${i + 1} is ${ranks[i]}`;
  for (let i = 1; i < board.length; i++) if (board[i]!.implied_value_usd > board[i - 1]!.implied_value_usd) return `row ${i + 1} outranks row ${i} on implied value`;
  const sectors = new Set(board.map((r) => r.sector));
  for (const s of sectors) {
    const winners = board.filter((r) => r.sector === s && r.sector_winner);
    if (winners.length !== 1) return `sector ${s} has ${winners.length} winners`;
  }
  for (const r of board) {
    if (r.farm_steps.length < 3 || r.farm_steps.length > 12) return `${r.slug} has ${r.farm_steps.length} farm steps`;
    for (const s of r.farm_steps) if (s.length < 20 || s.length > 600) return `${r.slug} has a farm step of ${s.length} chars`;
    if (!Number.isSafeInteger(r.implied_value_usd) || r.implied_value_usd <= 0) return `${r.slug} implied value ${r.implied_value_usd}`;
    // v2 scenario-range invariants: low <= base <= high, all positive whole dollars, and the
    // base case's multiple of TVL never exceeds the richest multiple observed in its peer set.
    if (!Number.isSafeInteger(r.implied_value_low_usd) || !Number.isSafeInteger(r.implied_value_high_usd)) return `${r.slug} scenario range is not whole dollars`;
    if (r.implied_value_low_usd <= 0 || r.implied_value_low_usd > r.implied_value_usd || r.implied_value_high_usd < r.implied_value_usd) {
      return `${r.slug} scenario range ${r.implied_value_low_usd}..${r.implied_value_high_usd} does not bracket base ${r.implied_value_usd}`;
    }
    if (r.implied_value_usd > Math.floor(r.tvl_usd * r.model.peer_max_multiple)) {
      return `${r.slug} implied multiple ${(r.implied_value_usd / r.tvl_usd).toFixed(4)} exceeds peer max ${r.model.peer_max_multiple}`;
    }
  }
  return null;
}

export function dataScript(radar: RadarData): string {
  return `window.RADAR=${JSON.stringify(radar)};\n`;
}
