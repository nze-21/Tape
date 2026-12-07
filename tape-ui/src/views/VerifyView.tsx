import { useState } from 'react';
import { ArrowUpRight, Search, ShieldAlert, ShieldCheck } from 'lucide-react';
import {
  fetchTrade,
  fetchVerifyTrade,
  type GnoConfig,
  type TradeReceipt,
} from '../lib/gnoRpc';
import { formatR, shortenAddress } from '../lib/tapeCrypto';

interface VerifyViewProps {
  cfg: GnoConfig;
  onOpenTrade: (id: number) => void;
}

export function VerifyView({ cfg, onOpenTrade }: VerifyViewProps) {
  const [tradeIdInput, setTradeIdInput] = useState('1');
  const [checkedId, setCheckedId] = useState<number | null>(null);
  const [verified, setVerified] = useState<boolean | null>(null);
  const [receipt, setReceipt] = useState<TradeReceipt | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = tradeIdInput.trim().replace(/^#/, '');
    if (!/^\d+$/.test(cleaned) || Number(cleaned) <= 0) {
      setError('Enter a positive whole trade ID (e.g. 1).');
      return;
    }
    const id = Number(cleaned);
    setLoading(true);
    setError(null);
    setReceipt(null);
    try {
      const ok = await fetchVerifyTrade(cfg, id);
      setCheckedId(id);
      setVerified(ok);
      try {
        const rec = await fetchTrade(cfg, id);
        setReceipt(rec);
      } catch {
        // Trade ID does not exist; VerifyTrade returned false without panicking.
        setReceipt(null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setVerified(null);
      setCheckedId(null);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <div className="section-kicker">CRYPTOGRAPHIC PROOF // VerifyTrade(id)</div>
      <h1 className="page-title">Verify Trade</h1>
      <p className="page-subtitle">
        Re-hashes a trade&apos;s stored setup and salt on-chain against its original sealed commit
        hash. Returns <span className="mono">true</span> only for revealed, matching trades;{' '}
        <span className="mono">false</span> for unrevealed or unknown IDs.
      </p>

      <form className="search-bar" onSubmit={handleVerify}>
        <div className="search-input-wrap">
          <Search size={18} className="search-icon" />
          <input
            className="input mono"
            type="text"
            inputMode="numeric"
            value={tradeIdInput}
            onChange={(e) => setTradeIdInput(e.target.value)}
            placeholder="Enter trade ID (e.g. 1, 8, 99)"
            aria-label="Trade ID to verify"
          />
        </div>
        <button type="submit" className="btn btn-primary" disabled={loading}>
          {loading ? 'Checking...' : 'Verify On-Chain'}
        </button>
      </form>

      {error && (
        <div className="alert alert-error" style={{ marginBottom: 16 }}>
          {error}
        </div>
      )}

      {checkedId !== null && verified !== null && (
        <section className="panel">
          <div className="panel-header">
            <h2 className="panel-title">
              {verified ? (
                <ShieldCheck size={22} className="text-win" />
              ) : (
                <ShieldAlert size={22} className="text-warn" />
              )}
              Trade #{checkedId}: {verified ? 'VERIFIED (true)' : 'NOT VERIFIED (false)'}
            </h2>
            <span className={`badge ${verified ? 'badge-win' : 'badge-warn'}`}>
              {verified ? 'REVEALED · MATCH' : receipt ? 'UNREVEALED · SEALED' : 'NOT FOUND'}
            </span>
          </div>

          <p className="text-muted" style={{ marginTop: 0 }}>
            {verified
              ? 'The realm re-computed SHA-256(pair|direction|entry|stopLoss|takeProfit|salt) and confirmed it matches the immutable CommitHash stored at commit time.'
              : receipt
                ? 'This commit exists on-chain, but has not been revealed yet — so VerifyTrade returns false while the setup remains sealed.'
                : 'No trade exists with this ID on-chain. VerifyTrade safely returns false.'}
          </p>

          {receipt && (
            <div className="detail-grid" style={{ marginBottom: 16 }}>
              <div className="detail-item">
                <div className="kpi-label">Trader</div>
                <div className="mono">{shortenAddress(receipt.trader)}</div>
              </div>
              <div className="detail-item">
                <div className="kpi-label">Status / R</div>
                <div className="mono">
                  {receipt.revealed && receipt.rbp !== undefined
                    ? `${receipt.pair} ${receipt.direction} · ${formatR(receipt.rbp)}`
                    : `Sealed at block #${receipt.commitHeight}`}
                </div>
              </div>
              <div className="detail-item full">
                <div className="kpi-label">Commit Hash</div>
                <div className="mono break-all" style={{ fontSize: 13 }}>
                  {receipt.commitHash}
                </div>
              </div>
            </div>
          )}

          {receipt && (
            <button
              type="button"
              className="btn"
              onClick={() => onOpenTrade(receipt.id)}
            >
              Open Full Trade Receipt
              <ArrowUpRight size={16} />
            </button>
          )}
        </section>
      )}
    </div>
  );
}
