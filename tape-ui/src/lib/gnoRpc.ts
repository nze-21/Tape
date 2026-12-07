export interface GnoConfig {
  rpcUrl: string;
  realmPath: string;
  chainId: string;
}

export const DEFAULT_CONFIG: GnoConfig = {
  rpcUrl: 'https://rpc.onyx.testnets.gno.land:443',
  realmPath: 'gno.land/r/g1y792nwwzp98pg08g6z5fguvegkhvme5z5edsmg/tape',
  chainId: 'onyx-1',
};

// Local gnodev fallback:
// export const LOCAL_DEV_CONFIG: GnoConfig = {
//   rpcUrl: 'http://127.0.0.1:26657',
//   realmPath: 'gno.land/r/dev/tape',
//   chainId: 'dev',
// };

export interface TradeSummary {
  id: number;
  trader: string;
  pair: string;
  direction: 'long' | 'short';
  entry: string;
  exitPrice: string;
  rbp: number;
  result: 'win' | 'loss' | 'breakeven';
  commitHeight: number;
  revealHeight: number;
}

export interface LeaderboardRow {
  rank: number;
  address: string;
  totalRbp: number;
  wins: number;
  losses: number;
  winRatePct: number;
  reveals: number;
}

export interface TraderScorecard {
  address: string;
  commits: number;
  reveals: number;
  revealRatioPct: number;
  wins: number;
  losses: number;
  breakeven: number;
  winRatePct: number;
  totalRbp: number;
  avgRbp: number;
  bestRbp: number;
  worstRbp: number;
  streak: number;
}

export interface GhostedCommit {
  id: number;
  commitHeight: number;
  commitTime: number;
  commitHash?: string;
}

export interface TradeReceipt {
  id: number;
  trader: string;
  commitHash: string;
  commitHeight: number;
  commitTime: number;
  revealed: boolean;
  pair?: string;
  direction?: 'long' | 'short';
  entry?: string;
  stopLoss?: string;
  takeProfit?: string;
  salt?: string;
  exitPrice?: string;
  rbp?: number;
  result?: 'win' | 'loss' | 'breakeven';
  revealHeight?: number;
  revealTime?: number;
}

export function isValidGnoAddress(addr: string): boolean {
  return /^g1[a-z0-9]{38}$/.test(addr.trim());
}

/**
 * Proven vm/qeval ABCI query transport from tape-mvp/demo/index.html.
 * Unwraps Go-style responses: ("..." string), (8 int64), (true bool).
 */
export async function qeval(cfg: GnoConfig, expr: string): Promise<string> {
  const base = cfg.rpcUrl.replace(/\/+$/, '');
  const data = btoa(`${cfg.realmPath}.${expr}`);
  const url = `${base}/abci_query?path="vm/qeval"&data="${encodeURIComponent(data)}"`;
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`RPC HTTP ${res.status} querying ${expr}`);
  }
  const json = await res.json();
  const resp = json?.result?.response;
  if (resp?.Error || (resp?.ResponseBase?.Error && resp.ResponseBase.Error !== null)) {
    const errLog = resp?.Log || resp?.ResponseBase?.Log || 'Realm query error';
    throw new Error(String(errLog));
  }
  const raw: string | undefined = resp?.value || resp?.ResponseBase?.Data;
  if (!raw) {
    throw new Error(`Empty qeval response for ${expr}`);
  }
  let text = atob(raw).trim();
  if (text.startsWith('(') && text.endsWith(')')) {
    const inner = text.slice(1, -1);
    if (inner.endsWith(' string')) {
      text = JSON.parse(inner.slice(0, -' string'.length));
    } else {
      text = inner.split(' ')[0];
    }
  }
  return text;
}

function parseTradeLine(line: string): TradeSummary {
  const c = line.split('|');
  return {
    id: Number(c[0]),
    trader: c[1],
    pair: c[2],
    direction: c[3] === 'short' ? 'short' : 'long',
    entry: c[4],
    exitPrice: c[5],
    rbp: Number(c[6]),
    result: c[7] === 'win' ? 'win' : c[7] === 'loss' ? 'loss' : 'breakeven',
    commitHeight: Number(c[8]),
    revealHeight: Number(c[9]),
  };
}

export async function fetchCommitCount(cfg: GnoConfig): Promise<number> {
  const raw = await qeval(cfg, 'CommitCount()');
  return Number(raw) || 0;
}

export async function fetchLeaderboard(cfg: GnoConfig): Promise<LeaderboardRow[]> {
  const raw = await qeval(cfg, 'Leaderboard()');
  if (!raw.trim()) return [];
  return raw
    .trim()
    .split('\n')
    .filter(Boolean)
    .map((line) => {
      const c = line.split('|');
      return {
        rank: Number(c[0]),
        address: c[1],
        totalRbp: Number(c[2]),
        wins: Number(c[3]),
        losses: Number(c[4]),
        winRatePct: Number(c[5]),
        reveals: Number(c[6]),
      };
    });
}

export async function fetchRecentTrades(cfg: GnoConfig, n = 50): Promise<TradeSummary[]> {
  const safeN = Math.max(1, Math.min(50, Math.floor(n)));
  const raw = await qeval(cfg, `RecentTrades(${safeN})`);
  if (!raw.trim()) return [];
  return raw
    .trim()
    .split('\n')
    .filter(Boolean)
    .map(parseTradeLine);
}

export async function fetchTrader(cfg: GnoConfig, addr: string): Promise<TraderScorecard> {
  const clean = addr.trim();
  if (!isValidGnoAddress(clean)) {
    throw new Error('Enter a valid Gno address (starts with g1, 40 characters)');
  }
  const raw = await qeval(cfg, `GetTrader(address("${clean}"))`);
  const c = raw.split('|');
  return {
    address: c[0],
    commits: Number(c[1]),
    reveals: Number(c[2]),
    revealRatioPct: Number(c[3]),
    wins: Number(c[4]),
    losses: Number(c[5]),
    breakeven: Number(c[6]),
    winRatePct: Number(c[7]),
    totalRbp: Number(c[8]),
    avgRbp: Number(c[9]),
    bestRbp: Number(c[10]),
    worstRbp: Number(c[11]),
    streak: Number(c[12]),
  };
}

export async function fetchTraderHistory(cfg: GnoConfig, addr: string): Promise<TradeSummary[]> {
  const clean = addr.trim();
  if (!isValidGnoAddress(clean)) return [];
  const raw = await qeval(cfg, `TraderHistory(address("${clean}"))`);
  if (!raw.trim()) return [];
  return raw
    .trim()
    .split('\n')
    .filter(Boolean)
    .map(parseTradeLine);
}

export async function fetchGhostedCommits(cfg: GnoConfig, addr: string): Promise<GhostedCommit[]> {
  const clean = addr.trim();
  if (!isValidGnoAddress(clean)) return [];
  const raw = await qeval(cfg, `GhostedCommits(address("${clean}"))`);
  if (!raw.trim()) return [];
  const rows: GhostedCommit[] = raw
    .trim()
    .split('\n')
    .filter(Boolean)
    .map((line) => {
      const c = line.split('|');
      return {
        id: Number(c[0]),
        commitHeight: Number(c[1]),
        commitTime: Number(c[2]),
      };
    });

  // Enrich with sealed commitHash via GetTrade(id) so the ghosted list matches render.gno.
  const enriched = await Promise.all(
    rows.map(async (row) => {
      try {
        const receipt = await fetchTrade(cfg, row.id);
        return { ...row, commitHash: receipt.commitHash };
      } catch {
        return row;
      }
    }),
  );
  return enriched;
}

export async function fetchTrade(cfg: GnoConfig, id: number): Promise<TradeReceipt> {
  if (!Number.isInteger(id) || id <= 0) {
    throw new Error('Trade ID must be a positive whole number');
  }
  const raw = await qeval(cfg, `GetTrade(${id})`);
  const map: Record<string, string> = {};
  for (const line of raw.trim().split('\n')) {
    const idx = line.indexOf('|');
    if (idx > 0) {
      map[line.slice(0, idx)] = line.slice(idx + 1);
    }
  }
  const revealed = map.revealed === 'true';
  const receipt: TradeReceipt = {
    id: Number(map.id),
    trader: map.trader || '',
    commitHash: map.commitHash || '',
    commitHeight: Number(map.commitHeight || 0),
    commitTime: Number(map.commitTime || 0),
    revealed,
  };
  if (revealed) {
    receipt.pair = map.pair;
    receipt.direction = map.direction === 'short' ? 'short' : 'long';
    receipt.entry = map.entry;
    receipt.stopLoss = map.stopLoss;
    receipt.takeProfit = map.takeProfit;
    receipt.salt = map.salt;
    receipt.exitPrice = map.exitPrice;
    receipt.rbp = Number(map.rbp || 0);
    receipt.result =
      map.result === 'win' ? 'win' : map.result === 'loss' ? 'loss' : 'breakeven';
    receipt.revealHeight = Number(map.revealHeight || 0);
    receipt.revealTime = Number(map.revealTime || 0);
  }
  return receipt;
}

export async function fetchVerifyTrade(cfg: GnoConfig, id: number): Promise<boolean> {
  if (!Number.isInteger(id) || id <= 0) {
    throw new Error('Trade ID must be a positive whole number');
  }
  const raw = await qeval(cfg, `VerifyTrade(${id})`);
  return raw.trim() === 'true';
}
