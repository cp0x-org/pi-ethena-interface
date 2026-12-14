import Box from '@mui/material/Box';
import { Card, Typography } from '@mui/material';
import Grid from '@mui/material/Grid';
import { useEffect } from 'react';
import { useIntl } from 'react-intl';
import { formatTokenBalance } from 'utils/formatters';
import { BalancesData } from 'hooks/useBalanceData';
import { useSenaStakeInfo } from 'views/home/locktab/hooks/useSenaStakeInfo';
import { useBalanceRefresh } from 'contexts/BalanceRefreshContext';
import { visuallyHidden } from 'utils/a11y';

interface Props {
  balances: BalancesData;
}

const cardSx = { height: '100%', p: { xs: 1.5, sm: 2 }, containerType: 'inline-size' };
const amountSx = { fontVariantNumeric: 'tabular-nums', overflowWrap: 'anywhere' };
const detailSx = { display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', columnGap: 1 };

export default function SummarySection(props: Props) {
  const intl = useIntl();
  const { registerStakeRefetch } = useBalanceRefresh();
  const balances = props.balances;
  const { stakedAmount, refetchAll } = useSenaStakeInfo();

  useEffect(() => {
    registerStakeRefetch(refetchAll);
  }, [registerStakeRefetch, refetchAll]);

  return (
    <Box component="section" aria-labelledby="wallet-balances-heading">
      <Typography component="h2" id="wallet-balances-heading" sx={visuallyHidden}>
        {intl.formatMessage({ id: 'app.balances.heading', defaultMessage: 'Your Ethena token balances' })}
      </Typography>
      <Grid container spacing={{ xs: 1, sm: 1.5 }}>
        {[
          { id: 'balance-usde-title', symbol: 'USDe', amount: balances.usde },
          { id: 'balance-susde-title', symbol: 'sUSDe', amount: balances.susde },
          { id: 'balance-ena-title', symbol: 'ENA', amount: balances.ena }
        ].map(({ id, symbol, amount }) => (
          <Grid key={id} size={{ xs: 12, sm: 6 }}>
            <Card role="group" aria-labelledby={id} sx={cardSx}>
              <Typography id={id} variant="overline" component="h3" color="text.secondary">
                <span style={{ textTransform: 'none' }}>{symbol}</span>
              </Typography>
              <Typography
                variant="h2"
                component="p"
                sx={{ ...amountSx, fontSize: 'clamp(16px, 10cqi, var(--t-amount-size))' }}
              >
                {formatTokenBalance(amount)}
              </Typography>
            </Card>
          </Grid>
        ))}
        <Grid size={{ xs: 12, sm: 6 }}>
          <Card role="group" aria-labelledby="balance-sena-title" sx={cardSx}>
            <Typography id="balance-sena-title" variant="overline" component="h3" color="text.secondary">
              <span style={{ textTransform: 'none' }}>sENA</span>
            </Typography>
            <Box role="group" aria-labelledby="balance-sena-locked-label" sx={detailSx}>
              <Typography id="balance-sena-locked-label" variant="body2" color="text.secondary">
                {intl.formatMessage({ id: 'app.balances.locked', defaultMessage: 'Locked' })}
              </Typography>
              <Typography variant="h3" component="p" sx={amountSx}>
                {formatTokenBalance(stakedAmount)}
              </Typography>
            </Box>
            <Box role="group" aria-labelledby="balance-sena-unlocked-label" sx={detailSx}>
              <Typography id="balance-sena-unlocked-label" variant="body2" color="text.secondary">
                {intl.formatMessage({ id: 'app.balances.unlocked', defaultMessage: 'Unlocked' })}
              </Typography>
              <Typography variant="h3" component="p" sx={amountSx}>
                {formatTokenBalance(balances.sena)}
              </Typography>
            </Box>
          </Card>
        </Grid>
      </Grid>
    </Box>
  );
}
