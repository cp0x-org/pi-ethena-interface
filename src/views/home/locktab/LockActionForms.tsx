import { Typography, Paper, Tabs, Tab } from '@mui/material';
import React, { useState } from 'react';
import { useAccount } from 'wagmi';
import { useIntl } from 'react-intl';
import { TabPanel, LockTab, UnlockTab, WithdrawTab } from './components';
import { BalancesData } from 'hooks/useBalanceData';

interface Props {
  balances: BalancesData;
}

export default function LockActionForms(props: Props) {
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
        aria-label={intl.formatMessage({ id: 'app.lock.actions', defaultMessage: 'Locking actions' })}
        variant="fullWidth"
        sx={{ mb: 2 }}
      >
        <Tab
          label={intl.formatMessage({ id: 'app.lock.tab.lock', defaultMessage: 'Lock' })}
          id="lock-action-tab-0"
          aria-controls="lock-action-tabpanel-0"
        />
        <Tab
          label={intl.formatMessage({ id: 'app.lock.tab.unlock', defaultMessage: 'Unlock' })}
          id="lock-action-tab-1"
          aria-controls="lock-action-tabpanel-1"
        />
        <Tab
          label={intl.formatMessage({ id: 'app.lock.tab.withdraw', defaultMessage: 'Withdraw' })}
          id="lock-action-tab-2"
          aria-controls="lock-action-tabpanel-2"
        />
      </Tabs>

      <TabPanel idPrefix="lock-action" value={tabValue} index={0}>
        <LockTab balances={props.balances} />
      </TabPanel>

      <TabPanel idPrefix="lock-action" value={tabValue} index={1}>
        <UnlockTab balances={props.balances} />
      </TabPanel>

      <TabPanel idPrefix="lock-action" value={tabValue} index={2}>
        <WithdrawTab balances={props.balances} />
      </TabPanel>
    </Paper>
  );
}
