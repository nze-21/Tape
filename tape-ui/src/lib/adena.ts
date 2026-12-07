export interface AdenaAccountData {
  address: string;
  chainId?: string;
  status?: string;
}

export interface AdenaResponse<T = unknown> {
  status: 'success' | 'failure';
  code?: number;
  message?: string;
  data?: T;
}

export const TARGET_CHAIN_ID = 'onyx-1';
// Local gnodev fallback: 'dev'

export interface AdenaWallet {
  AddEstablish: (siteName: string) => Promise<AdenaResponse>;
  GetAccount: () => Promise<AdenaResponse<AdenaAccountData>>;
  SwitchNetwork?: (chainId: string) => Promise<AdenaResponse>;
  DoContract: (params: {
    messages: Array<{
      type: '/vm.m_call';
      value: {
        caller: string;
        send: string;
        pkg_path: string;
        func: string;
        args: string[];
      };
    }>;
    gasFee: number;
    gasWanted: number;
  }) => Promise<AdenaResponse<{ hash?: string; deliver_tx?: { Data?: string } }>>;
}

declare global {
  interface Window {
    adena?: AdenaWallet;
  }
}

export interface WalletState {
  connected: boolean;
  address: string;
  chainId: string;
  installed: boolean;
}

export function isAdenaInstalled(): boolean {
  return typeof window !== 'undefined' && typeof window.adena !== 'undefined';
}

export async function connectAdenaWallet(): Promise<WalletState> {
  if (!isAdenaInstalled() || !window.adena) {
    throw new Error(
      'Adena wallet extension not detected. Install Adena to sign on-chain Commit and Reveal transactions.',
    );
  }
  await window.adena.AddEstablish('TAPE // Proof, Not Screenshots');
  const acc = await window.adena.GetAccount();
  if (!acc || acc.status !== 'success' || !acc.data?.address) {
    throw new Error(acc?.message || 'Could not read Adena account');
  }
  let account = acc.data;
  if (
    account.chainId &&
    account.chainId !== TARGET_CHAIN_ID &&
    typeof window.adena.SwitchNetwork === 'function'
  ) {
    try {
      await window.adena.SwitchNetwork(TARGET_CHAIN_ID);
      const updated = await window.adena.GetAccount();
      if (updated?.status === 'success' && updated.data?.address) {
        account = updated.data;
      }
    } catch {
      // Leave user on current chain if they decline network switch
    }
  }
  return {
    connected: true,
    address: account.address,
    chainId: account.chainId || TARGET_CHAIN_ID,
    installed: true,
  };
}

export async function sendCommitTx(
  realmPath: string,
  caller: string,
  hash: string,
): Promise<AdenaResponse<{ hash?: string }>> {
  if (!isAdenaInstalled() || !window.adena) {
    throw new Error('Adena wallet extension is required to commit on-chain.');
  }
  const res = await window.adena.DoContract({
    messages: [
      {
        type: '/vm.m_call',
        value: {
          caller,
          send: '',
          pkg_path: realmPath,
          func: 'Commit',
          args: [hash],
        },
      },
    ],
    gasFee: 100000,
    gasWanted: 20000000,
  });
  if (!res || res.status !== 'success') {
    throw new Error(res?.message || 'Commit transaction failed');
  }
  return res;
}

export interface RevealParams {
  commitId: string;
  pair: string;
  direction: 'long' | 'short';
  entry: string;
  stopLoss: string;
  takeProfit: string;
  salt: string;
  exitPrice: string;
}

export async function sendRevealTx(
  realmPath: string,
  caller: string,
  p: RevealParams,
): Promise<AdenaResponse<{ hash?: string }>> {
  if (!isAdenaInstalled() || !window.adena) {
    throw new Error('Adena wallet extension is required to reveal on-chain.');
  }
  const res = await window.adena.DoContract({
    messages: [
      {
        type: '/vm.m_call',
        value: {
          caller,
          send: '',
          pkg_path: realmPath,
          func: 'Reveal',
          args: [
            p.commitId,
            p.pair,
            p.direction,
            p.entry,
            p.stopLoss,
            p.takeProfit,
            p.salt,
            p.exitPrice,
          ],
        },
      },
    ],
    gasFee: 100000,
    gasWanted: 20000000,
  });
  if (!res || res.status !== 'success') {
    throw new Error(res?.message || 'Reveal transaction failed');
  }
  return res;
}
