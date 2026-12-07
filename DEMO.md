# Tape demo — the full flow on a local chain

**"Commit before the move. Reveal after. Proof, not screenshots."**

This is the exact demo run live on a local gnodev chain on
2026-12-04 (final code, 22/22 tests). Every command below is
copy-pasteable, and every expected output is what actually came
back. Total runtime: about 5 minutes (most of it is the 11 dummy
sends that advance the chain 11 blocks).

What the run proves, in order: deploy → 8 commits (hashes
computed in the shell, so the CLI hash path is proven against
the realm) → too-early reveal rejected → non-committer reveal
rejected → wrong-salt reveal rejected → 7 reveals with exact R
math (long win, long loss at SL, short win at TP, partial win,
short loss) → double reveal rejected → scorecards (win rate,
total R, commit-to-reveal ratio, streak) → leaderboard (5-trade
minimum) → VerifyTrade → all pages 0 non-ASCII → the demo
page's hash and qeval code verified against the live node.

## Setup (once)

```sh
export PATH="$HOME/.gno/bin:$PATH"        # gno v1.8.0 toolchain
export GNOROOT=$HOME/gno-src              # gnolang/gno clone, v1.8.0
```

Three throwaway local keys (alice, bob, carol) already exist
from the AfterVote/TavernMind runs — same keyring, same password
(`testpass123`, local demo only, never use
`-insecure-password-stdin` with a real key):

```sh
gnokey list
# alice  g18r43mzyzp0p9dwzasj29n2f0er2dqndrcamac3
# bob    g1w7a7rfdxv4atzvrjmvzkxym5s95u59tueg49w0
# carol  g1g9yv2ccu8pe6aznnmp6stszw8hdklnagqr6k48
```

Start `gnodev` from an **empty directory** (not from `r/tape`):

```sh
mkdir -p ~/gnodev-tape && cd ~/gnodev-tape
gnodev .   # serves gnoweb at http://127.0.0.1:8888, RPC at 127.0.0.1:26657
```

Then, in a second terminal, deploy the realm from the examples-tree
copy (the same copy the tests run from):

```sh
printf 'testpass123\n' | gnokey maketx addpkg -insecure-password-stdin \
  -pkgpath "gno.land/r/dev/tape" -pkgdir $HOME/gno-src/examples/gno.land/r/dev/tape \
  -gas-fee 200000ugnot -gas-wanted 120000000 -chainid dev -remote 127.0.0.1:26657 alice
# GAS USED: 76,476,371 | HEIGHT: 3
# TX HASH: c8g5nMUmb0qNIM1jr6N9BHuhDUuMaZgtGK7HjQSPAbI=
```

> **Deploy gas is lower than TavernMind's (76.5M vs 79.0M) and
> AfterVote's (84.8M).** The same `-gas-wanted 120000000
> -gas-fee 200000ugnot` covers it. Those numbers go in
> `scripts/deploy.sh` for Onyx.

> **Signature quirk:** the first call sent immediately after a
> deploy can fail with "unauthorized" (stale sequence — the
> deploy tx just landed). It is transient — wait a couple of
> seconds and retry the exact same command.

## How chain height works here (read this before filming)

gnodev chain height does **not** advance on wall-clock waiting
alone: a realm transaction is evaluated against the height of
the last committed block. The procedure is: **submit one dummy
tx** (a tiny `gnokey maketx send`) per block you want to
advance, **then do the height-sensitive action**. Tape's reveal
needs the chain at least 10 blocks past the commit, so this run
sends 11 dummy transactions after the commits and before the
reveals. (Same lesson as TavernMind's time-based phases, but
with heights instead of clocks.)

The dummy send uses flags, not positional arguments:

```sh
printf 'testpass123\n' | gnokey maketx send -insecure-password-stdin \
  -to g1w7a7rfdxv4atzvrjmvzkxym5s95u59tueg49w0 -send 1ugnot \
  -gas-fee 100000ugnot -gas-wanted 20000000 -chainid dev -remote 127.0.0.1:26657 alice
# HEIGHT: 19 | TX HASH: aaOiIPw+Fw2IGDTR7p+fRpkpf8VGQExkIvm+Qyd5mCg=
```

Reading realm state (no tx needed). **Note the DOT:**
`vm/qeval` wants `<pkgpath>.<expression>`, not a colon — a
colon fails with "expected <pkgpath>.<expression> syntax in
query input data". Address arguments must be
`address("g1...")` in the expression:

```sh
gnokey query vm/qeval --remote 127.0.0.1:26657 --data "gno.land/r/dev/tape.CommitCount()"
# (8 int64)
gnokey query vm/qeval --remote 127.0.0.1:26657 --data "gno.land/r/dev/tape.Leaderboard()"
gnokey query vm/qrender --remote 127.0.0.1:26657 --data "gno.land/r/dev/tape:trader/g18r43mzyzp0p9dwzasj29n2f0er2dqndrcamac3"
# (the gnoweb page http://127.0.0.1:8888/r/dev/tape renders the same output)
```

## The demo

All commands below use a `call` helper (paste it once), a
`dummy` helper, and an `h` (hash) helper. The hash helper is
the cross-implementation proof: it builds the canonical string
in the shell (`printf '%s'` — no trailing newline, or the hash
will not match) and hashes it with `sha256sum`. Every commit
below uses a shell-computed hash, and every reveal uses the
same values — the realm accepting all 7 reveals proves the
shell, the realm, and (see the hash check below) the demo page
all implement the same canonical format.

```sh
call() { local key="$1"; shift; printf 'testpass123\n' | gnokey maketx call -insecure-password-stdin -pkgpath "gno.land/r/dev/tape" "$@" -gas-fee 100000ugnot -gas-wanted 20000000 -chainid dev -remote 127.0.0.1:26657 "$key" 2>&1 | grep -E "^\(|GAS USED|HEIGHT|TX HASH|Error|error|Data:" | head -6; }
dummy() { printf 'testpass123\n' | gnokey maketx send -insecure-password-stdin -to g1w7a7rfdxv4atzvrjmvzkxym5s95u59tueg49w0 -send 1ugnot -gas-fee 100000ugnot -gas-wanted 20000000 -chainid dev -remote 127.0.0.1:26657 alice 2>&1 | grep -E "HEIGHT|TX HASH" | head -2; }
h() { printf '%s' "$1|$2|$3|$4|$5|$6" | sha256sum | cut -d' ' -f1; }
```

Prices are scaled by 1,000,000 (6 decimals): BTC 97,450.50 =
97450500000, ETH 3,200.25 = 3200250000.

### 1. Eight commits (hashes computed in the shell)

```sh
H1=$(h BTCUSDT long 97450500000 96000000000 100000000000 alice-1)
# d5fdda3e91c8ec2d355cd6b3baaf8cfe386df4e8039ad0db32706286613ed3c5
H2=$(h BTCUSDT long 97450500000 96000000000 100000000000 alice-2)
# 1a6499321d1426e675197e091dffb184c1d2d1e9815dca28bc880edb75af3bfc
H3=$(h ETHUSDT short 3200250000 3350000000 3000000000 alice-3)
# 513d9c44c16f1e513faa839e494346a1605775eab2c0e4683599852193a6efaf
H4=$(h BTCUSDT long 97450500000 96000000000 100000000000 alice-4)
# f59b9ce08bafcb1755c512bf33b653805212f7af9b8c095df88d0e41483a68f4
H5=$(h BTCUSDT long 97450500000 96000000000 100000000000 alice-5)
# 688f1d821c667f9a81e3e1424fbb1e26c965567f8e9e744e560a75a25cac0983
H6=$(h BTCUSDT long 97450500000 96000000000 100000000000 alice-6)
# 41e3080e64cb8a5c5a0a5367f61c867b1f46d92c72a8114d1e0bb3a66d58d57e
H7=$(h ETHUSDT short 3200250000 3350000000 3000000000 bob-1)
# d4b0b19d1ff6685d4ab6127d5398a4a2d6ffdbcc292b7a0c72bc6cb16fe758f8
H8=$(h BTCUSDT long 97450500000 96000000000 100000000000 bob-2)
# 5294a65946ba15d758ce98d70536c7384ee1daf926af26be881c048b7ff4550b

call alice -func "Commit" -args "$H1"   # (1 int64) | GAS 4,547,125 | HEIGHT 3  | TX tfA+pnVCY+vEpYUKvWyrln+iyDJvcGHL+zSd4Ri+vU8=
call alice -func "Commit" -args "$H2"   # (2 int64) | GAS 4,782,194 | HEIGHT 5  | TX EU14R6WDwMHFCB2/KpPvkQNx8utFpEMht+wivfIFQbw=
call alice -func "Commit" -args "$H3"   # (3 int64) | GAS 5,302,329 | HEIGHT 7  | TX dcrBn53AKyhB+CiguAofVRnytCx1NgSq35dsl7CFN6E=
call alice -func "Commit" -args "$H4"   # (4 int64) | GAS 5,879,536 | HEIGHT 9  | TX iyG3+F5/WAIUVjR3+4GGy7F1Mz0HqX70+1cCCMvycuk=
call alice -func "Commit" -args "$H5"   # (5 int64) | GAS 5,823,837 | HEIGHT 11 | TX 6F/64ytIvGg3IiG5my/q2+G4PFtZzVn+aqqFUXbgtqw=
call alice -func "Commit" -args "$H6"   # (6 int64) | GAS 6,456,652 | HEIGHT 13 | TX Z6MSh4FBdO7y6nPl/LWZKEEX4s5XEQITmKtaV/WbK+c=
call bob   -func "Commit" -args "$H7"   # (7 int64) | GAS 6,408,327 | HEIGHT 15 | TX NFiHbn9cIMUg3CwvPZLwxRh7vCK9O6y2M3RKUSDoCE8=
call bob   -func "Commit" -args "$H8"   # (8 int64) | GAS 6,396,528 | HEIGHT 17 | TX cCW36nzW1mJngGe0IVnyVp3NrxYtLtZ7uyRzyaI52r4=
# CommitCount() -> (8 int64)
```

Only the hashes went on-chain. `GetTrade(6)` at this point
shows the id, trader, hash, and commit height — no pair, no
prices, no direction. The setup is sealed.

### 2. Too-early reveal is rejected on-chain

```sh
call alice -func "Reveal" -args 6 -args "BTCUSDT" -args "long" -args 97450500000 -args 96000000000 -args 100000000000 -args "alice-6" -args 100000000000
# --= Error =--
# Data: reveal is too early: wait at least 10 blocks after the commit
# GAS USED: 3,497,311 (a failed tx still costs gas)
```

### 3. Advance 11 blocks, then the other two rejections

```sh
for i in $(seq 1 11); do dummy; done   # heights 19..39

# Bob tries to reveal alice's trade 1:
call bob -func "Reveal" -args 1 -args "BTCUSDT" -args "long" -args 97450500000 -args 96000000000 -args 100000000000 -args "alice-1" -args 100000000000
# --= Error =--
# Data: only the trader who committed this trade can reveal it

# Alice reveals trade 1 with the wrong salt:
call alice -func "Reveal" -args 1 -args "BTCUSDT" -args "long" -args 97450500000 -args 96000000000 -args 100000000000 -args "wrong-salt" -args 100000000000
# --= Error =--
# Data: reveal does not match the commit
```

### 4. Seven reveals — the R math, live

```sh
# Alice trade 1: long BTC, exit 100000 (TP). Risk 1450500000, reward 2549500000 -> +17576 bp = +1.75R, win.
call alice -func "Reveal" -args 1 -args "BTCUSDT" -args "long" -args 97450500000 -args 96000000000 -args 100000000000 -args "alice-1" -args 100000000000
# (17576 int64) | GAS 6,548,265 | HEIGHT 41 | TX H/fP/7MjNUyUowRUGPMemmdsMKHA6fvnaWFIPD5GiKg=

# Alice trade 2: long BTC, exit 96000 (SL). Reward -1450500000, risk 1450500000 -> -10000 bp = -1.00R, loss.
call alice -func "Reveal" -args 2 -args "BTCUSDT" -args "long" -args 97450500000 -args 96000000000 -args 100000000000 -args "alice-2" -args 96000000000
# (-10000 int64) | GAS 6,551,225 | HEIGHT 43 | TX HKHJT3U95LML1m/UwkuVsPCFdG/fUOab/lOrumNPZOU=

# Alice trade 3: short ETH, exit 3000 (TP). Risk 149750000, reward 200250000 -> +13372 bp = +1.33R, win.
call alice -func "Reveal" -args 3 -args "ETHUSDT" -args "short" -args 3200250000 -args 3350000000 -args 3000000000 -args "alice-3" -args 3000000000
# (13372 int64) | GAS 6,540,711 | HEIGHT 45 | TX 8WJTFwq4x68y+tkgikhIedYRhjCgb9VuDjutP9KnR+8=

# Alice trade 4: long BTC, exit 98500 (partial). Reward 1049500000, risk 1450500000 -> +7235 bp = +0.72R, win.
call alice -func "Reveal" -args 4 -args "BTCUSDT" -args "long" -args 97450500000 -args 96000000000 -args 100000000000 -args "alice-4" -args 98500000000
# (7235 int64) | GAS 6,553,109 | HEIGHT 47 | TX GBriV8uHFj23PpBmhcE7J708lHyzMHdo+F4l4Mvh5T8=

# Alice trade 5: long BTC, exit 100000 (TP) -> +17576 bp = +1.75R, win.
call alice -func "Reveal" -args 5 -args "BTCUSDT" -args "long" -args 97450500000 -args 96000000000 -args 100000000000 -args "alice-5" -args 100000000000
# (17576 int64) | GAS 6,491,897 | HEIGHT 49 | TX Fyai8n+PDAL/p5eUyGYwVuxRh75G0bG8v3ksGSEj/1c=

# Bob trade 7: short ETH, exit 3400 (past SL). Reward -199750000, risk 149750000 -> -13338 bp = -1.33R, loss.
call bob -func "Reveal" -args 7 -args "ETHUSDT" -args "short" -args 3200250000 -args 3350000000 -args 3000000000 -args "bob-1" -args 3400000000
# (-13338 int64) | GAS 6,484,736 | HEIGHT 51 | TX y+5tDpjO7qq/2Ds4esuYtPID3Y4ceY53LUz4zfuYWdg=

# Bob trade 8: long BTC, exit 100000 (TP) -> +17576 bp = +1.75R, win.
call bob -func "Reveal" -args 8 -args "BTCUSDT" -args "long" -args 97450500000 -args 96000000000 -args 100000000000 -args "bob-2" -args 100000000000
# (17576 int64) | GAS 6,555,483 | HEIGHT 53 | TX AogYLlW2ZHZl7AVYaxqiMNSrFivZPdinpMX0lCEHZNM=

# Double reveal of trade 1:
call alice -func "Reveal" -args 1 -args "BTCUSDT" -args "long" -args 97450500000 -args 96000000000 -args 100000000000 -args "alice-1" -args 100000000000
# --= Error =--
# Data: this trade has already been revealed
```

> **R-math note:** trade 1 returns 17576, not 17577.
> 2549500000 * 10000 / 1450500000 = 17576.97..., and integer
> division truncates — the realm is right, the rough mental
> math was wrong. All R values above are the realm's exact
> outputs.

### 5. Scorecards, leaderboard, verification

```sh
# GetTrader(alice):
# g18r43mzyzp0p9dwzasj29n2f0er2dqndrcamac3|6|5|83|4|1|0|80|45759|9151|17576|-10000|3
# 6 commits, 5 reveals, ratio 83%, 4 wins, 1 loss, 0 breakeven,
# win rate 80%, total R +45759 bp = +4.57R, avg +9151 bp = +0.91R,
# best +17576, worst -10000, streak +3 (trades 3, 4, 5 all wins).

# GetTrader(bob):
# g1w7a7rfdxv4atzvrjmvzkxym5s95u59tueg49w0|2|2|100|1|1|0|50|4238|2119|17576|-13338|1
# 2 commits, 2 reveals, ratio 100%, 1 win, 1 loss, win rate 50%,
# total R +4238 bp = +0.42R, streak +1.

# Leaderboard():
# 1|g18r43mzyzp0p9dwzasj29n2f0er2dqndrcamac3|45759|4|1|80|5
# Only alice qualifies: bob has 2 revealed trades, below the 5-trade minimum.

# RecentTrades(10): newest first, trade 8 down to trade 1, trade 6 (unrevealed) excluded.

# VerifyTrade(1) -> (true bool)   VerifyTrade(6) -> (false bool)   VerifyTrade(99) -> (false bool)

# GetTrade(1): id 1, trader alice, commitHash d5fdda3e... (the shell-computed H1),
# commitHeight 3, revealHeight 41, rbp 17576, result win.
# GetTrade(6): id 6, trader alice, commitHash 41e3080e..., commitHeight 13, revealed false -
# no pair, no prices, no direction. The setup is still sealed.
```

### 6. ASCII check on the live pages

```sh
for p in "" "trader/g18r43mzyzp0p9dwzasj29n2f0er2dqndrcamac3" "trader/g1w7a7rfdxv4atzvrjmvzkxym5s95u59tueg49w0" "trade/1" "trade/6"; do
  gnokey query vm/qrender --remote 127.0.0.1:26657 --data "gno.land/r/dev/tape:$p" 2>/dev/null \
    | sed -n '2,$p' > /tmp/tape-page.txt
  echo "path='$p': non-ASCII lines=$(LC_ALL=C grep -cP '[^\x00-\x7F]' /tmp/tape-page.txt || true)"
done
# path='': non-ASCII lines=0
# path='trader/...alice': non-ASCII lines=0
# path='trader/...bob': non-ASCII lines=0
# path='trade/1': non-ASCII lines=0
# path='trade/6': non-ASCII lines=0
```

The dashboard shows the leaderboard (alice 4.57R) and the
recent trades table with prices rendered as decimals
(97450.500000) and R as units (1.75R, -1.33R, 0.72R).

## Demo page hash check (done before the live run)

The page's `canonicalString` + `parsePrice` functions were
extracted from `demo/index.html` and run in Node against shell
`sha256sum` for three setups — identical canonical strings and
identical hashes:

```
BTCUSDT|long|97450500000|96000000000|100000000000|my-salt-1 => 36704c811f89434d5b051cafe49bcc74b6eed7a3cc97a1f08b879ea217aaf173
ETHUSDT|short|3200250000|3350000000|3000000000|s2 => 6ac0f128369b6f86cab80974bf0da0acf0f7101271383d444dd945f14eb01e91
SOLUSDT|long|180500000|175000000|200000000|x => c572e118adeb0cccc959dd6466455e105b5587e2f4d069db3d551475eb01c43e
```

The live run then proved the third side: the shell-computed
hashes above were committed and revealed successfully, so the
realm implements the same format. Shell, page, and realm all
agree.

The page's `qeval()` was also verified against this live node:
its parsing was fixed after the first check caught a real bug —
ABCI returns qeval values Go-style, `("..." string)` /
`(8 int64)`, not plain JSON — and the extracted function then
returned clean values for `GetTrader`, `Leaderboard`,
`RecentTrades(2)`, `CommitCount`, and `VerifyTrade(1)`.

`demo/index.html` is syntax-checked (no unclosed tags, no
external refs) and fully ASCII (0 non-ASCII characters). It was
**not rendered in a browser** — Nonso should eyeball it before
filming.

## Running the tests

```sh
export PATH="$HOME/.gno/bin:$PATH" GNOROOT=$HOME/gno-src
rm -rf $HOME/gno-src/examples/gno.land/r/dev/tape
mkdir -p $HOME/gno-src/examples/gno.land/r/dev/tape
cp tape-mvp/r/tape/* $HOME/gno-src/examples/gno.land/r/dev/tape/
cd $HOME/gno-src/examples/gno.land/r/dev/tape
gno test ./    # 22/22 pass, gno v1.8.0
```

Tests: commit guards, commit storage, long/short win and loss,
breakeven, R math (partial wins, beyond -1R, formatting),
wrong-salt and wrong-setup reveals rejected, double reveal
rejected, non-committer reveal rejected, too-early reveal
rejected (including the 9-vs-11 block boundary), reveal guards,
trader stats (win rate, total R, ratio), streaks, leaderboard
ordering + 5-trade minimum, VerifyTrade, recent trades, Render
ASCII check, ghosted list (commit-without-reveal appears, a
revealed commit does not, no cross-trader leakage, no setup in
the output), typed getter (values match the string getter
exactly, zero stats for an unknown trader).

## Deviations from the brief (both documented in README.md)

1. **Commit takes only the hash.** The brief's Commit
   signature listed the plaintext setup alongside the hash.
   Transaction arguments are public on-chain, so submitting
   plaintext in the commit would publish the setup and defeat
   the sealing entirely. Setup validation moved to reveal time
   (and to the frontend before hashing).
2. **Block height is `runtime.ChainHeight()`.** The brief
   wrote `cur.Height()`, but the `realm` interface has no
   `Height()` method in gno v1.8.0.

## Onyx deploy (LIVE on `onyx-1`, Dec 6, 2026)

Deployed via `scripts/deploy.sh`:
`gnokey maketx addpkg` with pkgpath
`gno.land/r/g1y792nwwzp98pg08g6z5fguvegkhvme5z5edsmg/tape`, chainid `onyx-1`, remote
`https://rpc.onyx.testnets.gno.land:443`, `-gas-wanted 120000000
-gas-fee 200000ugnot` — live at https://onyx.testnets.gno.land/r/g1y792nwwzp98pg08g6z5fguvegkhvme5z5edsmg/tape
(deploy tx `SXbcjLxnbVFEr9Z0jjv86T8iDdRDV9b5Ywnd7Qczhfs=`, gas `70,745,883`, height `1662862`). Verified: tx on the
Onyx RPC, gnoweb page 200, `$source` 200, package in VM state, and live Commit + Reveal smoke test passed.

## Verification checklist (this run)

| Step | Tx return | Realm state | Verified |
|---|---|---|---|
| Deploy | gas 76,476,371, height 3 | gnoweb 200 | yes |
| 8 commits (shell hashes) | IDs 1-8, heights 3-17 | CommitCount 8 | yes |
| Too-early reveal | aborted, "reveal is too early" | commit unchanged | yes |
| 11 dummy sends | heights 19-39 | all commits 10+ blocks old | yes |
| Non-committer reveal | aborted, "only the trader who committed" | commit unchanged | yes |
| Wrong-salt reveal | aborted, "reveal does not match the commit" | commit unchanged | yes |
| Reveal 1 (long win) | +17576, height 41 | win, R +1.75R | yes |
| Reveal 2 (long loss at SL) | -10000, height 43 | loss, R -1.00R | yes |
| Reveal 3 (short win at TP) | +13372, height 45 | win, R +1.33R | yes |
| Reveal 4 (partial win) | +7235, height 47 | win, R +0.72R | yes |
| Reveal 5 (long win) | +17576, height 49 | win, R +1.75R | yes |
| Reveal 7 (short loss past SL) | -13338, height 51 | loss, R -1.33R | yes |
| Reveal 8 (long win) | +17576, height 53 | win, R +1.75R | yes |
| Double reveal | aborted, "already been revealed" | trade unchanged | yes |
| Scorecard alice | — | 6/5, 83%, 4W/1L, 80%, +4.57R, streak +3 | yes |
| Scorecard bob | — | 2/2, 100%, 1W/1L, 50%, +0.42R, streak +1 | yes |
| Leaderboard | — | alice only (bob below 5-trade min) | yes |
| VerifyTrade | — | true / false / false | yes |
| Trade 6 unrevealed | — | no setup in receipt or state | yes |
| ASCII on live pages | — | 0 non-ASCII lines on all 5 pages | yes |
| Demo page hash (node vs sha256sum) | — | identical for 3 setups | yes |
| Demo page qeval parsing (live node) | — | clean values for 5 queries | yes |
| Demo page rendered in a browser | — | NOT done — eyeball before filming | no |
| Onyx deploy | — | NOT run (gated) | no |

## Patch verification (Dec 4, 2026) — ghosted list + typed getters

Two additions, core commit/reveal/R-math untouched:
`GhostedCommits(addr)` (`id|height|time`, newest first) plus a
"Ghosted calls" section on the trader page (ID, height, time,
commit hash — never the setup), and `GetTraderStats(addr)`
returning the typed `TraderStats` struct for realms that import
Tape. `GetTrader` is unchanged.

### Tests: 22/22 from a fresh unzip

Rebuilt zip, unzipped to a temp dir, realm copied to the
examples tree, `gno test ./` — 22/22 pass, `gno fmt` clean.
New: `TestGhostedCommits` (ghost appears, revealed commit does
not, no cross-trader leakage, no setup in the output) and
`TestTypedGetters` (typed values match the string getter
exactly, zero stats for an unknown trader). `TestRenderASCII`
now also asserts the ghosted section appears on the trader page
with the commit hash and never the pair.

### Live run (clean chain, second run)

Deploy: gas **76,476,371**, height 3, tx
`KRh9qtgZHargDuOiXyd96H+W8uPqTcZ+eHAgY6bSIUo=`.

- Alice commits (hashes computed in the shell): #1 ETH short
  (3500/3600/3200, salt patch-salt-2, hash
  `a35459f8...`), Bob commits #2 SOL long (150/140/170, salt
  patch-salt-3, hash `902b817d...`). Both stay ghosts.
- `GhostedCommits(alice)` -> `("1|3|1796409201" string)`,
  `GhostedCommits(bob)` -> `("2|5|1796409202" string)`,
  `GhostedCommits(carol)` -> `("" string)`.
- Alice reveals #1 to TP (3200): **+30000 bp = +3.00R**, tx
  `dV5ttk31TgpJePyWblhXGTafBFx7by3RueqIXdZjzFs=`, height 29.
  `GhostedCommits(alice)` is now empty; bob unchanged.
- `GetTraderStats(alice)` ->
  `(struct{("g18r43..." .uverse.address),(1 int64),(1 int64),(1 int64),(0 int64),(0 int64),(30000 int64),(30000 int64),(30000 int64),(1 int64)} gno.land/r/dev/tape.TraderStats)`
  — matches `GetTrader(alice)` =
  `g18r43...|1|1|100|1|0|0|100|30000|30000|30000|30000|1`
  exactly. Bob: struct `(1,0,0,0,0,0,0,0,0,0)` matches
  `g1w7a7...|1|0|0|0|0|0|0|0|0|0|0|0`.
- Live trader pages: Alice's page shows the Ghosted calls
  section while the ghost is live and the revealed trade in
  History after; Bob's page lists ghost #2 with its hash and
  never the pair SOLUSDT. ASCII check: **0 non-ASCII lines on
  all 5 live pages** (dashboard, both trader pages, trade/1,
  trade/2).

The same ghost lifecycle was also verified on the first
(autodeployed, see below) chain: Alice with 2 ghosts + 1
revealed trade — `GhostedCommits(alice)` returned both ghosts
newest first, revealing #1 left only #2, and both trader pages
rendered the Ghosted calls section with hashes and no setup.

### Cross-realm consumer smoke test (live)

A minimal consumer realm (in `/tmp/tape-consumer`, NOT in the
zip) importing `gno.land/r/dev/tape` and calling
`tape.GetTraderStats` in its own logic. Deployed: gas
6,326,638, height 31, tx
`mtWpHw/EV0ShOkyl8c5krbmCn8d6rT45bucQcWKMp9Q=`.

- `consumer.Qualifies(alice)` -> `(false bool)` — 1 reveal is
  below the 5-trade bar. Correct.
- `consumer.Summary(alice)` -> `("1|1|1|30000" string)` —
  the consumer read Tape's typed stats directly and returned
  Alice's real numbers, matching Tape's own getters exactly.
- `consumer.Qualifies(bob)` -> `(false bool)`,
  `consumer.Summary(bob)` -> `("1|0|0|0" string)`. Correct.

### Two honest notes from the live runs

1. **Sequence race right after deploy.** On the clean chain,
   Alice's first commit immediately after the deploy failed
   with "signature verification failed" — gnokey signed it
   with the pre-deploy account sequence because the deploy tx
   had not committed yet. It is a client timing race, not a
   realm error: re-running the same commit worked. If it
   happens on Nonso's run, just re-run the commit.
2. **gnodev discovery mode auto-deploys.** On the first run,
   a readiness `curl` to the gnoweb page (`/r/dev/tape`)
   before `addpkg` caused gnodev to resolve and deploy the
   realm from the examples tree on demand — so the explicit
   `addpkg` then failed with "package already exists" and
   printed HEIGHT 0 with no tx hash. The auto-deployed code
   was the patched code (proven by `qfuncs` showing
   `GetTraderStats` and `GhostedCommits`), and all functional
   checks on that chain are valid — but the deploy gas there
   was not measured. The clean second run above is the
   measured deploy. Lesson for filming: deploy first, then
   load the gnoweb page.

### Patch checklist

| Step | Result | Verified |
|---|---|---|
| Tests from fresh unzip | 22/22 pass, fmt clean | yes |
| Deploy (patched code) | gas 76,476,371, height 3, tx KRh9qtgZ... | yes |
| GhostedCommits before reveal | alice 1 ghost, bob 1 ghost, carol empty | yes |
| Reveal ghost to TP | +30000 bp, height 29, tx dV5ttk31... | yes |
| GhostedCommits after reveal | alice empty, bob unchanged | yes |
| GetTraderStats vs GetTrader | struct matches string exactly, both traders | yes |
| Trader pages (live) | Ghosted calls section, hash shown, no setup | yes |
| ASCII on live pages | 0 non-ASCII lines on all 5 pages | yes |
| Cross-realm consumer | deployed, Summary(alice) `1|1|1|30000` | yes |
| Demo page rendered in a browser | NOT done — eyeball before filming | no |
| Onyx deploy | NOT run (gated) | no |
