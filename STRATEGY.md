# Strategy: buy the deepest sharp dip, hold 30 candles, sell

## The game

Start with 1 BTC. Trade ETH, SOL and RAY against BTC on 15-minute candles.
Every trade costs 0.3% and must be at least 20% of total holdings; fills
happen at the next candle's open. Score = final BTC × (1 − worst drawdown),
so a gain kept through a deep dip is worth less than a smaller gain kept
flat. An entry needs at least one filled trade to take a prize.

## What the practice window teaches

The practice window (1–4 Dec 2026, 288 steps) is choppy: per-candle moves
average ~0.35%, barely above the 0.6% round-trip fee, and 1–3-candle returns
are negatively autocorrelated (moves revert), while 8–12-candle returns are
positively autocorrelated (moves persist). No asset drifts more than ~10%
close-to-close, but the sum of up-legs is far larger (RAY's zigzag up-legs
at a 1% threshold total ~+38%): the money is in the swings, not the drift.
Trend systems (EMA crosses, Donchian breakouts, momentum rotation) were
all tested against this window and whipsawed or lagged. What worked is the
reversion side — and within it, patience: measuring the dip over a longer
window enters nearer the turn, because the first leg of a sharp drop in
this series usually has further to fall.

## The rules the bot follows

1. **Dip entry.** For each asset, track the 18-candle rate of change. When
   it reaches −1.7% or deeper and no other asset is dipping deeper at that
   moment, buy that asset with 100% of total holdings.
2. **Timed exit.** Hold for 30 of the asset's candles (7.5 hours), then
   sell 100%. No trailing stop, take-profit, or trend filter: every overlay
   of that kind tested on the practice window (trailing stops, recovery
   exits, two-stage exits, trailing-after-recovery, hold extensions,
   pyramid add-ons, a concurrent breakout sleeve) scored worse, because
   the recovery leg typically runs for most of the hold and overlays
   mostly sell into it or dilute it.
3. **One position at a time.** Splitting the slot across two simultaneous
   dips diluted the winning trades more than it cut drawdown; concentration
   scored higher. Splitting capital into a dip tranche plus a breakout
   tranche was tested separately and also scored lower.
4. **Eligibility guard.** If no buy has been decided by step 240 of 288,
   buy 100% of the asset with the strongest 16-candle rise — only if it
   actually rose — so the entry always carries a filled trade.

## Practice result

Final BTC 1.1816, worst drawdown 1.88%, 9 filled trades (all RAY — it was
the deepest dipper each time), score **1,159,414,219,115 pBTC**, against
1,124,224,011,731 for the 8-candle/36-hold dip entry it replaces (+3.13%)
and 1,061,033,354,749 for the original breakout entry. The improvement is
the same five RAY dips, entered a few candles later on two of them and
exited six candles earlier: the longer measurement window skips the first
leg of each drop, and the shorter hold leaves before the recovery stalls.

Robustness: holds of 28–32 candles at this window and threshold score
1.146–1.159; windows of 18–19 candles with thresholds of 1.6–1.7% score
1.13–1.16; thresholds of 1.65% and 1.7% give identical trades. Run on each
half of the window alone, the rules score 1.031 (first half) and 1.114
(second half), both above the replaced entry's halves (0.997 and 1.103);
three of four quarter-windows also improve. The honest caveat stands: the
edge lives in windows where dips recover; in a flat, directionless window
the same rules roughly break even before the drawdown term.
