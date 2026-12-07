import { useState } from 'react';
import {
  Check,
  Copy,
  KeyRound,
  Lock,
  Shuffle,
  Unlock,
  Wallet,
} from 'lucide-react';
import {
  sendCommitTx,
  sendRevealTx,
  type WalletState,
} from '../lib/adena';
import type { GnoConfig } from '../lib/gnoRpc';
import {
  canonicalString,
  generateRandomSalt,
  parsePrice,
  sha256Hex,
  validateSetup,
  type Direction,
} from '../lib/tapeCrypto';

interface CommitViewProps {
  cfg: GnoConfig;
  wallet: WalletState;
  onConnectWallet: () => void;
  onTxSuccess: () => void;
}

export function CommitView({
  cfg,
  wallet,
  onConnectWallet,
  onTxSuccess,
}: CommitViewProps) {
  const [mode, setMode] = useState<'commit' | 'reveal'>('commit');

  // Commit state
  const [pair, setPair] = useState('BTCUSDT');
  const [direction, setDirection] = useState<Direction>('long');
  const [entry, setEntry] = useState('97450.50');
  const [stopLoss, setStopLoss] = useState('96000.00');
  const [takeProfit, setTakeProfit] = useState('100000.00');
  const [salt, setSalt] = useState('');
  const [canonical, setCanonical] = useState('');
  const [hash, setHash] = useState('');
  const [commitMsg, setCommitMsg] = useState<{ type: 'info' | 'win' | 'error'; text: string } | null>(null);
  const [copiedHash, setCopiedHash] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Reveal state
  const [rCommitId, setRCommitId] = useState('');
  const [rExit, setRExit] = useState('');
  const [rPair, setRPair] = useState('BTCUSDT');
  const [rDir, setRDir] = useState<Direction>('long');
  const [rEntry, setREntry] = useState('97450.50');
  const [rSl, setRSl] = useState('96000.00');
  const [rTp, setRTp] = useState('100000.00');
  const [rSalt, setRSalt] = useState('');
  const [revealMsg, setRevealMsg] = useState<{ type: 'info' | 'win' | 'error'; text: string } | null>(null);

  const handleComputeHash = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const cleanPair = pair.trim().toUpperCase();
      if (!salt) {
        throw new Error('Enter a secret salt (or click Generate) — you need the exact salt to reveal.');
      }
      const scaledEntry = parsePrice(entry);
      const scaledSl = parsePrice(stopLoss);
      const scaledTp = parsePrice(takeProfit);
      validateSetup(cleanPair, direction, scaledEntry, scaledSl, scaledTp);

      const canon = canonicalString(
        cleanPair,
        direction,
        scaledEntry,
        scaledSl,
        scaledTp,
        salt,
      );
      const digest = await sha256Hex(canon);
      setCanonical(canon);
      setHash(digest);
      setCommitMsg({
        type: 'win',
        text: 'Hash computed locally via WebCrypto SHA-256. Save your exact setup and salt — only this hash goes on-chain.',
      });
    } catch (err) {
      setCanonical('');
      setHash('');
      setCommitMsg({
        type: 'error',
        text: err instanceof Error ? err.message : String(err),
      });
    }
  };

  const handleSubmitCommit = async () => {
    if (!hash) {
      setCommitMsg({ type: 'error', text: 'Compute the SHA-256 hash first.' });
      return;
    }
    if (!wallet.connected) {
      setCommitMsg({
        type: 'error',
        text: 'Connect Adena wallet to sign Commit(hash). Tape never asks for seed phrases or private keys.',
      });
      return;
    }
    setSubmitting(true);
    setCommitMsg({ type: 'info', text: 'Waiting for Adena signature...' });
    try {
      await sendCommitTx(cfg.realmPath, wallet.address, hash);
      setCommitMsg({
        type: 'win',
        text: 'Commit transaction succeeded on-chain. Wait at least 10 blocks before revealing.',
      });
      onTxSuccess();
    } catch (err) {
      setCommitMsg({
        type: 'error',
        text: err instanceof Error ? err.message : String(err),
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitReveal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!wallet.connected) {
      setRevealMsg({
        type: 'error',
        text: 'Connect Adena wallet to sign Reveal(). Tape never asks for seed phrases or private keys.',
      });
      return;
    }
    try {
      const idTrim = rCommitId.trim();
      if (!/^\d+$/.test(idTrim) || Number(idTrim) <= 0) {
        throw new Error('Commit ID must be a positive whole number');
      }
      if (!rSalt) {
        throw new Error('Enter the exact salt used during Commit');
      }
      const cleanPair = rPair.trim().toUpperCase();
      const scaledEntry = parsePrice(rEntry);
      const scaledSl = parsePrice(rSl);
      const scaledTp = parsePrice(rTp);
      const scaledExit = parsePrice(rExit);
      validateSetup(cleanPair, rDir, scaledEntry, scaledSl, scaledTp);

      setSubmitting(true);
      setRevealMsg({ type: 'info', text: 'Waiting for Adena signature...' });
      await sendRevealTx(cfg.realmPath, wallet.address, {
        commitId: idTrim,
        pair: cleanPair,
        direction: rDir,
        entry: scaledEntry,
        stopLoss: scaledSl,
        takeProfit: scaledTp,
        salt: rSalt,
        exitPrice: scaledExit,
      });
      setRevealMsg({
        type: 'win',
        text: `Trade #${idTrim} revealed on-chain. Your scorecard and R-multiple are now updated.`,
      });
      onTxSuccess();
    } catch (err) {
      setRevealMsg({
        type: 'error',
        text: err instanceof Error ? err.message : String(err),
      });
    } finally {
      setSubmitting(false);
    }
  };

  const copyHash = async () => {
    if (!hash) return;
    try {
      await navigator.clipboard.writeText(hash);
      setCopiedHash(true);
      setTimeout(() => setCopiedHash(false), 1800);
    } catch {
      // ignore
    }
  };

  return (
    <div>
      <div className="section-kicker">CRYPTOGRAPHIC COMMIT-REVEAL // CLIENT-SIDE SHA-256</div>
      <h1 className="page-title">Seal &amp; Reveal Trade</h1>
      <p className="page-subtitle">
        Canonical format:{' '}
        <span className="mono break-all">pair|direction|entry|stopLoss|takeProfit|salt</span> (prices scaled by
        1,000,000).
      </p>

      {/* Mode Switcher */}
      <div style={{ display: 'flex', gap: 10, marginBottom: 20, flexWrap: 'wrap' }}>
        <button
          type="button"
          className={`btn ${mode === 'commit' ? 'btn-primary' : ''}`}
          onClick={() => setMode('commit')}
        >
          <Lock size={16} />
          1. Seal Commit
        </button>
        <button
          type="button"
          className={`btn ${mode === 'reveal' ? 'btn-primary' : ''}`}
          onClick={() => setMode('reveal')}
        >
          <Unlock size={16} />
          2. Reveal Trade
        </button>
      </div>

      {/* Wallet Notice */}
      {!wallet.connected && (
        <div className="alert alert-info" style={{ marginBottom: 20 }}>
          <Wallet size={18} style={{ flexShrink: 0, marginTop: 2 }} />
          <div style={{ flex: 1 }}>
            <div style={{ marginBottom: 8 }}>
              <strong>Read-only / Local Hash Mode:</strong> You can compute and verify SHA-256 commit
              hashes right now. To submit <span className="mono">Commit</span> or{' '}
              <span className="mono">Reveal</span> on-chain, connect the Adena browser extension
              (Tape never handles private keys or seed phrases).
            </div>
            <button type="button" className="btn" onClick={onConnectWallet}>
              <Wallet size={15} />
              Connect Adena
            </button>
          </div>
        </div>
      )}

      {mode === 'commit' ? (
        <section className="panel">
          <div className="panel-header">
            <h2 className="panel-title">
              <Lock size={18} style={{ color: 'var(--accent-cyan)' }} />
              Seal Setup Locally
            </h2>
            <span className="badge badge-neutral">6-decimal integer scale</span>
          </div>

          <form onSubmit={handleComputeHash} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div className="form-grid">
              <div>
                <label className="label" htmlFor="commit-pair">
                  Pair
                </label>
                <input
                  id="commit-pair"
                  className="input mono"
                  value={pair}
                  onChange={(e) => setPair(e.target.value)}
                  placeholder="BTCUSDT"
                  autoComplete="off"
                />
              </div>
              <div>
                <label className="label" htmlFor="commit-dir">
                  Direction
                </label>
                <select
                  id="commit-dir"
                  className="select mono"
                  value={direction}
                  onChange={(e) => setDirection(e.target.value as Direction)}
                >
                  <option value="long">long</option>
                  <option value="short">short</option>
                </select>
              </div>
              <div>
                <label className="label" htmlFor="commit-entry">
                  Entry Price
                </label>
                <input
                  id="commit-entry"
                  className="input mono"
                  inputMode="decimal"
                  value={entry}
                  onChange={(e) => setEntry(e.target.value)}
                  placeholder="97450.50"
                  autoComplete="off"
                />
              </div>
              <div>
                <label className="label" htmlFor="commit-sl">
                  Stop Loss
                </label>
                <input
                  id="commit-sl"
                  className="input mono"
                  inputMode="decimal"
                  value={stopLoss}
                  onChange={(e) => setStopLoss(e.target.value)}
                  placeholder="96000.00"
                  autoComplete="off"
                />
              </div>
              <div>
                <label className="label" htmlFor="commit-tp">
                  Take Profit
                </label>
                <input
                  id="commit-tp"
                  className="input mono"
                  inputMode="decimal"
                  value={takeProfit}
                  onChange={(e) => setTakeProfit(e.target.value)}
                  placeholder="100000.00"
                  autoComplete="off"
                />
              </div>
              <div>
                <label className="label" htmlFor="commit-salt">
                  Secret Salt
                </label>
                <div style={{ display: 'flex', gap: 8 }}>
                  <input
                    id="commit-salt"
                    className="input mono"
                    value={salt}
                    onChange={(e) => setSalt(e.target.value)}
                    placeholder="e.g. my-salt-1"
                    autoComplete="off"
                  />
                  <button
                    type="button"
                    className="btn"
                    onClick={() => setSalt(generateRandomSalt())}
                    title="Generate random salt"
                    aria-label="Generate random salt"
                  >
                    <Shuffle size={16} />
                  </button>
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <button type="submit" className="btn btn-primary">
                <KeyRound size={16} />
                Compute SHA-256 Hash
              </button>
              {hash && (
                <button
                  type="button"
                  className="btn btn-win"
                  onClick={handleSubmitCommit}
                  disabled={submitting || !wallet.connected}
                >
                  <Lock size={16} />
                  {wallet.connected ? 'Commit Hash via Adena' : 'Connect Adena to Commit'}
                </button>
              )}
            </div>
          </form>

          {commitMsg && (
            <div
              className={`alert ${
                commitMsg.type === 'error'
                  ? 'alert-error'
                  : commitMsg.type === 'win'
                    ? 'alert-win'
                    : 'alert-info'
              }`}
              style={{ marginTop: 16 }}
            >
              {commitMsg.text}
            </div>
          )}

          {hash && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginTop: 18 }}>
              <div>
                <div className="label">Canonical Pre-Image (Keep Secret Until Reveal)</div>
                <div className="code-box">{canonical}</div>
              </div>
              <div>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginBottom: 6,
                    gap: 8,
                  }}
                >
                  <span className="label" style={{ margin: 0 }}>
                    SHA-256 Commit Hash (Submitted On-Chain)
                  </span>
                  <button type="button" className="btn btn-ghost" onClick={copyHash}>
                    {copiedHash ? <Check size={15} /> : <Copy size={15} />}
                    {copiedHash ? 'Copied' : 'Copy Hash'}
                  </button>
                </div>
                <div className="code-box" style={{ borderColor: 'var(--win-border)' }}>
                  {hash}
                </div>
              </div>
            </div>
          )}
        </section>
      ) : (
        <section className="panel">
          <div className="panel-header">
            <h2 className="panel-title">
              <Unlock size={18} style={{ color: 'var(--win)' }} />
              Reveal Committed Trade
            </h2>
            <span className="badge badge-warn">Requires &gt; 10 blocks after commit</span>
          </div>

          <form onSubmit={handleSubmitReveal} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div className="form-grid">
              <div>
                <label className="label" htmlFor="rev-id">
                  Commit ID
                </label>
                <input
                  id="rev-id"
                  className="input mono"
                  inputMode="numeric"
                  value={rCommitId}
                  onChange={(e) => setRCommitId(e.target.value)}
                  placeholder="e.g. 8"
                />
              </div>
              <div>
                <label className="label" htmlFor="rev-exit">
                  Exit Price
                </label>
                <input
                  id="rev-exit"
                  className="input mono"
                  inputMode="decimal"
                  value={rExit}
                  onChange={(e) => setRExit(e.target.value)}
                  placeholder="e.g. 100000.00"
                />
              </div>
              <div>
                <label className="label" htmlFor="rev-pair">
                  Pair
                </label>
                <input
                  id="rev-pair"
                  className="input mono"
                  value={rPair}
                  onChange={(e) => setRPair(e.target.value)}
                />
              </div>
              <div>
                <label className="label" htmlFor="rev-dir">
                  Direction
                </label>
                <select
                  id="rev-dir"
                  className="select mono"
                  value={rDir}
                  onChange={(e) => setRDir(e.target.value as Direction)}
                >
                  <option value="long">long</option>
                  <option value="short">short</option>
                </select>
              </div>
              <div>
                <label className="label" htmlFor="rev-entry">
                  Entry Price
                </label>
                <input
                  id="rev-entry"
                  className="input mono"
                  inputMode="decimal"
                  value={rEntry}
                  onChange={(e) => setREntry(e.target.value)}
                />
              </div>
              <div>
                <label className="label" htmlFor="rev-sl">
                  Stop Loss
                </label>
                <input
                  id="rev-sl"
                  className="input mono"
                  inputMode="decimal"
                  value={rSl}
                  onChange={(e) => setRSl(e.target.value)}
                />
              </div>
              <div>
                <label className="label" htmlFor="rev-tp">
                  Take Profit
                </label>
                <input
                  id="rev-tp"
                  className="input mono"
                  inputMode="decimal"
                  value={rTp}
                  onChange={(e) => setRTp(e.target.value)}
                />
              </div>
              <div>
                <label className="label" htmlFor="rev-salt">
                  Salt
                </label>
                <input
                  id="rev-salt"
                  className="input mono"
                  value={rSalt}
                  onChange={(e) => setRSalt(e.target.value)}
                  placeholder="Exact salt used at commit"
                />
              </div>
            </div>

            <div>
              <button
                type="submit"
                className="btn btn-win"
                disabled={submitting || !wallet.connected}
              >
                <Unlock size={16} />
                {wallet.connected ? 'Reveal Trade via Adena' : 'Connect Adena to Reveal'}
              </button>
            </div>
          </form>

          {revealMsg && (
            <div
              className={`alert ${
                revealMsg.type === 'error'
                  ? 'alert-error'
                  : revealMsg.type === 'win'
                    ? 'alert-win'
                    : 'alert-info'
              }`}
              style={{ marginTop: 16 }}
            >
              {revealMsg.text}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
