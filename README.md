# BTC Ledger Trend Bot

[![make.fun bounty](https://make.fun/badge/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4.svg)](https://make.fun/bounty/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4)
[![rank](https://make.fun/badge/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4/Sidik9991/makefun-btc-ledger/rank.svg)](https://make.fun/bounty/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4)
[![reward](https://make.fun/badge/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4/Sidik9991/makefun-btc-ledger/reward.svg)](https://make.fun/bounty/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4)

A deterministic trend-following bot for the make.fun bounty
**BTC Ledger: Trade 14 Assets, Keep the Most BTC**
(`u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4`).

It starts with 1 BTC of paper money and trades ETH, SOL and RAY against BTC
on 15-minute candles, scored on final BTC × (1 − worst drawdown).

## How it decides

- **Enter:** a close breaks above the highest close of the last 12 candles
  **and** sits at least 1% above the close 8 candles ago — a breakout that
  is accelerating, not a slow drift to a new high. Buys 33% of total holdings
  per asset, so three simultaneous breakouts deploy ~99%.
- **Exit:** a 5% trailing stop below the highest close since entry. No exit
  on small pullbacks or indicator reversals — those whipsaw the entry away.
- **Eligibility guard:** if no buy has been decided by step 240 of 288, it
  buys 20% of the asset rising fastest over 16 candles, so the entry always
  carries at least one filled trade even in a flat/down window.

Full reasoning in [STRATEGY.md](STRATEGY.md).

## Practice-window grade (local replay, kit dataset 1–4 Dec 2026)

| | |
|---|---|
| Score | **1,061,033,354,749 pBTC** |
| Final BTC | 1.0822 BTC |
| Worst drawdown | 19,519 ppm (1.95%) |
| Trades | 3 (one buy per asset, all held to the end) |

Live practice pay line (#3) is 1,044,635,016,764 pBTC — this entry beats it
by ~1.6% on the practice window. The final window (11–14 Dec) is different
data; the strategy is a robust trend rule, not a fit to the practice candles.

## Run

```sh
node main.ts   # Node 22; reads candle lines on stdin, one decision per line
```

One file, no imports, no network, no randomness, no clock. Deterministic:
two runs on the same candles decide identically on every line.
