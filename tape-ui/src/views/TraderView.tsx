import { useEffect, useState } from 'react';
import {
  Activity,
  Check,
  Copy,
  Ghost,
  Lock,
  Search,
  User,
} from 'lucide-react';
import {
  fetchGhostedCommits,
  fetchTrader,
  fetchTraderHistory,
  isValidGnoAddress,
  type GnoConfig,
  type GhostedCommit,
  type TradeSummary,
  type TraderScorecard,
} from '../lib/gnoRpc';
import {
  formatPrice,
  formatR,
  formatStreak,
  formatUnixTime,
  shortenAddress,
} from '../lib/tapeCrypto';

interface TraderViewProps {
  cfg: GnoConfig;
  initialAddress: string;
  knownTraders: string[];
  onOpenTrader: (addr: string) => void;
  onOpenTrade: (id: number) => void;
}

export function TraderView({
  cfg,
  initialAddress,
  knownTraders,
  onOpenTrader,
  onOpenTrade,
}: TraderViewProps) {
  const [inputAddr, setInputAddr] = useState(initialAddress);
  const [scorecard, setScorecard] = useState<TraderScorecard | null>(null);
  const [history, setHistory] = useState<TradeSummary[]>([]);
  const [ghosted, setGhosted] = useState<GhostedCommit[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const activeAddr = initialAddress || knownTraders[0] || '';

  useEffect(() => {
    setInputAddr(activeAddr);
  }, [activeAddr]);

  useEffect(() => {
    if (!activeAddr || !isValidGnoAddress(activeAddr)) {
      setScorecard(null);
      setHistory([]);
      setGhosted([]);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    Promise.all([
      fetchTrader(cfg, activeAddr),
      fetchTraderHistory(cfg, activeAddr),
      fetchGhostedCommits(cfg, activeAddr),
    ])
      .then(([sc, hist, gh]) => {
        if (cancelled) return;
        setScorecard(sc);
        setHistory(hist);
        setGhosted(gh);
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
  }, [cfg, activeAddr]);

  const handleLookup = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = inputAddr.trim();
    if (!isValidGnoAddress(trimmed)) {
      setError('Enter a valid 40-character Gno address starting with g1.');
      return;
    }
    setError(null);
    onOpenTrader(trimmed);
  };

  const handleCopy = async () => {
    if (!scorecard) return;
    try {
      await navigator.clipboard.writeText(scorecard.address);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard restrictions
    }
  };

  return (
    <div>
      <div className="section-kicker">PER-TRADER DASHBOARD // PUBLIC SCORECARD</div>
      <h1 className="page-title">Trader Scorecard</h1>
      <p className="page-subtitle">
        Immutable track record computed directly from on-chain commits and reveals.
      </p>

      {/* Address Lookup */}
      <form className="search-bar" onSubmit={handleLookup}>
        <div className="search-input-wrap">
          <Search size={18} className="search-icon" />
          <input
            className="input mono"
            type="text"
            value={inputAddr}
            onChange={(e) => setInputAddr(e.target.value)}
            placeholder="Enter Gno trader address (g1...)"
            aria-label="Trader address"
          />
        </div>
        <button type="submit" className="btn btn-primary">
          Load Scorecard
        </button>
      </form>

      {/* Quick Trader Pills from live on-chain feed */}
      {knownTraders.length > 0 && (
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: 8,
            marginBottom: 20,
          }}
        >
          <span className="mono text-muted" style={{ fontSize: 13 }}>
            On-chain traders:
          </span>
          {knownTraders.map((addr) => (
            <button
              type="button"
              key={addr}
              className={`btn ${addr === activeAddr ? 'btn-primary' : 'btn-ghost'}`}
              onClick={() => onOpenTrader(addr)}
              style={{ fontSize: 13, padding: '6px 12px' }}
            >
              <User size={14} />
              <span className="mono">{shortenAddress(addr)}</span>
            </button>
          ))}
        </div>
      )}

      {error && (
        <div className="alert alert-error" style={{ marginBottom: 20 }}>
          {error}
        </div>
      )}

      {loading && !scorecard && (
        <div className="panel">
          <p className="text-muted" style={{ margin: 0 }}>
            Loading trader scorecard from {cfg.realmPath}...
          </p>
        </div>
      )}

      {!loading && !activeAddr && (
        <div className="panel">
          <p className="text-muted" style={{ margin: 0 }}>
            Enter a <span className="mono">g1...</span> trader address above to inspect their
            scorecard, ghosted commits, and full revealed history.
          </p>
        </div>
      )}

      {scorecard && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          {/* Identity & Anti-Hide-Losses Banner */}
          <section className="panel">
            <div className="panel-header" style={{ marginBottom: 12 }}>
              <div style={{ minWidth: 0 }}>
                <div className="kpi-label">Trader Address</div>
                <div
                  className="mono break-all"
                  style={{ fontSize: 15, fontWeight: 600 }}
                >
                  {scorecard.address}
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <span
                  className={`badge ${
                    scorecard.streak > 0
                      ? 'badge-win'
                      : scorecard.streak < 0
                        ? 'badge-loss'
                        : 'badge-neutral'
                  }`}
                >
                  Streak {formatStreak(scorecard.streak)}
                </span>
                <button type="button" className="btn" onClick={handleCopy}>
                  {copied ? <Check size={15} /> : <Copy size={15} />}
                  {copied ? 'Copied' : 'Copy'}
                </button>
              </div>
            </div>

            {/* Commit-to-Reveal Ratio Bar */}
            <div
              style={{
                background: 'var(--bg-panel)',
                border: '1px solid var(--border-subtle)',
                borderRadius: 'var(--radius-sm)',
                padding: 14,
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 8,
                  marginBottom: 8,
                  flexWrap: 'wrap',
                }}
              >
                <span className="kpi-label" style={{ margin: 0 }}>
                  Commit-to-Reveal Ratio (Anti-Hide-Losses)
                </span>
                <span className="mono" style={{ fontWeight: 700 }}>
                  {scorecard.reveals}/{scorecard.commits} ({scorecard.revealRatioPct}%)
                </span>
              </div>
              <div className="heat-bar-track" style={{ height: 8 }}>
                <div
                  className="heat-bar-fill"
                  style={{
                    width: `${Math.min(100, scorecard.revealRatioPct)}%`,
                    background:
                      scorecard.revealRatioPct >= 80
                        ? 'var(--win)'
                        : scorecard.revealRatioPct >= 50
                          ? 'var(--warn)'
                          : 'var(--loss)',
                  }}
                />
              </div>
            </div>
          </section>

          {/* Metrics Grid */}
          <div className="kpi-grid" style={{ marginBottom: 0 }}>
            <div className="kpi-card">
              <div className="kpi-label">Total R</div>
              <div
                className={`kpi-value ${
                  scorecard.totalRbp > 0
                    ? 'text-win'
                    : scorecard.totalRbp < 0
                      ? 'text-loss'
                      : ''
                }`}
              >
                {formatR(scorecard.totalRbp)}
              </div>
              <div className="kpi-sub">Avg {formatR(scorecard.avgRbp)} / trade</div>
            </div>
            <div className="kpi-card">
              <div className="kpi-label">Win Rate</div>
              <div className="kpi-value">{scorecard.winRatePct}%</div>
              <div className="kpi-sub">
                {scorecard.wins}W · {scorecard.losses}L · {scorecard.breakeven}BE
              </div>
            </div>
            <div className="kpi-card">
              <div className="kpi-label">Best / Worst</div>
              <div className="kpi-value" style={{ fontSize: 18 }}>
                <span className="text-win">{formatR(scorecard.bestRbp)}</span>
                <span className="text-muted"> / </span>
                <span className="text-loss">{formatR(scorecard.worstRbp)}</span>
              </div>
              <div className="kpi-sub">Derived on-chain</div>
            </div>
            <div className="kpi-card">
              <div className="kpi-label">Current Streak</div>
              <div
                className={`kpi-value ${
                  scorecard.streak > 0
                    ? 'text-win'
                    : scorecard.streak < 0
                      ? 'text-loss'
                      : ''
                }`}
              >
                {formatStreak(scorecard.streak)}
              </div>
              <div className="kpi-sub">Ordered by reveal height</div>
            </div>
          </div>

          {/* Ghosted (Unrevealed) Calls Panel */}
          <section className="panel">
            <div className="panel-header">
              <h2 className="panel-title">
                <Ghost size={18} style={{ color: 'var(--warn)' }} />
                Ghosted Calls (Unrevealed Commits)
              </h2>
              <span className={`badge ${ghosted.length > 0 ? 'badge-warn' : 'badge-win'}`}>
                {ghosted.length} unrevealed
              </span>
            </div>

            {ghosted.length === 0 ? (
              <p className="text-muted" style={{ margin: 0 }}>
                None — every committed trade by this trader has been revealed.
              </p>
            ) : (
              <div className="mover-list">
                {ghosted.map((g) => (
                  <div className="trade-card" key={g.id}>
                    <div className="trade-card-top">
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <button
                          type="button"
                          className="link-btn"
                          onClick={() => onOpenTrade(g.id)}
                        >
                          Commit #{g.id}
                        </button>
                        <span className="badge badge-warn">
                          <Lock size={12} />
                          SEALED
                        </span>
                      </div>
                      <span className="mono text-muted" style={{ fontSize: 13 }}>
                        Block #{g.commitHeight} · {formatUnixTime(g.commitTime)}
                      </span>
                    </div>
                    {g.commitHash && (
                      <div className="code-box" style={{ fontSize: 13 }}>
                        <span className="text-muted">SHA-256: </span>
                        {g.commitHash}
                      </div>
                    )}
                    <div className="text-muted" style={{ fontSize: 13 }}>
                      Setup stays sealed on-chain until revealed. Visible here so unrevealed calls cannot be hidden.
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Revealed Trade History */}
          <section className="panel">
            <div className="panel-header">
              <h2 className="panel-title">
                <Activity size={18} className="text-win" />
                Revealed History
              </h2>
              <span className="badge badge-neutral">{history.length} trades · Newest first</span>
            </div>

            {history.length === 0 ? (
              <p className="text-muted" style={{ margin: 0 }}>
                No revealed trades yet for this address.
              </p>
            ) : (
              <>
                <div className="desktop-table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>ID</th>
                        <th>Pair</th>
                        <th>Dir</th>
                        <th>Entry</th>
                        <th>Exit</th>
                        <th>R-Mult</th>
                        <th>Result</th>
                        <th className="col-blocks">Blocks</th>
                      </tr>
                    </thead>
                    <tbody>
                      {history.map((t) => (
                        <tr key={t.id}>
                          <td>
                            <button
                              type="button"
                              className="link-btn"
                              onClick={() => onOpenTrade(t.id)}
                            >
                              #{t.id}
                            </button>
                          </td>
                          <td className="mono" style={{ fontWeight: 600 }}>
                            {t.pair}
                          </td>
                          <td>
                            <span
                              className={`badge ${
                                t.direction === 'long' ? 'badge-win' : 'badge-loss'
                              }`}
                            >
                              {t.direction}
                            </span>
                          </td>
                          <td className="mono">{formatPrice(t.entry)}</td>
                          <td className="mono">{formatPrice(t.exitPrice)}</td>
                          <td
                            className={`mono ${
                              t.rbp > 0
                                ? 'text-win'
                                : t.rbp < 0
                                  ? 'text-loss'
                                  : 'text-muted'
                            }`}
                            style={{ fontWeight: 700 }}
                          >
                            {formatR(t.rbp)}
                          </td>
                          <td>
                            <span
                              className={`badge ${
                                t.result === 'win'
                                  ? 'badge-win'
                                  : t.result === 'loss'
                                    ? 'badge-loss'
                                    : 'badge-neutral'
                              }`}
                            >
                              {t.result}
                            </span>
                          </td>
                          <td className="mono text-muted col-blocks">
                            {t.commitHeight} → {t.revealHeight}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="mobile-cards">
                  {history.map((t) => (
                    <div className="trade-card" key={t.id}>
                      <div className="trade-card-top">
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <button
                            type="button"
                            className="link-btn"
                            onClick={() => onOpenTrade(t.id)}
                          >
                            #{t.id}
                          </button>
                          <span className="mono" style={{ fontWeight: 700 }}>
                            {t.pair}
                          </span>
                          <span
                            className={`badge ${
                              t.direction === 'long' ? 'badge-win' : 'badge-loss'
                            }`}
                          >
                            {t.direction}
                          </span>
                        </div>
                        <span
                          className={`mono ${
                            t.rbp > 0
                              ? 'text-win'
                              : t.rbp < 0
                                ? 'text-loss'
                                : 'text-muted'
                          }`}
                          style={{ fontWeight: 700 }}
                        >
                          {formatR(t.rbp)}
                        </span>
                      </div>
                      <div className="trade-card-grid">
                        <div className="trade-card-kv">
                          <span className="trade-card-k">Entry</span>
                          <span className="mono">{formatPrice(t.entry)}</span>
                        </div>
                        <div className="trade-card-kv">
                          <span className="trade-card-k">Exit</span>
                          <span className="mono">{formatPrice(t.exitPrice)}</span>
                        </div>
                        <div className="trade-card-kv">
                          <span className="trade-card-k">Result</span>
                          <span className="mono">{t.result}</span>
                        </div>
                        <div className="trade-card-kv">
                          <span className="trade-card-k">Blocks</span>
                          <span className="mono text-muted">
                            #{t.commitHeight} → #{t.revealHeight}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
