#!/bin/bash
# Tape — Onyx testnet deploy commands.
#
# DO NOT RUN until Nonso gives the go-ahead for this deploy.
# Target deploy window: Dec 9-10, 2026. Deployed realms are
# immutable: any code change after this needs a new path
# (gno.land/r/<deployer>/tape/v2), so get the MVP right first
# (run the tests, read DEMO.md, eyeball demo/index.html).
#
# How to run: copy the commands below into a terminal on the PC
# with the gno toolchain and a funded deployer key. Replace
# <deployer> with your own g1... address in the pkgpath.
# NEVER paste a seed phrase or mnemonic anywhere; only the
# g1... address is shareable.
#
# After deploying, verify before submitting:
#   1. The deploy tx is visible on the Onyx RPC.
#   2. The gnoweb page returns 200:
#      https://onyx.testnets.gno.land/r/<deployer>/tape
#   3. The $source page returns 200.
#   4. The package is in VM state (gnokey query vm/qfile).
#      Onyx once accepted a deploy tx but never stored the
#      package (Pip shelter, Dec 2, 2026) - a tx hash alone is
#      NOT proof of deployment.

set -e
export PATH="$HOME/.gno/bin:$PATH"
export GNOROOT=$HOME/gno-src

# --- 1. Deploy the realm to Onyx ---
# Gas starting point from the TavernMind (79.0M) and AfterVote
# (84.8M) gnodev deploys and the Tape gnodev deploy gas in
# DEMO.md (adjust if the real deploy gas differs). The first
# attempt with too little -gas-wanted fails in simulation; the
# fee must cover the block gas price (1ugnot/1000gas on Onyx).
printf 'testpass123\n' | gnokey maketx addpkg -insecure-password-stdin \
  -pkgpath "gno.land/r/<deployer>/tape" \
  -pkgdir "$HOME/gno-src/examples/gno.land/r/dev/tape" \
  -gas-fee 200000ugnot -gas-wanted 120000000 \
  -chainid onyx-1 -remote https://rpc.onyx.testnets.gno.land:443 \
  <deployer-key-name>

# --- 2. Verify the deployment ---
# gnoweb page (expect HTTP 200):
#   curl -s -o /dev/null -w "%{http_code}\n" \
#     https://onyx.testnets.gno.land/r/<deployer>/tape
# Package in VM state (expect the file list, not an error):
#   gnokey query vm/qfile --remote https://rpc.onyx.testnets.gno.land:443 \
#     --data "gno.land/r/<deployer>/tape"
# Dashboard render (expect the Tape dashboard):
#   gnokey query vm/qrender --remote https://rpc.onyx.testnets.gno.land:443 \
#     --data "gno.land/r/<deployer>/tape:"

# --- 3. Smoke-test a trade on Onyx (optional, testnet funds only) ---
# Commit a hash with one funded key, wait 11 blocks, reveal with
# the same setup and confirm the scorecard moves. The exact
# commands are in DEMO.md (the gnodev run is the reference).
# Remember: the commit submits ONLY the hash - never the plaintext
# setup. The plaintext goes on-chain only at reveal time.
