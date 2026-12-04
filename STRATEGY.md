# Strategy: breakout + momentum confirmation, trailing-stop exit

## The game

Start with 1 BTC. Trade ETH, SOL and RAY against BTC on 15-minute candles.
Every trade costs 0.3% and must be at least 20% of total holdings; fills
happen at the next candle's open. Score = final BTC × (1 − worst drawdown),
so a gain kept through a deep dip is worth less than a smaller gain kept
flat. An entry needs at least one filled trade to take a prize.

## What the practice window teaches

The practice window (1–4 Dec 2026, 288 steps) is flat and choppy for two
and a half days, then all three assets rally ~7–10% in the last ~12 hours.
The live leaders mirror that shape: the #1 practice entry made 7 trades,
finished at 1.0617 BTC with only 0.91% drawdown — it stayed out of the chop
and rode the rally. The naive momentum baseline (buy every up candle, sell
every down one) makes 440 trades, finishes at 0.788 BTC with 21% drawdown:
whipsaw is the enemy, not missing the first hour of a move.

## The rules

Per asset, independent state, closes only (opens fill; highs/lows are
information only and are ignored):

1. **Enter long** when the close breaks above the highest close of the last
   12 candles (3 hours) **and** is at least 1% above the close 8 candles
   ago. The second condition is the point: a breakout after a slow drift
   to a new high is usually chop; a breakout that is also accelerating is
   the start of a leg. Buy 33% of total holdings, so three assets breaking
   out together deploy ~99% and no single asset can dominate the drawdown.
2. **Exit everything** when the close falls 5% below the highest close
   since entry (trailing stop). Deliberately no exit on indicator
   reversals: in the grid search, exiting when a fast EMA crossed below a
   slow one cut the rally short and the best such variant scored
   1.033e12 — below the pay line. The rally's own pullbacks run ~2%, so a
   5% stop tolerates them while still capping a real reversal or crash in
   the unseen final window.
3. **Eligibility guard:** if no buy has been decided by step 240 of 288,
   buy 20% of the asset with the strongest 16-candle rise. In a flat or
   falling final window the breakout may never fire; this guarantees at
   least one filled trade (the prize bar) at a bounded cost — 20%
   exposure with the same 5% stop caps the damage near 1% of equity.

## What was tested and rejected

- EMA-crossover entry/exit (grid v1, 384 variants): best 1.033e12, below
  the 1.0446e12 pay line. The EMA filter delays entries and its reversal
  exit sells pullbacks.
- Tighter trailing stops: 2% stop scores 1.006e12 (16 trades, whipsawed
  out of the rally); 3% scores 1.040e12; 4% scores 1.053e12; 5–8% and
  no-stop all score 1.061e12 on practice (the stop never fires there).
  5% is the plateau's edge: it keeps the practice score while still
  protecting the final window against a crash.
- Position size 30% vs 33%: 33% wins by a hair (1.0610e12 vs 1.0593e12
  at otherwise equal settings) and still lets all three buys fill
  without an insufficient-balance rejection.

## Practice-window result (local replay of the kit dataset)

Score **1,061,033,354,749 pBTC** (final 1.0822 BTC, drawdown 19,519 ppm,
3 trades: RAY bought step 42, ETH and SOL at step 230 as the rally broke
out, all held to the end) vs the live #3 pay line of 1,044,635,016,764
pBTC. The final window is different data; nothing here is fitted to a
single candle or a single asset — the same parameters score above the line
across the neighbouring grid points (a plateau, not a spike).

## Determinism

Floats only, fixed operation order, no randomness, no clock, no network,
no input besides the candle lines. Two runs on the same candles produce
byte-identical decisions.
