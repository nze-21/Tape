import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Lock,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import {
  fetchTrade,
  fetchVerifyTrade,
  type GnoConfig,
  type TradeReceipt,
} from '../lib/gnoRpc';
import {
  formatPrice,
  formatR,
  formatUnixTime,
} from '../lib/tapeCrypto';

interface TradeReceiptViewProps {
  cfg: GnoConfig;
  tradeId: number;
  onBack: () => void;
  onOpenTrader: (addr: string) => void;
}

export function TradeReceiptView({
  cfg,
  tradeId,
  onBack,
  onOpenTrader,
}: TradeReceiptViewProps) {
  const [receipt, setReceipt] = useState<TradeReceipt | null>(null);
  const [verified, setVerified] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    Promise.all([fetchTrade(cfg, tradeId), fetchVerifyTrade(cfg, tradeId)])
      .then(([rec, ver]) => {
        if (cancelled) return;
        setReceipt(rec);
        setVerified(ver);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : String(err));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [cfg, tradeId]);

  return (
    <div>
      <div style={{ marginBottom: 16 }}>
        <button type="button" className="btn btn-ghost" onClick={onBack}>
          <ArrowLeft size={16} />
          Back to Dashboard
        </button>
      </div>

      <div className="section-kicker">ON-CHAIN RECEIPT // GetTrade({tradeId})</div>
      <h1 className="page-title">Trade #{tradeId}</h1>

      {loading && (
        <div className="panel">
          <p className="text-muted" style={{ margin: 0 }}>
            Loading receipt from {cfg.realmPath}...
          </p>
        </div>
      )}

      {error && (
        <div className="alert alert-error">
          Could not load Trade #{tradeId}: {error}
        </div>
      )}

      {receipt && (
        <div className="panel" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="panel-header" style={{ marginBottom: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              {receipt.revealed ? (
                <span className="badge badge-win">REVEALED</span>
              ) : (
                <span className="badge badge-warn">
                  <Lock size={12} />
                  COMMITTED · SEALED
                </span>
              )}
              {verified ? (
                <span className="badge badge-win">
                  <ShieldCheck size={13} />
                  VerifyTrade: TRUE
                </span>
              ) : (
                <span className="badge badge-neutral">
                  <ShieldAlert size={13} />
                  VerifyTrade: FALSE
                </span>
              )}
            </div>
            {receipt.revealed && receipt.rbp !== undefined && (
              <span
                className={`mono ${
                  receipt.rbp > 0
                    ? 'text-win'
                    : receipt.rbp < 0
                      ? 'text-loss'
                      : 'text-muted'
                }`}
                style={{ fontSize: 22, fontWeight: 700 }}
              >
                {formatR(receipt.rbp)}
              </span>
            )}
          </div>

          <div className="detail-grid">
            <div className="detail-item full">
              <div className="kpi-label">Trader</div>
              <button
                type="button"
                className="link-btn break-all"
                style={{ padding: 0, minHeight: 44 }}
                onClick={() => onOpenTrader(receipt.trader)}
              >
                {receipt.trader}
              </button>
            </div>

            <div className="detail-item full">
              <div className="kpi-label">Commit Hash (SHA-256)</div>
              <div className="mono break-all" style={{ fontSize: 14 }}>
                {receipt.commitHash}
              </div>
            </div>

            <div className="detail-item">
              <div className="kpi-label">Commit Block Height</div>
              <div className="mono" style={{ fontWeight: 600 }}>
                #{receipt.commitHeight}
              </div>
            </div>

            <div className="detail-item">
              <div className="kpi-label">Commit Time</div>
              <div className="mono" style={{ fontSize: 14 }}>
                {formatUnixTime(receipt.commitTime)}
              </div>
            </div>

            {receipt.revealed ? (
              <>
                <div className="detail-item">
                  <div className="kpi-label">Pair / Direction</div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span className="mono" style={{ fontWeight: 700 }}>
                      {receipt.pair}
                    </span>
                    <span
                      className={`badge ${
                        receipt.direction === 'long' ? 'badge-win' : 'badge-loss'
                      }`}
                    >
                      {receipt.direction}
                    </span>
                  </div>
                </div>
                <div className="detail-item">
                  <div className="kpi-label">Result</div>
                  <span
                    className={`badge ${
                      receipt.result === 'win'
                        ? 'badge-win'
                        : receipt.result === 'loss'
                          ? 'badge-loss'
                          : 'badge-neutral'
                    }`}
                  >
                    {receipt.result} ({receipt.rbp} bp)
                  </span>
                </div>
                <div className="detail-item">
                  <div className="kpi-label">Entry Price</div>
                  <div className="mono">{formatPrice(receipt.entry || '0', true)}</div>
                </div>
                <div className="detail-item">
                  <div className="kpi-label">Exit Price</div>
                  <div className="mono">{formatPrice(receipt.exitPrice || '0', true)}</div>
                </div>
                <div className="detail-item">
                  <div className="kpi-label">Stop Loss</div>
                  <div className="mono">{formatPrice(receipt.stopLoss || '0', true)}</div>
                </div>
                <div className="detail-item">
                  <div className="kpi-label">Take Profit</div>
                  <div className="mono">{formatPrice(receipt.takeProfit || '0', true)}</div>
                </div>
                <div className="detail-item">
                  <div className="kpi-label">Reveal Block Height</div>
                  <div className="mono">#{receipt.revealHeight}</div>
                </div>
                <div className="detail-item">
                  <div className="kpi-label">Reveal Time</div>
                  <div className="mono" style={{ fontSize: 14 }}>
                    {formatUnixTime(receipt.revealTime || 0)}
                  </div>
                </div>
                <div className="detail-item full">
                  <div className="kpi-label">Revealed Salt</div>
                  <div className="mono break-all">{receipt.salt}</div>
                </div>
              </>
            ) : (
              <div className="detail-item full">
                <div className="alert alert-warn" style={{ margin: 0 }}>
                  <Lock size={18} style={{ flexShrink: 0, marginTop: 2 }} />
                  <div>
                    <strong>Setup Sealed On-Chain:</strong> This trade has been committed, not yet
                    revealed. Pair, direction, entry, stop loss, take profit, and salt are not on
                    the chain until the trader reveals (at least 10 blocks after commit).
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
