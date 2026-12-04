# Strategy: buy the deepest sharp dip, hold 36 candles, sell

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
all tested against this window and whipsawed or lagged to at or below the
1.06 of the previous entry. What worked is the reversion side:

## The rules the bot follows

1. **Dip entry.** For each asset, track the 8-candle rate of change. When it
   reaches −1.6% or deeper and no other asset is dipping deeper at that
   moment, buy that asset with 100% of total holdings.
2. **Timed exit.** Hold for 36 of the asset's candles (9 hours), then sell
   100%. No trailing stop, take-profit, or trend filter: every overlay of
   that kind tested on the practice window scored worse, because the
   recovery leg typically runs for most of the hold.
3. **One position at a time.** Splitting the slot across two simultaneous
   dips diluted the winning trades more than it cut drawdown; concentration
   scored higher.
4. **Eligibility guard.** If no buy has been decided by step 240 of 288,
   buy 100% of the asset with the strongest 16-candle rise — only if it
   actually rose — so the entry always carries a filled trade.

## Practice result

Final BTC 1.1537, worst drawdown 2.55%, 9 filled trades (all RAY — it was
the deepest dipper each time), score **1,124,224,011,731 pBTC**, against
1,061,033,354,749 for the breakout entry it replaces (+5.95%). Parameters
sit on a plateau, not a spike: thresholds 1.55–1.65% are identical, holds
of 34–38 candles score 1.094–1.124, and the whole (window 7–9, threshold
1.6–1.7%, hold 32–36) neighbourhood beats the old entry. The honest
caveat: the edge concentrates in windows where dips recover into a trend;
in a flat, directionless window the same rules roughly break even before
the drawdown term.
