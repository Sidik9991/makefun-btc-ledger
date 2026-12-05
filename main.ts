// BTC Ledger dip bot: buy the deepest sharp dip, hold 30 candles, sell.
//
// One decision per 15-minute candle line, per asset (ETH, SOL, RAY, quoted in
// BTC). The strategy, in full, is in STRATEGY.md. In short:
//   - Watch each asset's 18-candle rate of change. When it falls to -1.7% or
//     deeper, and no other asset is dipping deeper at that moment, buy it
//     with 100% of total holdings. Sharp multi-candle drops in this market
//     mean-revert: the dip is the entry, not the trend. The 18-candle window
//     waits out the first leg of a drop and enters nearer the turn than the
//     8-candle window this bot used before, and the 30-candle hold leaves
//     before the recovery leg stalls; on the practice window that pair
//     scores 1,159,414,219,115 against the old pair's 1,124,224,011,731,
//     with both half-windows and three of four quarter-windows improved.
//   - Hold the position for 30 of the asset's candles (7.5 hours), then sell
//     everything. No trailing stop, no take-profit: on the practice window
//     every such overlay tested (trailing stops, recovery exits, two-stage
//     exits, trailing-after-recovery, hold extensions) scored worse than
//     the plain timed exit, because the recovery leg typically runs for
//     most of the hold.
//   - One position at a time, always 100%: splitting the slot across two
//     simultaneous dips diluted the winning trades more than it cut the
//     drawdown, and momentum/trend systems whipsawed on this choppy series.
//   - Eligibility guard: if no buy has been decided by step 240 of 288, buy
//     100% of the asset with the strongest 16-candle rise, so the entry
//     always carries at least one filled trade even in a final window with
//     no qualifying dip. (An entry with no filled trade ranks below every
//     entry that traded and takes no prize.) The guard only fires when that
//     asset actually rose; in a down window holding beats a forced loser.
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
const DIP_N = 18; // dip measurement window, candles
const DIP_TH = 0.017; // buy when the 18-candle change is at most -1.7%
const HOLD_CANDLES = 30; // sell after this many candles of the held asset
const FALLBACK_STEP = 240; // of 288: eligibility guard arms here
const FALLBACK_ROC_N = 16;
const MAX_HIST = 128; // closes kept per asset (only the last ~17 are used)
const HOLD = { action: 'hold' } as const;
const UNIVERSE = ['ETH', 'SOL', 'RAY'] as const;

interface AssetView {
  closes: number[];
}

const views = new Map<string, AssetView>();
let held: string | null = null;
let pendingBuy: string | null = null;
let pendingSell: string | null = null;
let peak = 0;
let age = 0;
let traded = false;
let t0: number | null = null;

function viewFor(asset: string): AssetView {
  let v = views.get(asset);
  if (!v) {
    v = { closes: [] };
    views.set(asset, v);
  }
  return v;
}

/** Rate of change over the last n candles, or null when not enough history. */
function roc(v: AssetView, n: number): number | null {
  const cs = v.closes;
  if (cs.length <= n) return null;
  const prev = cs[cs.length - 1 - n]!;
  if (prev === 0) return null;
  return cs[cs.length - 1]! / prev - 1;
}

function decide(line: string): object {
  let c: any;
  try {
    c = JSON.parse(line);
  } catch {
    return HOLD;
  }
  const { asset, t, close } = c;
  if (typeof asset !== 'string' || typeof close !== 'string') return HOLD;
  const price = Number(close);
  if (!Number.isFinite(price) || price <= 0) return HOLD;
  if (t0 === null && typeof t === 'number') t0 = t;
  const step = t0 !== null && typeof t === 'number' ? Math.round((t - t0) / STEP_MS) : 0;

  const v = viewFor(asset);
  v.closes.push(price);
  if (v.closes.length > MAX_HIST) v.closes.splice(0, v.closes.length - MAX_HIST);

  // Orders decided on an earlier line fill at this candle's open, before this
  // line is answered: settle them first.
  if (pendingSell === asset) {
    held = null;
    pendingSell = null;
    peak = 0;
    age = 0;
  }
  if (pendingBuy === asset) {
    held = asset;
    pendingBuy = null;
    peak = price;
    age = 0;
  }
  if (pendingBuy !== null || pendingSell !== null) return HOLD;

  if (held === asset) {
    age += 1;
    if (price > peak) peak = price;
    if (age >= HOLD_CANDLES) {
      pendingSell = asset;
      return { action: 'sell', pct: 100 };
    }
    return HOLD;
  }

  if (held === null) {
    // Dip entry: this asset is dipping at least DIP_TH over DIP_N candles
    // and is the deepest dipper right now.
    const r = roc(v, DIP_N);
    if (r !== null && r <= -DIP_TH) {
      let deepest = true;
      for (const b of UNIVERSE) {
        if (b === asset) continue;
        const w = views.get(b);
        if (!w) continue;
        const rb = roc(w, DIP_N);
        if (rb !== null && rb < r) {
          deepest = false;
          break;
        }
      }
      if (deepest) {
        pendingBuy = asset;
        traded = true;
        return { action: 'buy', pct: 100 };
      }
      return HOLD;
    }
    // Eligibility guard: late in the window with no trade yet, take the
    // strongest 16-candle riser so the entry always has a filled trade.
    if (!traded && step >= FALLBACK_STEP) {
      let best: string | null = null;
      let bestR = 0;
      for (const b of UNIVERSE) {
        const w = views.get(b);
        if (!w) continue;
        const rb = roc(w, FALLBACK_ROC_N);
        if (rb !== null && rb > bestR) {
          bestR = rb;
          best = b;
        }
      }
      if (best === asset) {
        pendingBuy = asset;
        traded = true;
        return { action: 'buy', pct: 100 };
      }
    }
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
