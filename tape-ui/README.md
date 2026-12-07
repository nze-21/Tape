# Tape UI — Proof, Not Screenshots

Static React (Vite + TypeScript) frontend for the **Tape** on-chain trading journal realm on Gno.

- **Zero backend / zero server:** Reads live realm state directly from a Gno RPC endpoint via `vm/qeval` (`abci_query`).
- **Client-side cryptographic sealing:** Computes `SHA-256(pair|direction|entry|stopLoss|takeProfit|salt)` in the browser using WebCrypto with 6-decimal integer price scaling (`1,000,000`).
- **Adena wallet only:** On-chain `Commit` and `Reveal` calls go through `window.adena.DoContract` only when you connect Adena. The app never asks for, accepts, or stores seed phrases or private keys.

## Views

- **Dashboard (`#/`)**: Live commit count, revealed feed, qualified leaders KPI strip, command search (jump to trader `g1...` or trade `#ID`, or filter pairs), recent revealed trades table (newest first), and Top Movers preview.
- **Leaderboard (`#/leaderboard`)**: Qualified traders (minimum 5 revealed trades) ranked by total R with heatmap performance bars.
- **Trader Scorecard (`#/trader/<address>`)**: Win rate, total R, average R, best/worst trade, current streak, commit-to-reveal ratio bar, **Ghosted Calls** (unrevealed commits with block height, time, and sealed commit hash), and revealed history.
- **Commit & Reveal (`#/commit`)**: Local setup validation, canonical pre-image preview, WebCrypto SHA-256 hash generator, and Adena `Commit` / `Reveal` execution.
- **Trade Receipt (`#/trade/<id>`)**: Full on-chain trade receipt (`GetTrade`) + cryptographic proof badge (`VerifyTrade`).
- **Verify (`#/verify`)**: Enter any trade ID to verify whether its revealed setup + salt re-hashes to its original on-chain commit (`true` / `false`).

## Prerequisites (Local Dev Chain)

Run a local `gnodev` node with `gno.land/r/dev/tape` deployed (see `DEMO.md` in `tape-mvp` for the exact commands):

- RPC endpoint: `http://127.0.0.1:26657`
- Default realm path: `gno.land/r/dev/tape`
- Chain ID: `dev`

You can change the RPC URL, realm path, or chain ID at any time using the gear icon in the top bar.

## Run Locally

```bash
cd tape-ui
npm install
npm run dev
```

Open `http://localhost:5173` in your browser.

## Production Build

```bash
cd tape-ui
npm run build
```

The static production bundle is emitted to `tape-ui/dist/`. Preview it locally with:

```bash
npm run preview
```

## Publishing the Static Build to GitHub Pages

`vite.config.ts` is configured with `base: './'` and hash routing (`#/...`), so the static `dist/` folder works directly on GitHub Pages under any repository subpath without server-side rewrites.

### Option 1: GitHub Actions (Recommended)

1. Push `tape-ui/` to a GitHub repository.
2. In GitHub: **Settings → Pages → Build and deployment → Source → GitHub Actions**.
3. Add `.github/workflows/deploy-pages.yml`:

```yaml
name: Deploy Tape UI to GitHub Pages

on:
  push:
    branches: [main]
  workflow_dispatch:

permissions:
  contents: read
  pages: write
  id-token: write

jobs:
  build-and-deploy:
    environment:
      name: github-pages
      url: ${{ steps.deployment.outputs.page_url }}
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
      - working-directory: tape-ui
        run: npm ci && npm run build
      - uses: actions/upload-pages-artifact@v3
        with:
          path: tape-ui/dist
      - id: deployment
        uses: actions/deploy-pages@v4
```

### Option 2: Manual `gh-pages` Branch

```bash
cd tape-ui
npm run build
# Push the contents of dist/ to the gh-pages branch, then select
# Branch: gh-pages / (root) in Settings -> Pages.
```
