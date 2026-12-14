import { Typography, Paper, Tabs, Tab } from '@mui/material';
import React, { useState } from 'react';
import { useAccount } from 'wagmi';
import { useIntl } from 'react-intl';
import { TabPanel, StakeTab, UnstakeTab, WithdrawTab } from './components';
import { BalancesData } from 'hooks/useBalanceData';

interface Props {
  balances: BalancesData;
}

export default function StakeActionForms(props: Props) {
  const intl = useIntl();
  const [tabValue, setTabValue] = useState(0);
  const { address: userAddress } = useAccount();
  const handleTabChange = (event: React.SyntheticEvent, newValue: number) => {
    setTabValue(newValue);
  };

  if (!userAddress) {
    return (
      <Paper sx={{ p: { xs: 1.5, sm: 2 } }}>
        <Typography color="warning.main" role="status">
          {intl.formatMessage({ id: 'app.wallet.connectToContinue', defaultMessage: 'Connect wallet to continue.' })}
        </Typography>
      </Paper>
    );
  }

  return (
    <Paper sx={{ p: { xs: 1.5, sm: 2 } }}>
      <Tabs
        value={tabValue}
        onChange={handleTabChange}
        aria-label={intl.formatMessage({ id: 'app.stake.actions', defaultMessage: 'Staking actions' })}
        variant="fullWidth"
        sx={{ mb: 2 }}
      >
        <Tab
          label={intl.formatMessage({ id: 'app.stake.tab.stake', defaultMessage: 'Stake' })}
          id="stake-action-tab-0"
          aria-controls="stake-action-tabpanel-0"
        />
        <Tab
          label={intl.formatMessage({ id: 'app.stake.tab.unstake', defaultMessage: 'Unstake' })}
          id="stake-action-tab-1"
          aria-controls="stake-action-tabpanel-1"
        />
        <Tab
          label={intl.formatMessage({ id: 'app.stake.tab.withdraw', defaultMessage: 'Withdraw' })}
          id="stake-action-tab-2"
          aria-controls="stake-action-tabpanel-2"
        />
      </Tabs>

      <TabPanel idPrefix="stake-action" value={tabValue} index={0}>
        <StakeTab balances={props.balances} />
      </TabPanel>

      <TabPanel idPrefix="stake-action" value={tabValue} index={1}>
        <UnstakeTab balances={props.balances} />
      </TabPanel>

      <TabPanel idPrefix="stake-action" value={tabValue} index={2}>
        <WithdrawTab balances={props.balances} />
      </TabPanel>
    </Paper>
  );
}
