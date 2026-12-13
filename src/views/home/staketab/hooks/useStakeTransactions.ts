import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useIntl } from 'react-intl';
import { useAccount, useConfig, usePublicClient } from 'wagmi';
import { getAccount } from 'wagmi/actions';
import { Options } from '@layerzerolabs/lz-v2-utilities';
import { encodeAbiParameters, padHex, type Abi, type Address, type Hex } from 'viem';

import { usdeOftConfig } from '@/appconfig/abi/UsdeOft';
import { sUSDeVaultComposerConfig } from '@/appconfig/abi/sUSDeVaultComposer';
import { susdeConfig } from '@/appconfig/abi/Susde';
import { useWriteTransaction } from 'hooks/useWriteTransaction';
import { StakeTokenMeta, StakeTokenSymbol } from './useStakeTokenSelection';
import { StakedUSDeOFTAdapter, SUSDE, SUSDE_VAULT_COMPOSER, USDeOFTAdapter } from '@/appconfig';
import { StakeNetwork, getStakeNetworkByKey } from '../stakeNetworks';
import { dispatchSuccess, dispatchError } from 'utils/snackbar';

const SUSDE_VAULT_COMPOSER_ADDRESS = SUSDE_VAULT_COMPOSER as Address;

const EMPTY_HEX = '0x' as Hex;
const BPS_DENOMINATOR = 10_000n;
const LAYERZERO_CONFIG = {
  dstEidEthereum: 30101,
  minInternalBps: 9990n,
  hopExtraOptions: '0x0003' as Hex,
  hopOftCmd: '0x0030' as Hex,
  composeGas: 375000n
} as const;

const LZ_COMPOSE_PARAMS = [
  {
    type: 'tuple',
    components: [
      { type: 'uint32', name: 'dstEid' },
      { type: 'bytes32', name: 'to' },
      { type: 'uint256', name: 'amountLD' },
      { type: 'uint256', name: 'minAmountLD' },
      { type: 'bytes', name: 'extraOptions' },
      { type: 'bytes', name: 'composeMsg' },
      { type: 'bytes', name: 'oftCmd' }
    ]
  },
  { type: 'uint256', name: 'minMsgValue' }
] as const;

const addressToBytes32 = (address: Address): Hex => padHex(address, { size: 32 });
const applyBps = (amount: bigint, bps: bigint) => (amount * bps) / BPS_DENOMINATOR;

const buildLayerZeroOptions = (composeValue: bigint, composeGas: bigint = LAYERZERO_CONFIG.composeGas): Hex => {
  const options = Options.newOptions();
  options.addExecutorComposeOption(0, composeGas, composeValue);
  return options.toHex() as Hex;
};

interface UseStakeTransactionsParams {
  tokenMeta: StakeTokenMeta;
  parsedAmount: bigint | null;
  isAllowanceSufficient: boolean;
  approvalKey?: string;
  stakeNetwork: StakeNetwork;
  userAddress?: Address;
  readGeneration: number;
  allowanceReady: boolean;
  onStakeConfirmed?: () => void;
}

interface UseStakeTransactionsResult {
  handleStake: () => Promise<void>;
  approveTx: ReturnType<typeof useWriteTransaction>;
  stakeTx: ReturnType<typeof useWriteTransaction>;
  isTransactionInProgress: boolean;
  statusMessage: string | null;
  resetTransactions: () => void;
  internalAmount: bigint | null;
  isInternalAmountLoading: boolean;
}

type PendingStake = {
  amount: bigint;
  key: string;
  requestedAt: number;
  token: StakeTokenSymbol;
  network: StakeNetwork;
};

export const useStakeTransactions = ({
  tokenMeta,
  parsedAmount,
  isAllowanceSufficient,
  approvalKey,
  readGeneration,
  allowanceReady,
  stakeNetwork,
  userAddress,
  onStakeConfirmed
}: UseStakeTransactionsParams): UseStakeTransactionsResult => {
  const intl = useIntl();
  const approveTx = useWriteTransaction();
  const stakeTx = useWriteTransaction();
  const ethereumClient = usePublicClient({ chainId: 1 });
  const layerZeroNetwork = getStakeNetworkByKey()[stakeNetwork];
  const layerZeroClient = usePublicClient({ chainId: layerZeroNetwork?.chainId });

  const config = useConfig();
  const wallet = useAccount();
  const pendingStake = useRef<PendingStake | null>(null);
  const quote = useRef<object | null>(null);
  const [quoting, setQuoting] = useState(false);
  const [internalAmount, setInternalAmount] = useState<bigint | null>(null);
  const [isInternalAmountLoading, setIsInternalAmountLoading] = useState(false);
  // Stored as a message id (not a formatted string) so it re-localises when the language changes.
  const [configMessageId, setConfigMessageId] = useState<string | null>(null);

  const { token, approveAbi, tokenAddress, stakingAddress, stakeAbi } = tokenMeta;

  const isUsde = token === 'USDE';
  const isLayerZeroUsde = isUsde && stakeNetwork !== 'ethereum';
  const isLayerZeroReady = Boolean(
    layerZeroNetwork?.lzEid && layerZeroNetwork?.usdeOftAddress?.toLowerCase() === USDeOFTAdapter.toLowerCase()
  );

  // Invalidate on every committed change, including a round trip back to
  // the same route and a wallet changing while the fee RPC is pending.
  useLayoutEffect(() => {
    setQuoting(false);
    return () => {
      quote.current = null;
    };
  }, [
    userAddress,
    wallet.address,
    wallet.chainId,
    wallet.connector,
    token,
    tokenAddress,
    stakingAddress,
    parsedAmount,
    stakeNetwork,
    layerZeroNetwork?.chainId,
    layerZeroNetwork?.usdeOftAddress,
    layerZeroNetwork?.lzEid,
    allowanceReady
  ]);
  const shouldQuoteInternalAmount = isUsde && parsedAmount !== null && parsedAmount > 0n;

  const resetApproval = approveTx.resetTx;
  const resetStake = stakeTx.resetTx;
  const resetTransactions = useCallback(() => {
    quote.current = null;
    setQuoting(false);
    resetApproval();
    resetStake();
    pendingStake.current = null;
    setConfigMessageId(null);
  }, [resetApproval, resetStake]);

  const fetchInternalAmount = useCallback(
    async (amount: bigint) => {
      if (!ethereumClient) return null;
      return (await ethereumClient.readContract({
        address: SUSDE,
        abi: susdeConfig.abi,
        functionName: 'convertToShares',
        args: [amount] as const
      })) as bigint;
    },
    [ethereumClient]
  );

  useEffect(() => {
    if (!shouldQuoteInternalAmount || !parsedAmount) {
      setInternalAmount(null);
      setIsInternalAmountLoading(false);
      return;
    }

    let isActive = true;
    setInternalAmount(null);
    setIsInternalAmountLoading(true);

    fetchInternalAmount(parsedAmount)
      .then((value) => {
        if (isActive) setInternalAmount(value);
      })
      .catch(() => {
        if (isActive) setInternalAmount(null);
      })
      .finally(() => {
        if (isActive) setIsInternalAmountLoading(false);
      });

    return () => {
      isActive = false;
    };
  }, [fetchInternalAmount, parsedAmount, shouldQuoteInternalAmount]);

  const sendViaLayerZero = useCallback(
    async (amount: bigint) => {
      if (!ethereumClient || !layerZeroClient || !userAddress || !layerZeroNetwork) return;
      if (!layerZeroNetwork.lzEid || !layerZeroNetwork.usdeOftAddress || quote.current || !allowanceReady || amount !== parsedAmount)
        return;
      const attempt = {};
      const connected = getAccount(config);
      const current = () => {
        const now = getAccount(config);
        return (
          quote.current === attempt &&
          now.isConnected &&
          now.chainId === layerZeroNetwork.chainId &&
          now.address?.toLowerCase() === userAddress.toLowerCase() &&
          now.connector === connected.connector
        );
      };
      quote.current = attempt;
      setQuoting(true);
      try {
        if (!current()) return;

        const resolvedInternalAmount = await fetchInternalAmount(amount);
        if (resolvedInternalAmount === null || !current()) return;

        const minInternalAmountLD = applyBps(resolvedInternalAmount, LAYERZERO_CONFIG.minInternalBps);
        const hopSendParam = {
          dstEid: layerZeroNetwork.lzEid,
          to: addressToBytes32(userAddress),
          amountLD: resolvedInternalAmount,
          minAmountLD: minInternalAmountLD,
          extraOptions: LAYERZERO_CONFIG.hopExtraOptions,
          composeMsg: EMPTY_HEX,
          oftCmd: LAYERZERO_CONFIG.hopOftCmd
        } as const;

        const msgFeeEth = (await ethereumClient.readContract({
          address: SUSDE_VAULT_COMPOSER,
          abi: sUSDeVaultComposerConfig.abi,
          functionName: 'quoteSend',
          args: [SUSDE, StakedUSDeOFTAdapter as Address, amount, hopSendParam] as const
        })) as { nativeFee: bigint; lzTokenFee: bigint };

        if (!current()) return;
        const minMsgValue = msgFeeEth.nativeFee;
        const composeMsg = encodeAbiParameters(LZ_COMPOSE_PARAMS, [hopSendParam, minMsgValue]);
        const extraOptions = buildLayerZeroOptions(minMsgValue);

        const sendParam = {
          dstEid: LAYERZERO_CONFIG.dstEidEthereum,
          to: addressToBytes32(SUSDE_VAULT_COMPOSER_ADDRESS),
          amountLD: amount,
          minAmountLD: amount,
          extraOptions,
          composeMsg,
          oftCmd: EMPTY_HEX
        } as const;

        const msgFee = (await layerZeroClient.readContract({
          address: USDeOFTAdapter,
          abi: usdeOftConfig.abi,
          functionName: 'quoteSend',
          args: [sendParam, false] as const
        })) as { nativeFee: bigint; lzTokenFee: bigint };

        const sendArgs = [sendParam, { nativeFee: msgFee.nativeFee, lzTokenFee: msgFee.lzTokenFee }, userAddress] as const;

        if (!current()) return;
        await stakeTx.sendTransaction({
          chainId: layerZeroNetwork.chainId,
          account: userAddress,
          address: USDeOFTAdapter,
          abi: usdeOftConfig.abi as Abi,
          functionName: 'send',
          args: sendArgs,
          value: msgFee.nativeFee
        } as unknown as Parameters<typeof stakeTx.sendTransaction>[0]);
      } catch (error) {
        if (current()) {
          console.error('Failed to quote staking route', error);
          dispatchError(intl.formatMessage({ id: 'app.tx.stakeFailedRetry', defaultMessage: 'Stake failed, please retry.' }));
        }
      } finally {
        if (quote.current === attempt) {
          quote.current = null;
          setQuoting(false);
        }
      }
    },
    [
      allowanceReady,
      config,
      ethereumClient,
      fetchInternalAmount,
      intl,
      layerZeroClient,
      layerZeroNetwork,
      parsedAmount,
      stakeTx,
      userAddress
    ]
  );

  const submitStake = useCallback(
    async (amount: bigint) => {
      if (!userAddress) return;
      if (isLayerZeroUsde) {
        await sendViaLayerZero(amount);
        return;
      }

      await stakeTx.sendTransaction({
        chainId: 1,
        account: userAddress,
        address: stakingAddress as Address,
        abi: stakeAbi,
        functionName: 'deposit',
        args: [amount, userAddress]
      });
    },
    [isLayerZeroUsde, sendViaLayerZero, stakeAbi, stakeTx, stakingAddress, userAddress]
  );

  const handleStake = useCallback(async () => {
    if (!userAddress || !parsedAmount || parsedAmount <= 0n || !allowanceReady) return;
    if (isLayerZeroUsde && !isLayerZeroReady) {
      setConfigMessageId('app.tx.layerZeroMissing');
      return;
    }

    pendingStake.current = null;
    if (!isAllowanceSufficient) {
      if (!approvalKey) return;
      pendingStake.current = { amount: parsedAmount, token, network: stakeNetwork, key: approvalKey, requestedAt: readGeneration };
      await approveTx.sendTransaction({
        chainId: 1,
        account: userAddress,
        abi: approveAbi,
        address: tokenAddress as Address,
        functionName: 'approve',
        args: [stakingAddress as Address, parsedAmount]
      });
      return;
    }

    await submitStake(parsedAmount);
  }, [
    allowanceReady,
    readGeneration,
    approveAbi,
    approveTx,
    approvalKey,
    isAllowanceSufficient,
    isLayerZeroReady,
    isLayerZeroUsde,
    parsedAmount,
    stakeNetwork,
    stakingAddress,
    submitStake,
    token,
    tokenAddress,
    userAddress
  ]);

  const prevApproveTxState = useRef(approveTx.txState);
  useEffect(() => {
    if (prevApproveTxState.current !== approveTx.txState) {
      if (approveTx.txState === 'confirmed') {
        dispatchSuccess(intl.formatMessage({ id: 'app.tx.approvalConfirmed', defaultMessage: 'Approval confirmed' }));
      } else if (approveTx.txState === 'error') {
        dispatchError(intl.formatMessage({ id: 'app.tx.approvalFailed', defaultMessage: 'Approval failed' }));
      }
      prevApproveTxState.current = approveTx.txState;
    }
  }, [approveTx.txState, intl]);

  useEffect(() => {
    const intent = pendingStake.current;
    if (!intent) return;
    if (
      intent.key !== approvalKey ||
      intent.network !== stakeNetwork ||
      intent.token !== token ||
      intent.amount !== parsedAmount ||
      approveTx.txState === 'error'
    ) {
      pendingStake.current = null;
      return;
    }
    // QueryCache is the sole receipt-driven generation writer.
    if (approveTx.txState !== 'confirmed' || readGeneration <= intent.requestedAt || !allowanceReady) return;
    if (!isAllowanceSufficient) {
      pendingStake.current = null;
      return;
    }
    if (stakeTx.txState === 'idle') {
      // Consume before submission. A render or a delayed read cannot repeat it.
      pendingStake.current = null;
      void submitStake(intent.amount);
    }
  }, [
    approvalKey,
    readGeneration,
    allowanceReady,
    approveTx.txState,
    isAllowanceSufficient,
    parsedAmount,
    stakeNetwork,
    submitStake,
    stakeTx.txState,
    token
  ]);

  const prevStakeTxState = useRef(stakeTx.txState);
  useEffect(() => {
    if (prevStakeTxState.current !== stakeTx.txState) {
      if (stakeTx.txState === 'confirmed') {
        dispatchSuccess(intl.formatMessage({ id: 'app.tx.stakeConfirmed', defaultMessage: 'Stake confirmed' }));
        pendingStake.current = null;
        onStakeConfirmed?.();
        resetTransactions();
      } else if (stakeTx.txState === 'error') {
        dispatchError(intl.formatMessage({ id: 'app.tx.stakeFailed', defaultMessage: 'Stake failed' }));
      }
      prevStakeTxState.current = stakeTx.txState;
    }
  }, [intl, onStakeConfirmed, resetTransactions, stakeTx.txState]);

  const isTransactionInProgress = useMemo(() => {
    return (
      quoting ||
      approveTx.txState === 'submitting' ||
      approveTx.txState === 'submitted' ||
      stakeTx.txState === 'submitting' ||
      stakeTx.txState === 'submitted'
    );
  }, [approveTx.txState, stakeTx.txState, quoting]);

  const statusMessage = useMemo(() => {
    if (configMessageId)
      return intl.formatMessage({ id: configMessageId, defaultMessage: 'LayerZero config missing for selected network.' });
    if (approveTx.txState === 'submitted')
      return intl.formatMessage({ id: 'app.tx.approvalSubmitted', defaultMessage: 'Approval submitted, waiting for confirmation...' });
    if (approveTx.txState === 'error')
      return intl.formatMessage({ id: 'app.tx.approvalFailedRetry', defaultMessage: 'Approval failed, please retry.' });
    if (stakeTx.txState === 'submitted')
      return intl.formatMessage({ id: 'app.tx.stakeSubmitted', defaultMessage: 'Stake submitted, waiting for confirmation...' });
    if (stakeTx.txState === 'error')
      return intl.formatMessage({ id: 'app.tx.stakeFailedRetry', defaultMessage: 'Stake failed, please retry.' });
    return null;
  }, [approveTx.txState, configMessageId, intl, stakeTx.txState]);

  return {
    handleStake,
    approveTx,
    stakeTx,
    isTransactionInProgress,
    statusMessage,
    resetTransactions,
    internalAmount,
    isInternalAmountLoading
  };
};
