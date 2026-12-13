import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { createRequire } from 'node:module';
import ts from 'typescript';

const require = createRequire(import.meta.url);
const source = readFileSync(new URL('../src/views/home/locktab/components/LockTab.tsx', import.meta.url), 'utf8');
const code = ts.transpileModule(source, {
  fileName: 'LockTab.tsx',
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true }
}).outputText;

// Exercise the rendered controls. Keep the read retry distinguishable
// from either an allowance refresh or a wallet request.
function controls(amount, balance, permission = {}) {
  const address = '0x' + '1'.repeat(40);
  const account = { address, chainId: 1, isConnected: true };
  const actions = [];
  const hooks = {
    react: {
      useMemo: (f) => f(),
      useCallback: (f) => f,
      useRef: (current) => ({ current }),
      useState: () => [address, () => {}],
      useEffect: () => {}
    },
    'react-intl': { useIntl: () => ({ formatMessage: (m) => m.defaultMessage }) },
    'wagmi/actions': { getAccount: () => account },
    wagmi: {
      useAccount: () => account,
      useConfig: () => ({}),
      useReadContract: () => ({ ...balance, refetch: () => actions.push('balance') })
    },
    'hooks/useAllowanceCheck': { useAllowanceCheck: () => ({ ...permission, refetchAllowance: () => actions.push('allowance') }) },
    'hooks/useWriteTransaction': { useWriteTransaction: () => ({ txState: 'idle', sendTransaction: () => actions.push('write') }) },
    'hooks/useConfigChainId': { useConfigChainId: () => ({ chainId: 1, config: { contracts: { ENA_LP_STAKING: address } } }) },
    '../../staketab/hooks/useStakeAmount': {
      useStakeAmount: () => ({
        formattedAmount: amount,
        amountInput: amount,
        debouncedAmountInput: amount,
        parsedAmount: amount ? BigInt(amount) : null,
        handlePercentClick: () => actions.push('edit')
      })
    },
    '../hooks/useLockTokenOptions': { useLockTokenOptions: () => ({ tokens: [{ symbol: 'TEST', address, cooldown: 0n }] }) },
    'contexts/BalanceRefreshContext': { useBalanceRefresh: () => ({}) },
    '@mui/material/styles': { useTheme: () => ({ palette: { text: { primary: '#111' } } }) },
    'utils/a11y': { describedBy: () => '' },
    'utils/formatters': { formatTokenBalance: String },
    '@/appconfig': { LP_TOKEN_NAMES: {} },
    '@/appconfig/abi/EnaLpStaking': { enaLpStakingConfig: {} },
    '@/appconfig/abi/Erc20': { erc20Config: {} }
  };
  const mod = {};
  new Function('exports', 'require', code)(mod, (name) => hooks[name] ?? (name === 'react/jsx-runtime' ? require(name) : name));
  function children(node) {
    return Array.isArray(node) ? node.flatMap(children) : node?.props ? [node.props, ...children(node.props.children)] : [];
  }
  const buttons = children(mod.default({})).filter((props) => props.onClick);
  return { actions, main: buttons.find((b) => b.variant === 'contained'), presets: buttons.filter((b) => b.variant === 'outlined') };
}

test('recover the balance without entering a positive amount or waiting for the allowance', async () => {
  for (const draft of ['', '0', '42']) {
    const { main, actions } = controls(draft, { isError: true }, { allowanceChecking: draft === '42' });
    assert.equal(main.children, 'Retry balance check');
    assert.equal(main.disabled, false);
    await main.onClick();
    assert.deepEqual(actions, ['balance']);
  }
});
test('unavailable balances cannot be used as zero by a preset', () => {
  for (const state of [{ isError: true }, { isFetching: true }, { fetchStatus: 'paused' }, { isPlaceholderData: true }, {}]) {
    const { presets } = controls('32', { data: 99n, isSuccess: true, ...state }, { ready: true });
    assert.equal(presets.length, 4);
    for (const choice of presets) assert.equal(Boolean(choice.disabled), Object.keys(state).length > 0);
  }
});
