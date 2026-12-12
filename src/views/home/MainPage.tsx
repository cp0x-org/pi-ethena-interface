import { useIntl } from 'react-intl';

import Box from '@mui/material/Box';
import { Typography, CircularProgress, Stack, Tabs, Tab } from '@mui/material';
import TabPanel from './components/TabPanel';
import React, { useEffect, useState } from 'react';
import { useChainId } from 'wagmi';
import { useBalanceData } from 'hooks/useBalanceData';
import StakeActionForms from 'views/home/staketab/StakeActionForms';
import LockActionForms from 'views/home/locktab/LockActionForms';
import SummarySection from 'views/home/info/Summary';
import { BalanceRefreshProvider } from 'contexts/BalanceRefreshContext';
import { visuallyHidden } from 'utils/a11y';

export default function MainPage() {
  const intl = useIntl();
  const [tabValue, setTabValue] = useState(0);
  const chainId = useChainId();
  const isEthereum = chainId === 1;
  const handleTabChange = (event: React.SyntheticEvent, newValue: number) => {
    setTabValue(newValue);
  };

  const { balances, isLoading, refetchBalances } = useBalanceData();
  useEffect(() => {
    if (!isEthereum && tabValue !== 0) {
      setTabValue(0);
    }
  }, [isEthereum, tabValue]);

  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', padding: 4 }} role="status">
        <CircularProgress
          aria-label={intl.formatMessage({ id: 'app.common.loadingBalances', defaultMessage: 'Loading wallet balances' })}
        />
      </Box>
    );
  }
  console.log('balances');
  console.log(balances);

  return (
    <BalanceRefreshProvider refetchBalances={refetchBalances}>
      <Stack spacing={2.5} useFlexGap sx={{ maxWidth: 640, mx: 'auto' }}>
        <Typography component="h1" sx={visuallyHidden}>
          {intl.formatMessage({ id: 'app.page.title', defaultMessage: 'Ethena Permissionless Interface' })}
        </Typography>
        <SummarySection balances={balances} />

        <Box>
          <Tabs
            value={tabValue}
            onChange={handleTabChange}
            aria-label={intl.formatMessage({ id: 'app.page.products', defaultMessage: 'Ethena products' })}
            variant="fullWidth"
            sx={{ mb: 1.5 }}
          >
            <Tab
              label={intl.formatMessage({ id: 'app.page.tab.staking', defaultMessage: 'Staking' })}
              id="product-tab-0"
              aria-controls="product-tabpanel-0"
            />
            {isEthereum && (
              <Tab
                label={intl.formatMessage({ id: 'app.page.tab.locking', defaultMessage: 'Locking' })}
                id="product-tab-1"
                aria-controls="product-tabpanel-1"
              />
            )}
          </Tabs>

          <TabPanel idPrefix="product" value={tabValue} index={0}>
            <StakeActionForms balances={balances} />
          </TabPanel>
          {isEthereum && (
            <TabPanel idPrefix="product" value={tabValue} index={1}>
              <LockActionForms balances={balances} />
            </TabPanel>
          )}
        </Box>
      </Stack>
    </BalanceRefreshProvider>
  );
}
