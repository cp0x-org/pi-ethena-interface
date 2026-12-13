# Token allowance checks

An action is eligible only for the current payer, chain, token, spender and
required amount in base units. The spend amount and the amount requested in
an approval transaction may differ. Keep the application's existing rules.

| State | Inputs and reader | Behaviour |
|---|---|---|
| Edit | Controlled input and debounced value | Derive pending from inequality. Clearing the input clears pending. Returning to the same amount needs no timer transition. |
| Read | Active wallet and contract query | The key includes chain, payer, token, spender and required amount. Ignore in-flight, paused, placeholder and failed results for spending. |
| Retry | Existing action button | Retry reads only. Never request a signature on a failed allowance read. |
| Approval | Receipt and contract query | A confirmation triggers a refreshed read. Only a current sufficient balance enables spending. A zero allowance requires approval. |
| Context change | Wallet, network or token selection | Reject the old result immediately. A delayed confirmation cannot authorize a different intent. |

A receipt advances the generation of every allowance query in this app,
including inactive amounts and accounts. Results from the previous generation
can finish in the cache without authorizing the next action. A manual retry
starts a fresh generation. Neither operation requests a transaction.
The selected route must match the connected wallet's actual chain even
when no approval is required.

An approval for staking or locking can continue only once after its receipt,
a newer allowance read and a match on the original payer, network, asset,
spender and amount. A receipt owns one refresh. A manual retry only reads.

A cross-chain staking quote belongs to the exact route and draft. Changing
the form, wallet, token, balance eligibility or network abandons that quote.
Read the connected account again immediately before the wallet request.
Changing back cannot revive a superseded quote.

On the lock form a failed balance read is recoverable even with an empty
or zero draft and while allowance eligibility is unknown. Retry only the
balance for this account and token. Percentage presets require a current
balance. A missing, paused or placeholder balance cannot overwrite a draft.

Test with a return to the previous input, a clear, zero allowance, a missing
quote, a changed account or network and another spender. No test signs a
transaction.
