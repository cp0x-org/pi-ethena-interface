import { useAllowanceCheck } from 'hooks/useAllowanceCheck';

import { StakeTokenMeta } from './useStakeTokenSelection';

interface UseStakeAllowanceParams {
  tokenMeta: StakeTokenMeta;
  userAddress?: `0x${string}`;
  amountInput: string;
  debouncedAmountInput: string;
  parsedAmount: bigint | null;
  isApprovalRequired?: boolean;
  requiredChainId: number;
}

export const useStakeAllowance = ({
  tokenMeta,
  userAddress,
  amountInput,
  debouncedAmountInput,
  parsedAmount,
  requiredChainId,
  isApprovalRequired = true
}: UseStakeAllowanceParams) => {
  const check = useAllowanceCheck({
    owner: userAddress,
    token: tokenMeta.tokenAddress,
    spender: tokenMeta.stakingAddress,
    chainId: requiredChainId,
    input: amountInput,
    settled: debouncedAmountInput,
    amount: parsedAmount,
    required: isApprovalRequired
  });

  return {
    ...check,
    isAllowanceSufficient: check.isApproved,
    approvalKey: isApprovalRequired && amountInput === debouncedAmountInput && !check.allowanceError ? check.scopeKey : undefined
  };
};
