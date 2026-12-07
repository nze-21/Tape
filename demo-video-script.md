# Tape — demo video script (90-120 seconds)

**Tone:** direct, no hype. One trader, one trade, the proof on
screen. Male American voiceover (Overrun style), normal pace.

## Shot list

**0:00-0:08 — The problem.** Screen recording of a crypto
Telegram/X feed: a PnL screenshot, then the same account's
deleted post. Voiceover: "Everybody's a genius after the
candle moves. Screenshots can be faked. Deleted calls never
happened. Tape fixes that."

**0:08-0:20 — The commit.** demo/index.html, wallet connected.
The trader fills in a BTC long: entry 97,450.50, stop loss
96,000, take profit 100,000, salt "my-salt-1". Clicks
"Compute hash". The canonical string and the sha256 hash
appear on screen. Clicks "Commit hash on-chain". Voiceover:
"Before the trade, you commit only the hash. Nobody can see
your setup. Nobody can copy it."

**0:20-0:35 — The move.** A BTC chart: the candle runs up
through 100,000. A clock/height counter shows blocks passing.
Voiceover: "The call is locked in at this block height. The
candle moves. Your setup was already on-chain."

**0:35-0:55 — The reveal.** Back on the page: the trader
enters commit ID 1, the same setup, the same salt, exit price
100,000. Clicks "Reveal". Voiceover: "After the trade closes,
you reveal. The realm re-hashes and checks it against the
commit. If one number is wrong, it rejects it."

**0:55-1:15 — The scorecard.** The gnoweb receipt
(`gnoweb/.../tape:trade/1`) on screen: hash, commit height,
reveal height, R +1.00R, [VERIFIED]. Then the trader scorecard
(`trader/<address>`): commits, reveals, commit-to-reveal
ratio, win rate, total R. Voiceover: "The receipt is public
forever. And the ratio is the part nobody can hide: every
commit you never reveal counts against you."

**1:15-1:30 — The close.** Dashboard with the leaderboard.
Voiceover: "Tape. Proof, not screenshots. One realm, no
backend — every trade is two transactions." End card: realm
path + repo link.

## Filming notes

- Record the commit and the reveal against the Onyx testnet
  deployment (Dec 9-10), not gnodev, so the gnoweb receipt is
  a real public URL.
- The 10-block gap is real: film the commit, then the chart
  move, then the reveal — the gap is the story, not dead air.
- Keep the hash and the canonical string on screen long enough
  to read (2+ seconds each).
- If a reveal is rejected on camera (wrong salt), keep it in:
  it proves the verification works. Then reveal correctly.
