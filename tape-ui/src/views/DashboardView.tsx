import { useState } from 'react';
import {
  Activity,
  ArrowUpRight,
  Flame,
  RefreshCw,
  Search,
  ShieldCheck,
  Trophy,
} from 'lucide-react';
import {
  isValidGnoAddress,
  type GnoConfig,
  type LeaderboardRow,
  type TradeSummary,
} from '../lib/gnoRpc';
import { formatPrice, formatR, shortenAddress } from '../lib/tapeCrypto';

interface DashboardViewProps {
  cfg: GnoConfig;
  commitCount: number;
  trades: TradeSummary[];
  leaderboard: LeaderboardRow[];
  loading: boolean;
  error: string | null;
  onRefresh: () => void;
  onOpenTrader: (addr: string) => void;
  onOpenTrade: (id: number) => void;
  onNavigate: (route: string) => void;
}

export function DashboardView({
  cfg,
  commitCount,
  trades,
  leaderboard,
  loading,
  error,
  onRefresh,
  onOpenTrader,
  onOpenTrade,
  onNavigate,
}: DashboardViewProps) {
  const [query, setQuery] = useState('');

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = query.trim();
    if (!q) return;
    const strippedId = q.replace(/^#/, '');
    if (/^\d+$/.test(strippedId)) {
      onOpenTrade(Number(strippedId));
      return;
    }
    if (isValidGnoAddress(q)) {
      onOpenTrader(q);
      return;
    }
  };

  const qLower = query.trim().toLowerCase();
  const filteredTrades = qLower
    ? trades.filter(
        (t) =>
          String(t.id) === qLower.replace(/^#/, '') ||
          t.trader.toLowerCase().includes(qLower) ||
          t.pair.toLowerCase().includes(qLower) ||
          t.direction.toLowerCase().includes(qLower) ||
          t.result.toLowerCase().includes(qLower),
      )
    : trades;

  const maxAbsR = Math.max(
    10000,
    ...leaderboard.map((row) => Math.abs(row.totalRbp)),
  );

  return (
    <div>
      <div className="section-kicker">ON-CHAIN TRADING JOURNAL // GNO REALM</div>
      <h1 className="page-title">Tape Terminal</h1>
      <p className="page-subtitle">
        Sealed before the candle moves. Revealed after. Every call, win, loss, and ghosted commit live from{' '}
        <span className="mono">{cfg.realmPath}</span>.
      </p>

      {/* Command Search Bar (Tickr-inspired ticker search) */}
      <form className="search-bar" onSubmit={handleSearchSubmit}>
        <div className="search-input-wrap">
          <Search size={18} className="search-icon" />
          <input
            className="input mono"
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search trader (g1...), trade ID (#1), or pair (BTCUSDT)..."
            aria-label="Search trader address, trade ID, or pair"
          />
        </div>
        <button type="submit" className="btn btn-primary">
          Jump / Filter
        </button>
        <button
          type="button"
          className="btn"
          onClick={onRefresh}
          disabled={loading}
          aria-label="Refresh live realm data"
        >
          <RefreshCw size={16} />
          Refresh
        </button>
      </form>

      {error && (
        <div className="alert alert-error" style={{ marginBottom: 20 }}>
          <div>
            <strong>RPC Error:</strong> {error}. Make sure local <span className="mono">gnodev</span> is
            running at <span className="mono">{cfg.rpcUrl}</span> and realm{' '}
            <span className="mono">{cfg.realmPath}</span> is deployed.
          </div>
        </div>
      )}

      {/* KPI Strip */}
      <div className="kpi-grid">
        <div className="kpi-card">
          <div className="kpi-label">Total Commits</div>
          <div className="kpi-value">{loading ? '—' : commitCount}</div>
          <div className="kpi-sub">All sealed hashes on-chain</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Revealed Feed</div>
          <div className="kpi-value">{loading ? '—' : trades.length}</div>
          <div className="kpi-sub">RecentTrades(50) live</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Qualified Leaders</div>
          <div className="kpi-value">{loading ? '—' : leaderboard.length}</div>
          <div className="kpi-sub">Min 5 revealed trades</div>
        </div>
        <div className="kpi-card">
          <div className="kpi-label">Unrevealed / Sealed</div>
          <div className="kpi-value">
            {loading ? '—' : Math.max(0, commitCount - trades.length)}
          </div>
          <div className="kpi-sub">Active or ghosted calls</div>
        </div>
      </div>

      {/* Main Split Grid */}
      <div className="dash-grid">
        {/* Recent Trades Watchlist */}
        <section className="panel">
          <div className="panel-header">
            <h2 className="panel-title">
              <Activity size={18} className="text-win" />
              Recent Revealed Trades
            </h2>
            <span className="badge badge-neutral">
              {filteredTrades.length} shown · Newest first
            </span>
          </div>

          {loading && trades.length === 0 ? (
            <p className="text-muted">Querying local gnodev RPC...</p>
          ) : filteredTrades.length === 0 ? (
            <p className="text-muted">
              No revealed trades match the current filter.
            </p>
          ) : (
            <>
              {/* Desktop / Tablet Table */}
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
                      <th>Trader</th>
                      <th className="col-blocks">Blocks</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredTrades.map((t) => (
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
                          <button
                            type="button"
                            className="link-btn"
                            onClick={() => onOpenTrader(t.trader)}
                            title={t.trader}
                          >
                            {shortenAddress(t.trader)}
                          </button>
                        </td>
                        <td className="mono text-muted col-blocks">
                          {t.commitHeight} → {t.revealHeight}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile Stacked Cards (360px safe, zero horizontal scroll) */}
              <div className="mobile-cards">
                {filteredTrades.map((t) => (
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
                        style={{ fontWeight: 700, fontSize: 16 }}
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
                        <span className="trade-card-k">Commit → Reveal</span>
                        <span className="mono text-muted">
                          #{t.commitHeight} → #{t.revealHeight}
                        </span>
                      </div>
                      <div className="trade-card-kv">
                        <span className="trade-card-k">Trader</span>
                        <button
                          type="button"
                          className="link-btn"
                          style={{ padding: 0, minHeight: 44 }}
                          onClick={() => onOpenTrader(t.trader)}
                        >
                          {shortenAddress(t.trader)}
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </section>

        {/* Right Column: Market Movers (Leaderboard Preview) + Quick Actions */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20, minWidth: 0 }}>
          <section className="panel">
            <div className="panel-header">
              <h2 className="panel-title">
                <Trophy size={18} style={{ color: 'var(--warn)' }} />
                Top Movers
              </h2>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => onNavigate('/leaderboard')}
              >
                Full Board
                <ArrowUpRight size={15} />
              </button>
            </div>

            {leaderboard.length === 0 ? (
              <p className="text-muted">
                No trader has reached the 5-revealed-trade minimum yet.
              </p>
            ) : (
              <div className="mover-list">
                {leaderboard.slice(0, 5).map((row) => {
                  const pct = Math.min(
                    100,
                    Math.max(12, Math.round((Math.abs(row.totalRbp) / maxAbsR) * 100)),
                  );
                  const positive = row.totalRbp >= 0;
                  return (
                    <button
                      type="button"
                      key={row.address}
                      className="mover-card"
                      onClick={() => onOpenTrader(row.address)}
                    >
                      <div className="trade-card-top">
                        <span className="mono" style={{ fontWeight: 700 }}>
                          #{row.rank} {shortenAddress(row.address)}
                        </span>
                        <span
                          className={`mono ${positive ? 'text-win' : 'text-loss'}`}
                          style={{ fontWeight: 700 }}
                        >
                          {formatR(row.totalRbp)}
                        </span>
                      </div>
                      <div className="heat-bar-track">
                        <div
                          className="heat-bar-fill"
                          style={{
                            width: `${pct}%`,
                            background: positive ? 'var(--win)' : 'var(--loss)',
                          }}
                        />
                      </div>
                      <div
                        className="mono text-muted"
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          fontSize: 13,
                        }}
                      >
                        <span>
                          {row.wins}W / {row.losses}L ({row.winRatePct}%)
                        </span>
                        <span>{row.reveals} reveals</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          <section className="panel">
            <div className="panel-header" style={{ marginBottom: 12 }}>
              <h2 className="panel-title">
                <Flame size={18} style={{ color: 'var(--accent-cyan)' }} />
                Quick Actions
              </h2>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => onNavigate('/commit')}
              >
                Seal New Commit (SHA-256)
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => onNavigate('/verify')}
              >
                <ShieldCheck size={16} />
                Verify Trade Hash
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
