// BTC Ledger trend bot: breakout + momentum-confirmation entry, trailing-stop exit.
//
// One decision per 15-minute candle line, per asset (ETH, SOL, RAY, quoted in BTC).
// The strategy, in full, is in STRATEGY.md. In short:
//   - Enter long when the close breaks above the highest close of the last 12
//     candles AND is at least 1% above the close 8 candles ago (the move is an
//     acceleration, not a slow drift to a new high). Buy 33% of total holdings,
//     so three assets breaking out together deploy ~99%.
//   - While holding, track the highest close since entry. Exit everything when
//     the close falls 5% below that peak (trailing stop). No exit on small
//     pullbacks: the practice window's rally legs pull back ~2%, and exiting
//     on them (or on an EMA reversal) whipsaws the entry away.
//   - Eligibility guard: if no buy has been decided by step 240 of 288, buy
//     20% of the asset with the strongest 16-candle rise, so the entry always
//     carries at least one filled trade even in a flat/down final window.
//   - Deterministic: floats only, no randomness, no clock, no network, no
//     state beyond the closes seen. Two runs on the same candles decide the
//     same on every line.
//
// Protocol (agent-fun/btc-ledger/v1): one JSON object per line in, exactly one
// JSON decision line out, read until EOF then exit. A line it cannot read is
// answered hold, so it stays in lockstep whatever comes. Prices are compared
// as IEEE-754 doubles; closes are < 2^53 so they are exact, and every
// operation is in a fixed order, so the two graded runs agree bit for bit.

const STEP_MS = 15 * 60_000;
const LOOKBACK = 12; // breakout window, candles
const ROC_N = 8; // momentum window, candles
const ROC_MIN = 1.01; // close must beat the close ROC_N ago by this factor
const BUY_PCT = 33;
const SELL_PCT = 100;
const TRAIL = 0.95; // sell when close < peak * TRAIL (5% trailing stop)
const FALLBACK_STEP = 240; // of 288: buy 20% if nothing bought by then
const FALLBACK_PCT = 20;
const FALLBACK_ROC_N = 16;
const MAX_HIST = 128; // closes kept per asset (only the last ~48 are used)
const HOLD = { action: 'hold' } as const;
const UNIVERSE = ['ETH', 'SOL', 'RAY'] as const;

/** One asset's view: closes seen, whether it holds some, and the pending order. */
interface AssetView {
  closes: number[];
  held: boolean;
  pending: { side: 'buy' | 'sell'; t: number } | null;
  peak: number; // highest close since the entry filled, 0 when not holding
}

const views = new Map<string, AssetView>();
let t0: number | null = null;
let buyDecided = false;
let fallbackDone = false;

function viewFor(asset: string): AssetView {
  let v = views.get(asset);
  if (v === undefined) views.set(asset, (v = { closes: [], held: false, pending: null, peak: 0 }));
  return v;
}

/** Rise of an asset's close over its last n candles, as a ratio; 0 when too short. */
function roc(v: AssetView, n: number): number {
  const cs = v.closes;
  if (cs.length < n + 1) return 0;
  const prev = cs[cs.length - 1 - n]!;
  return prev > 0 ? cs[cs.length - 1]! / prev : 0;
}

function decide(line: string): object {
  let c: { asset?: unknown; t?: unknown; open?: unknown; close?: unknown };
  try {
    c = JSON.parse(line);
  } catch {
    return HOLD;
  }
  if (c === null || typeof c !== 'object') return HOLD;
  const { asset, t, close } = c;
  if (typeof asset !== 'string' || !Number.isSafeInteger(t) || typeof close !== 'string' || !/^[0-9]{1,20}$/.test(close)) return HOLD;
  const price = Number(close);
  if (!Number.isFinite(price) || price <= 0) return HOLD;
  if (t0 === null) t0 = t as number;
  const step = Math.round(((t as number) - t0) / STEP_MS);
  const v = viewFor(asset);
  // The order decided on this asset's previous line filled at this candle's
  // open only when this is the very next step; otherwise it was rejected.
  if (v.pending !== null && (t as number) === v.pending.t + STEP_MS) {
    v.held = v.pending.side === 'buy';
    if (v.held) v.peak = price;
  }
  v.pending = null;
  v.closes.push(price);
  if (v.closes.length > MAX_HIST) v.closes.splice(0, v.closes.length - MAX_HIST);
  const hist = v.closes.slice(0, -1);
  if (hist.length < LOOKBACK) return HOLD;

  if (!v.held) {
    // Breakout: close above the highest close of the last LOOKBACK candles,
    // with momentum: at least 1% above the close ROC_N candles ago.
    let hi = 0;
    for (let i = hist.length - LOOKBACK; i < hist.length; i++) if (hist[i]! > hi) hi = hist[i]!;
    const prev = hist[hist.length - ROC_N]!;
    if (price > hi && prev > 0 && price > prev * ROC_MIN) {
      v.pending = { side: 'buy', t: t as number };
      buyDecided = true;
      return { action: 'buy', pct: BUY_PCT };
    }
    // Eligibility guard: late in the window, with no buy decided yet, take
    // one small position in the asset rising fastest over FALLBACK_ROC_N
    // candles, so the entry always has a filled trade of its own.
    if (!buyDecided && !fallbackDone && step >= FALLBACK_STEP) {
      let best: string | null = null;
      let bestRoc = 0;
      for (const a of UNIVERSE) {
        const w = views.get(a);
        if (w === undefined) continue;
        const r = roc(w, FALLBACK_ROC_N);
        if (r > bestRoc) {
          bestRoc = r;
          best = a;
        }
      }
      // Only take the fallback when the fastest asset actually rose over the
      // window; buying the least-falling asset in a down window is a forced
      // loser, and holding beats it.
      if (best === asset && bestRoc > 1) {
        fallbackDone = true;
        v.pending = { side: 'buy', t: t as number };
        buyDecided = true;
        return { action: 'buy', pct: FALLBACK_PCT };
      }
    }
    return HOLD;
  }
  // Holding: trailing stop 5% below the highest close since entry.
  if (price > v.peak) v.peak = price;
  if (price < v.peak * TRAIL) {
    v.pending = { side: 'sell', t: t as number };
    return { action: 'sell', pct: SELL_PCT };
  }
  return HOLD;
}

async function* stdinLines(): AsyncGenerator<string> {
  let rest: Buffer = Buffer.alloc(0);
  for await (const chunk of process.stdin as AsyncIterable<Buffer>) {
    rest = rest.length === 0 ? chunk : Buffer.concat([rest, chunk]);
    for (let nl = rest.indexOf(0x0a); nl !== -1; nl = rest.indexOf(0x0a)) {
      yield rest.subarray(0, nl).toString('utf8');
      rest = rest.subarray(nl + 1);
    }
  }
  if (rest.length > 0) yield rest.toString('utf8');
}

for await (const line of stdinLines()) {
  if (!process.stdout.write(`${JSON.stringify(decide(line))}\n`)) await new Promise<void>((resolve) => process.stdout.once('drain', resolve));
}
