import { ReactNode } from 'react';
import { RainbowKitProvider, type Locale } from '@rainbow-me/rainbowkit';
import { piRainbowTheme } from '@cp0x/pi-ui/rainbowkit';
import useConfig from 'hooks/useConfig';

interface RainbowKitThemeProviderProps {
  children: ReactNode;
}

const RainbowKitThemeProvider = ({ children }: RainbowKitThemeProviderProps) => {
  const { i18n } = useConfig();

  // Keep the wallet modal copy in sync with the language picked in the header.
  // This only swaps RainbowKit's translation bundle; connection state is untouched.
  const rainbowKitLocale: Locale = i18n === 'zh' ? 'zh-CN' : 'en-US';

  return (
    <RainbowKitProvider theme={piRainbowTheme} modalSize="compact" locale={rainbowKitLocale}>
      {children}
    </RainbowKitProvider>
  );
};

export default RainbowKitThemeProvider;
