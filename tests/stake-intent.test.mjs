import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import ts from 'typescript';

const require = createRequire(import.meta.url);
const source = readFileSync(new URL('../src/views/home/staketab/hooks/useStakeTransactions.ts', import.meta.url), 'utf8');
const compiled = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 }
}).outputText;
const owner = '0x' + '1'.repeat(40),
  adapter = '0x' + '2'.repeat(40),
  recipient = '0x' + '3'.repeat(40);
const routes = {
  arbitrum: { chainId: 42161, lzEid: 30110, usdeOftAddress: adapter },
  base: { chainId: 8453, lzEid: 30184, usdeOftAddress: adapter }
};

function setup() {
  let index = 0,
    finish,
    notify;
  const started = new Promise((done) => {
    notify = done;
  });
  const pending = new Promise((done) => {
    finish = done;
  });
  const refs = [],
    cleanups = [],
    calls = [];
  const account = { address: owner, chainId: 42161, isConnected: true };
  const params = {
    tokenMeta: { token: 'USDE', stakingAddress: recipient, tokenAddress: adapter },
    parsedAmount: 100n,
    userAddress: owner,
    approvalKey: undefined,
    readGeneration: 0,
    allowanceReady: true,
    isAllowanceSufficient: true,
    stakeNetwork: 'arbitrum'
  };
  const cfg = {};
  const mocks = {
    react: {
      useRef: (value) => (refs[index++] ??= { current: value }),
      useState: (value) => [value, () => {}],
      useCallback: (f) => f,
      useMemo: (f) => f(),
      useEffect: () => {},
      useLayoutEffect: (effect, deps) => {
        const i = index++,
          last = cleanups[i];
        if (last && deps.every((v, j) => Object.is(v, last.deps[j]))) return;
        last?.cleanup?.();
        cleanups[i] = { deps, cleanup: effect() };
      }
    },
    'react-intl': { useIntl: () => ({ formatMessage: ({ id }) => id }) },
    'wagmi/actions': { getAccount: () => account },
    wagmi: {
      useConfig: () => cfg,
      useAccount: () => account,
      usePublicClient: ({ chainId }) => ({
        readContract: async ({ functionName }) => {
          if (functionName === 'convertToShares') return 99n;
          if (chainId === 1) return { nativeFee: 3n, lzTokenFee: 0n };
          notify();
          return pending;
        }
      })
    },
    'hooks/useWriteTransaction': {
      useWriteTransaction: () => ({
        txState: 'idle',
        resetTx() {},
        sendTransaction: async (c) => {
          calls.push(c);
        }
      })
    },
    '@/appconfig': { USDeOFTAdapter: adapter, SUSDE_VAULT_COMPOSER: recipient, StakedUSDeOFTAdapter: adapter, SUSDE: recipient },
    '../stakeNetworks': { getStakeNetworkByKey: () => routes },
    'utils/snackbar': { dispatchError: () => {}, dispatchSuccess: () => {} }
  };
  const api = {};
  new Function('exports', 'require', compiled)(
    api,
    (name) => mocks[name] ?? (name.includes('/abi/') ? new Proxy({}, { get: () => ({ abi: [] }) }) : require(name))
  );
  const render = () => {
    index = 0;
    return api.useStakeTransactions(params);
  };
  return {
    account,
    params,
    render,
    calls,
    started,
    finish: () => finish({ nativeFee: 9n, lzTokenFee: 0n }),
    unmount: () => cleanups.forEach((v) => v.cleanup?.())
  };
}

test('only the current route may request a wallet transaction after an asynchronous quote', async () => {
  for (const change of ['none', 'route', 'wallet', 'account', 'amount', 'reset', 'unmount', 'round trip', 'balance', 'concurrent click']) {
    const s = setup();
    const first = s.render();
    const task = first.handleStake();
    await s.started;
    if (change === 'route') {
      s.params.stakeNetwork = 'base';
      s.account.chainId = 8453;
      s.render();
    }
    if (change === 'wallet') s.account.chainId = 8453;
    if (change === 'account') s.account.address = recipient;
    if (change === 'amount') {
      s.params.parsedAmount = 90n;
      s.render();
    }
    if (change === 'reset') first.resetTransactions();
    if (change === 'unmount') s.unmount();
    if (change === 'balance') {
      s.params.allowanceReady = false;
      s.render();
    }
    if (change === 'round trip') {
      s.params.stakeNetwork = 'base';
      s.render();
      s.params.stakeNetwork = 'arbitrum';
      s.render();
    }
    const other = change === 'concurrent click' ? first.handleStake() : null;
    s.finish();
    await Promise.all([task, other]);
    assert.equal(s.calls.length, change === 'none' || change === 'concurrent click' ? 1 : 0, change);
    if (s.calls.length) {
      assert.equal(s.calls[0].chainId, 42161);
      assert.equal(s.calls[0].account, owner);
      assert.equal(s.calls[0].value, 9n);
      assert.equal(s.calls[0].functionName, 'send');
    }
  }
});
