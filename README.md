# Tape — proof, not screenshots

Tape is a tamper-proof trading journal on Gno: commit your setup
before the candle moves, reveal it after, and your public track
record proves every call. No more fake PnL screenshots, no more
deleted bad calls.

- **Category:** Realm
- **Live Web App:** https://nze-21.github.io/Tape/
- **Realm path (Onyx testnet, `onyx-1`):** `gno.land/r/g1y792nwwzp98pg08g6z5fguvegkhvme5z5edsmg/tape` — https://onyx.testnets.gno.land/r/g1y792nwwzp98pg08g6z5fguvegkhvme5z5edsmg/tape
- **Demo video:** https://youtu.be/GD7bpRHezO4
- **One-liner:** "Tape turns trading calls into proof: seal your
  setup on-chain before the move, reveal it after, and your public
  scorecard shows every win, every loss, and every call you never
  revealed."

## The loop

### 1. Commit — only the hash goes on-chain

`Commit(hash)` — the trader submits the sha256 hash of their
setup. The realm stores the trader, the hash, the block height,
and the block time. Nobody can see the setup yet, so nobody can
front-run or copy the call.

The canonical string that gets hashed is:

```
pair|direction|entry|stopLoss|takeProfit|salt
```

Prices are decimal integers, scaled by 1,000,000 (6 decimals):
BTC at 97,450.50 is `97450500000`. The salt is any secret string
— save it, you need the exact same salt to reveal.

Example (shell):

```sh
printf '%s' "BTCUSDT|long|97450500000|96000000000|100000000000|my-salt-1" | sha256sum
# 36704c811f89434d5b051cafe49bcc74b6eed7a3cc97a1f08b879ea217aaf173
```

The demo frontend (`demo/index.html`) computes the same hash in
the browser with WebCrypto, and validates the setup locally
before hashing. One format everywhere — the realm, the frontend,
and the CLI steps all build this exact string, or reveals will
never match. (Verified: the page's own `canonicalString` +
`parsePrice` functions were extracted and run in Node against
`sha256sum` for three setups — identical hashes. See DEMO.md.)

### 2. Reveal — the realm derives the result

`Reveal(commitID, pair, direction, entry, stopLoss, takeProfit, salt, exitPrice)`

- Only the original committer can reveal, only once, and only
  at least **10 blocks** after the commit (`runtime.ChainHeight() > commitHeight + 10`).
- The realm re-hashes the canonical string and rejects any
  mismatch — a wrong salt, a changed entry, a different pair
  all abort.
- The realm derives R from the revealed numbers. The trader
  supplies only the exit price, never a self-declared win/loss:
  - Long: risk = entry - stopLoss; reward = exit - entry.
  - Short: risk = stopLoss - entry; reward = entry - exit.
  - R in basis points: `Rbp = reward * 10000 / risk` (integer
    math, no floats). Win = Rbp > 0, loss = Rbp < 0,
    breakeven = 0.
- Setup guards (checked at reveal): pair non-empty; direction
  "long" or "short"; all prices positive; long requires
  stopLoss < entry < takeProfit; short requires
  takeProfit < entry < stopLoss. Exit price must be positive.

### 3. Share — the scorecard

`Render()` outputs a clean public scorecard per trader, ASCII
only:

- Commits, reveals, **commit-to-reveal ratio** (reveals/commits
  — the anti-hide-losses stat), wins, losses, win rate, total R
  (sum of Rbp, shown in R units with 2 decimals), average R,
  best/worst trade, current streak.
- **Ghosted calls** (patch, Dec 4, 2026): every commit the
  trader never revealed is listed on their profile with its ID,
  commit height, commit time, and commit hash — the setup itself
  stays sealed, so a ghosted call is visible but unreadable.
  The ratio says how often a trader ghosts; the list says
  exactly which calls they ghosted.
- Full immutable history, newest first.
- Global leaderboard, ranked by total R, minimum 5 revealed
  trades to qualify.

Routes: `""` (dashboard: leaderboard + recent reveals),
`trader/<address>` (scorecard + ghosted calls), `trade/<id>`
(single trade receipt with its commit hash and heights).

Views (pipe-delimited, for frontends and scripts):
`GetTrader(address)`, `GetTraderStats(address)` (typed — see
Composability below), `GhostedCommits(address)` (one line per
unrevealed commit: `id|height|time`), `GetTrade(id)`,
`Leaderboard()`, `RecentTrades(n)`, `TraderHistory(address)`,
`VerifyTrade(id)` (re-checks a revealed trade's hash, never
panics), `CommitCount()`.

## Composability — import Tape from another realm

Tape is not just a UI: it is an on-chain reputation primitive.
Any Gno realm can import it by path and call the typed getter
— no ABI, no interface JSON, full Go type-safety:

```go
package mydao

import "gno.land/r/g1y792nwwzp98pg08g6z5fguvegkhvme5z5edsmg/tape"

// TraderQualifies gates a role or a payout on a real track
// record: at least 5 revealed trades and a win rate of at
// least 50%. The numbers come straight from Tape's storage.
func TraderQualifies(addr address) bool {
	s := tape.GetTraderStats(addr)
	return s.Reveals >= 5 && s.WinRatePct() >= 50
}
```

`GetTraderStats(addr)` returns a `tape.TraderStats` value with
all fields exported: `Trader`, `Commits`, `Reveals`, `Wins`,
`Losses`, `Breakeven`, `TotalRbp`, `BestRbp`, `WorstRbp`,
`Streak` (all `int64` except `Trader`, which is an `address`).
`WinRatePct()`, `RevealRatioPct()`, and `AvgRbp()` are methods
on the struct. `GetTrader(addr)` stays unchanged for frontends
and scripts that want the pipe-delimited string form.

Verified live Dec 4, 2026 (see DEMO.md): a consumer realm
importing `gno.land/r/dev/tape` deployed on a local gnodev
chain and called `tape.GetTraderStats` in its own logic —
`Summary(alice)` returned `1|1|1|30000`, matching Tape's own
getters exactly. On the local dev chain the import path is
`gno.land/r/dev/tape`; after the Onyx deploy it becomes
`gno.land/r/g1y792nwwzp98pg08g6z5fguvegkhvme5z5edsmg/tape`.

## Why this wins

Field-verified Dec 4, 2026 (209 builds scanned):

- **Direct competitor:** SignalBoard (build 52889) — "Post it
  on-chain, or it never happened" — timestamped trading
  signals, resolved Won/Lost, public track record. It occupies
  the "timestamped call" core.
- **Tape's open gap:** nobody builds the full human journal.
  No build is named Tape or Stamp, the words "journal" and
  "PnL" appear nowhere in the field, and nobody does
  commit-reveal trading. Tape's edge over SignalBoard:
  **sealed commits** (signals are posted in plaintext, so they
  can be front-run and copied; Tape's setup is hidden until
  reveal), **R-multiples** (risk-normalised results, not just
  Won/Lost), and the **commit-to-reveal ratio** (exposes traders
  who hide losses by never revealing).
- **Retention (the $30k pool):** traders trade daily; every
  trade is 2 transactions (commit + reveal). Monthly mainnet
  activity, unique addresses, and repeat usage are the most
  plausible of any build considered so far.

## Honest limits

1. **The realm proves the call's timing, not the PnL.** The
   commit hash + block height prove the setup existed before
   the move. The exit price is self-reported on reveal — a
   trader can lie about where they exited. What they cannot do
   is fabricate the timing, hide a bad call without the ratio
   showing it, or edit history.
2. **No oracle.** Gno has no price feed, so the realm cannot
   independently resolve TP/SL. A v2 note: resolve against an
   on-chain price source if one ever exists.
3. **Unrevealed commits stay sealed, not invisible.** The
   setup is never shown, but each ghosted commit is listed on
   the trader's profile (ID, height, time, hash) and via
   `GhostedCommits(addr)`, so hiding a loss is visible. A
   setup that never triggers is not a loss — the list is what
   keeps that honest.

## No money in the MVP

No stakes, no escrow, no payouts, no copy-trading. Scores and
history only. Reasons: keeps the build reliable (no
payment-trap surface), stays out of the crowded escrow lane,
and the product's value is the proof, not the money. Staked
leaderboards / copy-trading are documented v2 ideas, not in
this build.

## Deviations from the build brief

Two, both correctness-driven and documented here:

1. **Commit takes only the hash.** The brief's Commit
   signature listed the plaintext setup (pair, direction,
   entry, stopLoss, takeProfit) alongside the hash. Transaction
   arguments are public on-chain, so submitting plaintext in
   the commit would publish the setup and defeat the sealing
   entirely. `Commit(hash)` is the only design that actually
   seals the call. Setup validation moved to reveal time (and
   to the frontend before hashing), so a trader cannot commit a
   setup they cannot later reveal.
2. **Block height is `runtime.ChainHeight()`.** The brief
   wrote `cur.Height()`, but the `realm` interface has no
   `Height()` method in gno v1.8.0. `runtime.ChainHeight()`
   (import `"chain/runtime"`) is the real API. Same semantics:
   the reveal must come at least 10 blocks after the commit.

## Tests

22/22 pass, gno v1.8.0, `gno fmt` clean, run from a fresh
unzip (see DEMO.md): commit guards and storage, long/short
win and loss, breakeven, R math (partial wins, beyond -1R),
wrong-salt and wrong-setup reveals rejected, double reveal
rejected, non-committer reveal rejected, too-early reveal
rejected (including the 9-vs-11 block boundary), reveal guards,
trader stats (win rate, total R, ratio), streaks, leaderboard
ordering + 5-trade minimum, VerifyTrade, recent trades, Render
ASCII check — plus the Dec 4 patch tests: ghosted list (a
commit-without-reveal appears, a revealed commit does not, no
cross-trader leakage, no setup in the output) and the typed
getter (values match the string getter exactly, zero stats for
an unknown trader).

## Running it locally

```sh
export PATH="$HOME/.gno/bin:$PATH" GNOROOT=$HOME/gno-src
rm -rf $HOME/gno-src/examples/gno.land/r/dev/tape
mkdir -p $HOME/gno-src/examples/gno.land/r/dev/tape
cp tape-mvp/r/tape/* $HOME/gno-src/examples/gno.land/r/dev/tape/
cd $HOME/gno-src/examples/gno.land/r/dev/tape
gno test ./    # 22/22 pass
```

Full live gnodev run (deploy, commit, reveal, R checks,
rejections, leaderboard, ASCII pages) is in DEMO.md.

## Onyx deploy (LIVE on `onyx-1`, Dec 6, 2026)

Deployed via `scripts/deploy.sh`:
- **Live Web App:** https://nze-21.github.io/Tape/
- **Realm path:** `gno.land/r/g1y792nwwzp98pg08g6z5fguvegkhvme5z5edsmg/tape`
- **Gnoweb URL:** https://onyx.testnets.gno.land/r/g1y792nwwzp98pg08g6z5fguvegkhvme5z5edsmg/tape
- **Chain / RPC:** `onyx-1` · `https://rpc.onyx.testnets.gno.land:443`
- **Deploy tx:** `SXbcjLxnbVFEr9Z0jjv86T8iDdRDV9b5Ywnd7Qczhfs=` (gas `70,745,883`, height `1662862`)
- Deployed realms are immutable — any code change after this needs a new path (`/tape/v2`).

### Live on-chain proof on Onyx

- **Trade `#1` (revealed & verified):** `BTCUSDT` long, `+2.00R` (`+20000 bp`), commit height `1662923` → reveal height `1662948`, `VerifyTrade(1) == true` — [gnoweb receipt](https://onyx.testnets.gno.land/r/g1y792nwwzp98pg08g6z5fguvegkhvme5z5edsmg/tape:trade/1)
- **Trade `#2` (revealed & verified — filmed in demo video):** `BTC` long, `+2.00R` (`+20000 bp`), commit height `1685208` → reveal height `1685227`, `VerifyTrade(2) == true` — [gnoweb receipt](https://onyx.testnets.gno.land/r/g1y792nwwzp98pg08g6z5fguvegkhvme5z5edsmg/tape:trade/2)
- **Trade `#3` (sealed ghosted call — live proof of sealing & anti-hide-losses):** Committed at height `1688024` by `g1g6jpfcukkj8lls04tq94a6my8j694e6vgggev2` (`commitHash: f7eab8808e4310a97b355b4e700c20fb3d63ac38ac80d9f7be9f3ae42046354c`) with an auto-generated salt that was not saved — proving both that a sealed setup cannot be read or reversed on-chain and that unrevealed calls remain permanently visible under **Ghosted calls** (`0/1` commit-to-reveal ratio) — [gnoweb receipt](https://onyx.testnets.gno.land/r/g1y792nwwzp98pg08g6z5fguvegkhvme5z5edsmg/tape:trade/3) · [scorecard](https://nze-21.github.io/Tape/#/trader/g1g6jpfcukkj8lls04tq94a6my8j694e6vgggev2)

## Submission (DoraHacks)

- Name: Tape. Category: Realm.
- One-liner and description from the top of this file.
- This README names SignalBoard honestly and states the
  difference (sealed commits, full journal with R-multiples,
  reveal ratio). It never claims escrow, copy-trading, verified
  PnL, or an oracle.
