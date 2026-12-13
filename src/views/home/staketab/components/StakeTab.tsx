import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import { MenuItem, SelectChangeEvent, Typography } from '@mui/material';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useIntl } from 'react-intl';
import { useAccount, useReadContract } from 'wagmi';

import { useTheme } from '@mui/material/styles';
import { CustomInput } from 'components/CustomInput';
import { StyledSelect } from 'components/StyledSelect';
import { BalancesData } from 'hooks/useBalanceData';
import { formatTokenBalance } from 'utils/formatters';
import { usdeOftConfig } from '@/appconfig/abi/UsdeOft';
import { useStakeAllowance } from '../hooks/useStakeAllowance';
import { useStakeAmount } from '../hooks/useStakeAmount';
import { useStakeTokenSelection } from '../hooks/useStakeTokenSelection';
import { useStakeTransactions } from '../hooks/useStakeTransactions';
import { getActiveStakeNetworks, getStakeNetworkByKey, type StakeNetwork } from '../stakeNetworks';
import { useBalanceRefresh } from 'contexts/BalanceRefreshContext';
import { describedBy, visuallyHidden } from 'utils/a11y';

interface Props {
  balances: BalancesData;
}

const ETHEREUM_CHAIN_ID = 1;

const StakeTab = ({ balances }: Props) => {
  const theme = useTheme();
  const intl = useIntl();
  const { address: userAddress, chainId: activeChainId } = useAccount();
  const { refetchBalances } = useBalanceRefresh();
  const activeStakeNetworks = useMemo(() => getActiveStakeNetworks(), []);
  const [stakeNetwork, setStakeNetwork] = useState<StakeNetwork>(() => activeStakeNetworks[0]?.key ?? 'avalanche');

  const { tokenMeta, stakeTokenAddress, handleTokenAddressChange, tokenOptions } = useStakeTokenSelection(balances);
  const stakeNetworkByKey = useMemo(() => getStakeNetworkByKey(), []);
  const defaultStakeNetwork = activeStakeNetworks[0];
  const activeStakeNetwork = stakeNetworkByKey[stakeNetwork];
  const isLayerZeroUsde = tokenMeta.token === 'USDE' && stakeNetwork !== 'ethereum';
  const layerZeroBalanceAddress = (activeStakeNetwork?.usdeOftAddress ?? '0x0000000000000000000000000000000000000000') as `0x${string}`;
  const hasLayerZeroBalance = Boolean(isLayerZeroUsde && userAddress && activeStakeNetwork?.usdeOftAddress);
  const hasActiveStakeNetworks = activeStakeNetworks.length > 0;
  const stakeNetworkValue = activeStakeNetwork ? stakeNetwork : '';

  const { data: layerZeroBalance } = useReadContract({
    abi: usdeOftConfig.abi,
    address: layerZeroBalanceAddress,
    functionName: 'balanceOf',
    args: userAddress ? [userAddress] : undefined,
    chainId: activeStakeNetwork?.chainId,
    query: { enabled: hasLayerZeroBalance }
  });

  const effectiveBalance = useMemo(() => {
    if (isLayerZeroUsde) return (layerZeroBalance as bigint | undefined) ?? 0n;
    return tokenMeta.balance;
  }, [isLayerZeroUsde, layerZeroBalance, tokenMeta.balance]);

  const balanceDisplay = useMemo(() => formatTokenBalance(effectiveBalance), [effectiveBalance]);

  const {
    amountInput,
    formattedAmount,
    activePercentage,
    debouncedAmountInput,
    parsedAmount,
    handleAmountChange,
    handlePercentClick,
    resetAmount
  } = useStakeAmount('');

  const requiredChainId = isLayerZeroUsde ? (activeStakeNetwork?.chainId ?? 0) : ETHEREUM_CHAIN_ID;
  const { allowanceChecking, allowanceError, ready, approvalKey, isAllowanceSufficient, refetchAllowance, readGeneration } =
    useStakeAllowance({
      requiredChainId,
      tokenMeta,
      userAddress,
      amountInput,
      debouncedAmountInput,
      parsedAmount,
      isApprovalRequired: !(tokenMeta.token === 'USDE' && stakeNetwork !== 'ethereum')
    });

  const handleStakeConfirmed = useCallback(() => {
    resetAmount();
    // Only refetch balances for Ethereum staking, not LayerZero
    if (stakeNetwork === 'ethereum') {
      refetchBalances();
    }
  }, [resetAmount, stakeNetwork, refetchBalances]);

  const {
    handleStake,
    isTransactionInProgress,
    statusMessage,
    approveTx,
    stakeTx,
    resetTransactions,
    internalAmount,
    isInternalAmountLoading
  } = useStakeTransactions({
    tokenMeta,
    parsedAmount,
    isAllowanceSufficient,
    approvalKey:
      approvalKey && activeChainId === requiredChainId && parsedAmount && parsedAmount <= effectiveBalance ? approvalKey : undefined,
    readGeneration,
    allowanceReady: ready && parsedAmount !== null && parsedAmount <= effectiveBalance,
    stakeNetwork,
    userAddress,
    onStakeConfirmed: handleStakeConfirmed
  });

  const isAmountExceedsBalance = useMemo(() => {
    if (!parsedAmount) return false;
    return parsedAmount > effectiveBalance;
  }, [effectiveBalance, parsedAmount]);

  const internalAmountDisplay = useMemo(() => {
    if (tokenMeta.token !== 'USDE') return null;
    if (!parsedAmount || parsedAmount === 0n) return '--';
    if (isInternalAmountLoading) return '...';
    if (internalAmount === null) return '--';
    return formatTokenBalance(internalAmount);
  }, [internalAmount, isInternalAmountLoading, parsedAmount, tokenMeta.token]);

  const requiredNetworkLabel = useMemo(() => {
    if (tokenMeta.token === 'ENA' || stakeNetwork === 'ethereum') return 'Ethereum';
    return activeStakeNetwork?.label ?? null;
  }, [activeStakeNetwork?.label, stakeNetwork, tokenMeta.token]);

  const isNetworkMismatch = useMemo(() => {
    if (!requiredChainId) return false;
    return activeChainId !== requiredChainId;
  }, [activeChainId, requiredChainId]);

  // Ticker as it is spelled in the UI, used for labels only.
  const tokenLabel = tokenMeta.token === 'USDE' ? 'USDe' : 'ENA';

  // The button state is derived separately from its label so that translated copy
  // never has to be compared against English literals.
  const buttonState = useMemo(() => {
    if (isNetworkMismatch) return 'switchNetwork' as const;
    if (allowanceChecking) return 'checkingAllowance' as const;
    if (allowanceError) return 'allowanceError' as const;
    if (!formattedAmount) return 'enterAmount' as const;
    if (isAmountExceedsBalance) return 'insufficientBalance' as const;

    if (!isAllowanceSufficient) {
      if (approveTx.txState === 'submitting' || approveTx.txState === 'submitted') return 'approving' as const;
      if (approveTx.txState === 'error') return 'approveRetry' as const;
      return 'approve' as const;
    }

    if (stakeTx.txState === 'submitting' || stakeTx.txState === 'submitted') return 'staking' as const;
    if (stakeTx.txState === 'error') return 'retry' as const;

    return 'submit' as const;
  }, [
    allowanceChecking,
    allowanceError,
    approveTx.txState,
    formattedAmount,
    isAllowanceSufficient,
    isAmountExceedsBalance,
    isNetworkMismatch,
    stakeTx.txState
  ]);

  const buttonText = useMemo(() => {
    switch (buttonState) {
      case 'switchNetwork':
        return requiredNetworkLabel
          ? intl.formatMessage({ id: 'app.stake.switchTo', defaultMessage: 'Switch to {network}' }, { network: requiredNetworkLabel })
          : intl.formatMessage({ id: 'app.stake.switchNetwork', defaultMessage: 'Switch network' });
      case 'allowanceError':
        return intl.formatMessage({ id: 'common.retryAllowance', defaultMessage: 'Retry allowance check' });
      case 'checkingAllowance':
        return intl.formatMessage({ id: 'app.stake.checkingAllowance', defaultMessage: 'Checking allowance...' });
      case 'enterAmount':
        return intl.formatMessage({ id: 'app.common.enterAmount', defaultMessage: 'Enter amount' });
      case 'insufficientBalance':
        return intl.formatMessage({ id: 'app.common.insufficientBalance', defaultMessage: 'Insufficient balance' });
      case 'approving':
        return intl.formatMessage({ id: 'app.stake.approving', defaultMessage: 'Approving...' });
      case 'approveRetry':
        return intl.formatMessage({ id: 'app.stake.approveRetry', defaultMessage: 'Approval failed - retry' });
      case 'approve':
        return intl.formatMessage({ id: 'app.stake.approve', defaultMessage: 'Approve {symbol}' }, { symbol: tokenMeta.token });
      case 'staking':
        return intl.formatMessage({ id: 'app.stake.staking', defaultMessage: 'Staking...' });
      case 'retry':
        return intl.formatMessage({ id: 'app.stake.retry', defaultMessage: 'Stake failed - retry' });
      default:
        return intl.formatMessage({ id: 'app.stake.submit', defaultMessage: 'Stake' });
    }
  }, [buttonState, intl, requiredNetworkLabel, tokenMeta.token]);

  const isButtonDisabled = useMemo(() => {
    if (isNetworkMismatch) return true;
    if (!formattedAmount || !parsedAmount || parsedAmount === 0n) return true;
    if (!userAddress) return true;
    if (allowanceChecking) return true;
    if (isTransactionInProgress) return true;
    if (allowanceError) return false;
    if (isAmountExceedsBalance) return true;
    return false;
  }, [
    allowanceChecking,
    allowanceError,
    formattedAmount,
    isAmountExceedsBalance,
    isNetworkMismatch,
    isTransactionInProgress,
    parsedAmount,
    userAddress
  ]);

  const networkStatusMessage = useMemo(() => {
    if (!isNetworkMismatch) return null;
    if (requiredNetworkLabel)
      return intl.formatMessage(
        { id: 'app.stake.switchWalletTo', defaultMessage: 'Switch wallet to {network} to continue.' },
        { network: requiredNetworkLabel }
      );
    return intl.formatMessage({ id: 'app.stake.switchWallet', defaultMessage: 'Switch wallet network to continue.' });
  }, [intl, isNetworkMismatch, requiredNetworkLabel]);

  const showUnstakeWarning = useMemo(() => stakeNetwork !== 'ethereum', [stakeNetwork]);

  const isStatusError = approveTx.txState === 'error' || stakeTx.txState === 'error';

  const amountDescribedBy = describedBy('stake-balance-value', tokenMeta.token === 'USDE' ? 'stake-receive' : null, 'stake-status');

  // The visible label already carries the state (`Approve ENA`, `Insufficient balance`, ...),
  // so it is only extended when it is a bare verb that lacks the token context.
  const submitAccessibleName =
    buttonState === 'submit'
      ? intl.formatMessage({ id: 'app.stake.submitToken', defaultMessage: 'Stake {symbol}' }, { symbol: tokenLabel })
      : undefined;

  // The live region is always rendered so async transaction updates are announced.
  // `role="alert"` remounts the node, which makes failures assertive instead of polite.
  const renderStatus = () => (
    <Typography
      key={isStatusError ? 'alert' : 'status'}
      id="stake-status"
      role={isStatusError ? 'alert' : 'status'}
      variant="body2"
      color="text.secondary"
      sx={{
        color: networkStatusMessage ? 'warning.main' : isStatusError ? 'error.main' : 'text.secondary',
        overflowWrap: 'anywhere'
      }}
    >
      {networkStatusMessage ?? statusMessage ?? ''}
    </Typography>
  );

  useEffect(() => {
    if (tokenMeta.token !== 'USDE') return;
    if (!defaultStakeNetwork) return;
    if (activeStakeNetwork) return;
    setStakeNetwork(defaultStakeNetwork.key);
  }, [activeStakeNetwork, defaultStakeNetwork, tokenMeta.token]);

  const handleChangeStakeToken = useCallback(
    (event: SelectChangeEvent<any>) => {
      const nextAddress = event.target.value as string;
      handleTokenAddressChange(nextAddress);
      resetTransactions();
      const isEna = nextAddress.toLowerCase() === tokenOptions.ENA.toLowerCase();
      if (isEna) {
        setStakeNetwork('ethereum');
        return;
      }
      if (defaultStakeNetwork) {
        setStakeNetwork(defaultStakeNetwork.key);
      }
    },
    [defaultStakeNetwork, handleTokenAddressChange, resetTransactions, tokenOptions.ENA]
  );

  const handleChangeStakeNetwork = useCallback(
    (event: SelectChangeEvent<any>) => {
      const nextNetwork = event.target.value as StakeNetwork;
      setStakeNetwork(nextNetwork);
      resetTransactions();
    },
    [resetTransactions]
  );

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Box
        sx={{
          display: 'flex',
          flexDirection: 'column',
          gap: 1.5
        }}
      >
        <Box sx={{ minWidth: 0 }}>
          <Box sx={{ display: 'grid', gap: 0.5 }}>
            <Typography
              variant="body2"
              color="text.main"
              fontWeight="bold"
              sx={{ typography: 'h3', color: theme.palette.text.primary, minWidth: 0, overflowWrap: 'anywhere' }}
            >
              {intl.formatMessage({ id: 'app.stake.heading', defaultMessage: 'Stake' })}
            </Typography>
            <Typography variant="body2" sx={{ typography: 'overline', color: 'text.secondary', overflowWrap: 'anywhere' }}>
              {intl.formatMessage({ id: 'app.stake.amountLabel', defaultMessage: 'Stake Amount:' })}
            </Typography>
          </Box>
          <Box sx={{ display: 'none' }} />
        </Box>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, alignItems: 'center' }}>
          <CustomInput
            autoFocus
            type="text"
            value={formattedAmount}
            onChange={(e) => handleAmountChange(e.target.value)}
            placeholder="0"
            inputProps={{
              inputMode: 'decimal',
              pattern: '[0-9.,]*',
              'aria-label': intl.formatMessage(
                { id: 'app.stake.amountInput', defaultMessage: 'Amount of {symbol} to stake' },
                { symbol: tokenLabel }
              ),
              'aria-describedby': amountDescribedBy,
              'aria-invalid': isAmountExceedsBalance || undefined
            }}
            sx={{ flex: '1 1 15rem' }}
          />
          <Box component="span" id="stake-token-label" sx={visuallyHidden}>
            {intl.formatMessage({ id: 'app.stake.tokenLabel', defaultMessage: 'Token to stake' })}
          </Box>
          <StyledSelect
            id="stakeToken"
            name="stakeToken"
            labelId="stake-token-label"
            value={stakeTokenAddress}
            onChange={handleChangeStakeToken}
            variant="outlined"
            sx={{ flex: '1 1 7rem' }}
          >
            <MenuItem value={tokenOptions.ENA}>ENA</MenuItem>
            <MenuItem value={tokenOptions.USDE}>USDe</MenuItem>
          </StyledSelect>
          {tokenMeta.token === 'USDE' && (
            <>
              <Box component="span" id="stake-network-label" sx={visuallyHidden}>
                {intl.formatMessage({ id: 'app.stake.networkLabel', defaultMessage: 'Network to stake on' })}
              </Box>
              <StyledSelect
                id="stakeNetwork"
                name="stakeNetwork"
                labelId="stake-network-label"
                value={stakeNetworkValue}
                onChange={handleChangeStakeNetwork}
                variant="outlined"
                disabled={!hasActiveStakeNetworks}
                sx={{ flex: '1 1 9rem' }}
                inputProps={{ 'aria-describedby': showUnstakeWarning ? 'stake-network-warning' : undefined }}
              >
                {!hasActiveStakeNetworks && (
                  <MenuItem value="" disabled>
                    {intl.formatMessage({ id: 'app.stake.noNetworks', defaultMessage: 'No networks with RPC' })}
                  </MenuItem>
                )}
                {activeStakeNetworks.map((network) => (
                  <MenuItem key={network.key} value={network.key}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, minWidth: 0 }}>
                      {/* decorative: the network name is right next to the icon */}
                      <Box component="img" src={network.iconSrc} alt="" sx={{ width: 20, height: 20, flexShrink: 0 }} />
                      <span>{network.label}</span>
                    </Box>
                  </MenuItem>
                ))}
              </StyledSelect>
            </>
          )}
        </Box>
        {tokenMeta.token === 'USDE' && (
          <Box
            id="stake-receive"
            sx={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              columnGap: 1,
              overflowWrap: 'anywhere'
            }}
          >
            <Typography variant="body2" color="text.secondary">
              {intl.formatMessage({ id: 'app.stake.youReceive', defaultMessage: 'You receive (sUSDe)' })}
            </Typography>
            <Typography variant="body2" color="text.main" sx={{ color: 'text.primary', fontVariantNumeric: 'tabular-nums' }}>
              {internalAmountDisplay} sUSDe
            </Typography>
          </Box>
        )}

        <Box
          role="group"
          aria-label={intl.formatMessage(
            { id: 'app.common.presetAmount', defaultMessage: 'Preset {symbol} amount' },
            { symbol: tokenLabel }
          )}
          sx={{ display: 'flex', gap: 1 }}
        >
          <Button
            variant="outlined"
            size="small"
            onClick={() => handlePercentClick(25, effectiveBalance)}
            aria-pressed={activePercentage === 25}
            aria-label={intl.formatMessage(
              { id: 'app.common.percentOfBalance', defaultMessage: '{percent}% of available {symbol} balance' },
              { percent: 25, symbol: tokenLabel }
            )}
            sx={{ flex: 1, minWidth: 0, px: 1, overflowWrap: 'anywhere' }}
          >
            25%
          </Button>
          <Button
            variant="outlined"
            size="small"
            onClick={() => handlePercentClick(50, effectiveBalance)}
            aria-pressed={activePercentage === 50}
            aria-label={intl.formatMessage(
              { id: 'app.common.percentOfBalance', defaultMessage: '{percent}% of available {symbol} balance' },
              { percent: 50, symbol: tokenLabel }
            )}
            sx={{ flex: 1, minWidth: 0, px: 1, overflowWrap: 'anywhere' }}
          >
            50%
          </Button>
          <Button
            variant="outlined"
            size="small"
            onClick={() => handlePercentClick(75, effectiveBalance)}
            aria-pressed={activePercentage === 75}
            aria-label={intl.formatMessage(
              { id: 'app.common.percentOfBalance', defaultMessage: '{percent}% of available {symbol} balance' },
              { percent: 75, symbol: tokenLabel }
            )}
            sx={{ flex: 1, minWidth: 0, px: 1, overflowWrap: 'anywhere' }}
          >
            75%
          </Button>
          <Button
            variant="outlined"
            size="small"
            onClick={() => handlePercentClick(100, effectiveBalance)}
            aria-pressed={activePercentage === 100}
            aria-label={intl.formatMessage(
              { id: 'app.common.maxOfBalance', defaultMessage: 'Max available {symbol} balance' },
              { symbol: tokenLabel }
            )}
            sx={{ flex: 1, minWidth: 0, px: 1, overflowWrap: 'anywhere' }}
          >
            {intl.formatMessage({ id: 'app.common.max', defaultMessage: 'Max' })}
          </Button>
        </Box>
      </Box>

      <Box
        sx={{
          display: 'flex',
          flexDirection: 'column',
          gap: 1.5,
          p: { xs: 1.5, sm: 2 },
          borderRadius: 'var(--r-control)',
          bgcolor: 'var(--surface3)',
          overflowWrap: 'anywhere'
        }}
      >
        <Box
          sx={{
            display: 'flex',
            flexDirection: 'column',
            gap: 0.5
          }}
        >
          <Typography
            id="stake-balance-value"
            variant="h4"
            component="p"
            fontWeight="normal"
            sx={{ typography: 'body2', color: 'text.secondary' }}
          >
            {intl.formatMessage(
              { id: 'app.common.balance', defaultMessage: 'Balance: {amount} {symbol}' },
              { amount: balanceDisplay, symbol: tokenMeta.token }
            )}
          </Typography>
          {renderStatus()}
        </Box>
        {showUnstakeWarning && (
          <Typography id="stake-network-warning" variant="body2" sx={{ color: 'warning.main' }}>
            {intl.formatMessage({
              id: 'app.stake.unstakeWarning',
              defaultMessage: 'Unstake is currently only available on Ethereum. For other networks, please use bridge or swap.'
            })}
          </Typography>
        )}
        <Button
          variant="contained"
          color="primary"
          onClick={allowanceError ? () => void refetchAllowance?.() : handleStake}
          disabled={(!ready && !allowanceError) || isButtonDisabled}
          aria-label={submitAccessibleName}
          aria-describedby={describedBy('stake-balance-value', 'stake-status', showUnstakeWarning ? 'stake-network-warning' : null)}
          sx={{ width: '100%', overflowWrap: 'anywhere' }}
        >
          {buttonText}
        </Button>
      </Box>
    </Box>
  );
};

export default StakeTab;
