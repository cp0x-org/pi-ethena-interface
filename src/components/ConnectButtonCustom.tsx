import { ConnectButton } from '@rainbow-me/rainbowkit';
import Box from '@mui/material/Box';
import { useIntl } from 'react-intl';

interface ConnectButtonCustomProps {
  showBalance?: boolean;
  chainStatus?: 'full' | 'icon' | 'name' | 'none';
  accountStatus?: 'full' | 'avatar' | 'address' | 'none';
  label?: string;
}

const ConnectButtonCustom = ({ showBalance = false, chainStatus = 'icon', label }: ConnectButtonCustomProps) => {
  const intl = useIntl();
  const connectLabel = label ?? intl.formatMessage({ id: 'app.wallet.connect', defaultMessage: 'Connect Wallet' });
  const groupLabel = intl.formatMessage({ id: 'app.wallet.group', defaultMessage: 'Wallet connection' });

  return (
    <Box role="group" aria-label={groupLabel}>
      <ConnectButton chainStatus={chainStatus} showBalance={showBalance} label={connectLabel} />
    </Box>
  );
};

export default ConnectButtonCustom;
