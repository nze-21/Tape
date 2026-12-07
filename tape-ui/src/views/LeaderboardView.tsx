import { ArrowUpRight, RefreshCw, Trophy } from 'lucide-react';
import type { LeaderboardRow } from '../lib/gnoRpc';
import { formatR, shortenAddress } from '../lib/tapeCrypto';

interface LeaderboardViewProps {
  leaderboard: LeaderboardRow[];
  loading: boolean;
  onRefresh: () => void;
  onOpenTrader: (addr: string) => void;
}

export function LeaderboardView({
  leaderboard,
  loading,
  onRefresh,
  onOpenTrader,
}: LeaderboardViewProps) {
  const maxAbsR = Math.max(
    10000,
    ...leaderboard.map((row) => Math.abs(row.totalRbp)),
  );

  return (
    <div>
      <div className="section-kicker">MARKET MOVERS // RANKED BY TOTAL R</div>
      <div className="panel-header" style={{ marginBottom: 8 }}>
        <h1 className="page-title" style={{ margin: 0 }}>
          Leaderboard
        </h1>
        <button type="button" className="btn" onClick={onRefresh} disabled={loading}>
          <RefreshCw size={16} />
          Refresh
        </button>
      </div>
      <p className="page-subtitle">
        Minimum 5 revealed trades required to qualify. Ranked by cumulative R-multiples derived on-chain.
      </p>

      {leaderboard.length === 0 ? (
        <div className="panel">
          <p className="text-muted" style={{ margin: 0 }}>
            {loading
              ? 'Loading leaderboard from local gnodev...'
              : 'No traders have reached 5 revealed trades yet.'}
          </p>
        </div>
      ) : (
        <div className="panel">
          <div className="panel-header">
            <h2 className="panel-title">
              <Trophy size={18} style={{ color: 'var(--warn)' }} />
              Qualified Traders ({leaderboard.length})
            </h2>
            <span className="badge badge-cyan">Heatmap Scale: ±{formatR(maxAbsR, false)}</span>
          </div>

          <div className="mover-list">
            {leaderboard.map((row) => {
              const positive = row.totalRbp >= 0;
              const barPct = Math.min(
                100,
                Math.max(10, Math.round((Math.abs(row.totalRbp) / maxAbsR) * 100)),
              );
              return (
                <button
                  type="button"
                  key={row.address}
                  className="mover-card"
                  onClick={() => onOpenTrader(row.address)}
                  style={{
                    borderLeft: `4px solid ${positive ? 'var(--win)' : 'var(--loss)'}`,
                  }}
                >
                  <div className="trade-card-top">
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                      <span className="badge badge-neutral">RANK #{row.rank}</span>
                      <span className="mono" style={{ fontWeight: 700, fontSize: 16 }}>
                        {shortenAddress(row.address)}
                      </span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span
                        className={`mono ${positive ? 'text-win' : 'text-loss'}`}
                        style={{ fontSize: 20, fontWeight: 700 }}
                      >
                        {formatR(row.totalRbp)}
                      </span>
                      <ArrowUpRight size={16} className="text-muted" />
                    </div>
                  </div>

                  <div className="heat-bar-track">
                    <div
                      className="heat-bar-fill"
                      style={{
                        width: `${barPct}%`,
                        background: positive ? 'var(--win)' : 'var(--loss)',
                      }}
                    />
                  </div>

                  <div className="trade-card-grid" style={{ marginTop: 2 }}>
                    <div className="trade-card-kv">
                      <span className="trade-card-k">Win Rate</span>
                      <span className="mono">{row.winRatePct}%</span>
                    </div>
                    <div className="trade-card-kv">
                      <span className="trade-card-k">Record</span>
                      <span className="mono">
                        {row.wins}W / {row.losses}L ({row.reveals} revealed)
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
