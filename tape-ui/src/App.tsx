import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Lock,
  ShieldCheck,
  Terminal,
  Trophy,
  User,
  Wallet,
} from 'lucide-react';
import {
  connectAdenaWallet,
  isAdenaInstalled,
  type WalletState,
} from './lib/adena';
import {
  DEFAULT_CONFIG,
  fetchCommitCount,
  fetchLeaderboard,
  fetchRecentTrades,
  type LeaderboardRow,
  type TradeSummary,
} from './lib/gnoRpc';
import { shortenAddress } from './lib/tapeCrypto';
import { CommitView } from './views/CommitView';
import { DashboardView } from './views/DashboardView';
import { LeaderboardView } from './views/LeaderboardView';
import { TradeReceiptView } from './views/TradeReceiptView';
import { TraderView } from './views/TraderView';
import { VerifyView } from './views/VerifyView';

type ParsedRoute =
  | { page: 'dashboard' }
  | { page: 'leaderboard' }
  | { page: 'trader'; address: string }
  | { page: 'commit' }
  | { page: 'trade'; id: number }
  | { page: 'verify' };

function parseHashRoute(hash: string): ParsedRoute {
  const clean = hash.replace(/^#/, '') || '/';
  const parts = clean.split('/').filter(Boolean);
  if (parts.length === 0) return { page: 'dashboard' };
  if (parts[0] === 'leaderboard') return { page: 'leaderboard' };
  if (parts[0] === 'trader') return { page: 'trader', address: parts[1] || '' };
  if (parts[0] === 'commit') return { page: 'commit' };
  if (parts[0] === 'verify') return { page: 'verify' };
  if (parts[0] === 'trade' && parts[1] && /^\d+$/.test(parts[1])) {
    return { page: 'trade', id: Number(parts[1]) };
  }
  return { page: 'dashboard' };
}

export default function App() {
  const [route, setRoute] = useState<ParsedRoute>(() =>
    parseHashRoute(window.location.hash),
  );
  const cfg = DEFAULT_CONFIG;

  const [commitCount, setCommitCount] = useState(0);
  const [trades, setTrades] = useState<TradeSummary[]>([]);
  const [leaderboard, setLeaderboard] = useState<LeaderboardRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [rpcError, setRpcError] = useState<string | null>(null);

  const [wallet, setWallet] = useState<WalletState>(() => ({
    connected: false,
    address: '',
    chainId: '',
    installed: isAdenaInstalled(),
  }));
  const [walletNotice, setWalletNotice] = useState<string | null>(null);

  useEffect(() => {
    const onHashChange = () => setRoute(parseHashRoute(window.location.hash));
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navigate = useCallback((path: string) => {
    window.location.hash = path.startsWith('#') ? path : `#${path}`;
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, []);

  const loadDashboardData = useCallback(async () => {
    setLoading(true);
    setRpcError(null);
    try {
      const [count, recent, lb] = await Promise.all([
        fetchCommitCount(cfg),
        fetchRecentTrades(cfg, 50),
        fetchLeaderboard(cfg),
      ]);
      setCommitCount(count);
      setTrades(recent);
      setLeaderboard(lb);
    } catch (err) {
      setRpcError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, [cfg]);

  useEffect(() => {
    loadDashboardData();
  }, [loadDashboardData]);

  const handleConnectWallet = async () => {
    setWalletNotice(null);
    try {
      const state = await connectAdenaWallet();
      setWallet(state);
    } catch (err) {
      setWalletNotice(err instanceof Error ? err.message : String(err));
    }
  };

  const knownTraders = useMemo(() => {
    const set = new Set<string>();
    if (wallet.connected && wallet.address) set.add(wallet.address);
    for (const row of leaderboard) set.add(row.address);
    for (const t of trades) set.add(t.trader);
    return Array.from(set);
  }, [wallet.connected, wallet.address, leaderboard, trades]);

  const openTrader = (addr: string) => navigate(`/trader/${addr}`);
  const openTrade = (id: number) => navigate(`/trade/${id}`);

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-inner">
          <button
            type="button"
            className="brand"
            onClick={() => navigate('/')}
          >
            <span className="brand-mark">
              <Terminal size={18} />
            </span>
            <span>TAPE</span>
            <span className="brand-sub">// PROOF, NOT SCREENSHOTS</span>
          </button>

          <div className="topbar-actions">
            <span
              className={`badge ${rpcError ? 'badge-loss' : 'badge-win'}`}
              title={`RPC: ${cfg.rpcUrl}`}
            >
              <span className={`status-dot ${rpcError ? 'offline' : 'live'}`} />
              {rpcError ? 'RPC OFFLINE' : cfg.chainId.toUpperCase()}
            </span>

            <button
              type="button"
              className={`btn ${wallet.connected ? 'btn-win' : 'btn-primary'}`}
              onClick={handleConnectWallet}
            >
              <Wallet size={16} />
              {wallet.connected ? shortenAddress(wallet.address) : 'Connect Adena'}
            </button>
          </div>
        </div>

        <nav className="nav-strip" aria-label="Primary navigation">
          <button
            type="button"
            className={`nav-btn ${route.page === 'dashboard' ? 'active' : ''}`}
            onClick={() => navigate('/')}
          >
            <Activity size={16} />
            Dashboard
          </button>
          <button
            type="button"
            className={`nav-btn ${route.page === 'leaderboard' ? 'active' : ''}`}
            onClick={() => navigate('/leaderboard')}
          >
            <Trophy size={16} />
            Leaderboard
          </button>
          <button
            type="button"
            className={`nav-btn ${route.page === 'trader' ? 'active' : ''}`}
            onClick={() =>
              navigate(
                knownTraders[0] ? `/trader/${knownTraders[0]}` : '/trader',
              )
            }
          >
            <User size={16} />
            Trader
          </button>
          <button
            type="button"
            className={`nav-btn ${route.page === 'commit' ? 'active' : ''}`}
            onClick={() => navigate('/commit')}
          >
            <Lock size={16} />
            Commit
          </button>
          <button
            type="button"
            className={`nav-btn ${route.page === 'verify' ? 'active' : ''}`}
            onClick={() => navigate('/verify')}
          >
            <ShieldCheck size={16} />
            Verify
          </button>
        </nav>
      </header>

      <main className="main-content">
        {walletNotice && (
          <div className="alert alert-warn" style={{ marginBottom: 16 }}>
            <div style={{ flex: 1 }}>{walletNotice}</div>
            <button
              type="button"
              className="btn btn-ghost"
              style={{ minHeight: 44, padding: '6px 12px' }}
              onClick={() => setWalletNotice(null)}
            >
              Dismiss
            </button>
          </div>
        )}

        {route.page === 'dashboard' && (
          <DashboardView
            cfg={cfg}
            commitCount={commitCount}
            trades={trades}
            leaderboard={leaderboard}
            loading={loading}
            error={rpcError}
            onRefresh={loadDashboardData}
            onOpenTrader={openTrader}
            onOpenTrade={openTrade}
            onNavigate={navigate}
          />
        )}

        {route.page === 'leaderboard' && (
          <LeaderboardView
            leaderboard={leaderboard}
            loading={loading}
            onRefresh={loadDashboardData}
            onOpenTrader={openTrader}
          />
        )}

        {route.page === 'trader' && (
          <TraderView
            cfg={cfg}
            initialAddress={route.address}
            knownTraders={knownTraders}
            onOpenTrader={openTrader}
            onOpenTrade={openTrade}
          />
        )}

        {route.page === 'commit' && (
          <CommitView
            cfg={cfg}
            wallet={wallet}
            onConnectWallet={handleConnectWallet}
            onTxSuccess={loadDashboardData}
          />
        )}

        {route.page === 'trade' && (
          <TradeReceiptView
            cfg={cfg}
            tradeId={route.id}
            onBack={() => navigate('/')}
            onOpenTrader={openTrader}
          />
        )}

        {route.page === 'verify' && (
          <VerifyView cfg={cfg} onOpenTrade={openTrade} />
        )}
      </main>

      <footer className="footer">
        <div className="footer-inner">
          <span className="mono">
            REALM: {cfg.realmPath} · RPC: {cfg.rpcUrl}
          </span>
          <span>Onyx testnet (onyx-1) · All reads live via vm/qeval</span>
        </div>
      </footer>
    </div>
  );
}
