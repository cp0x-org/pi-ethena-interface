import { createRoot } from 'react-dom/client';
import { refreshAllowances } from 'hooks/useAllowanceCheck';

// third party
import { Provider } from 'react-redux';

// project imports
import App from 'App';
import { store } from 'store';
import * as serviceWorker from 'serviceWorker';
import reportWebVitals from 'reportWebVitals';
import { ConfigProvider } from 'contexts/ConfigContext';
import { QueryCache, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { WagmiProvider } from 'wagmi';
import { Buffer } from 'buffer';
import RainbowKitThemeProvider from 'components/RainbowKitThemeProvider';

// style + assets
import 'assets/scss/style.scss';
import '@rainbow-me/rainbowkit/styles.css';
import '@cp0x/pi-ui/style.css';
import './index.css';

// map
import 'mapbox-gl/dist/mapbox-gl.css';

import { createWagmiConfig } from './wagmi-config';
import { loadRuntimeConfig } from './runtime-config';

globalThis.Buffer = Buffer;

const queryClient = new QueryClient({
  queryCache: new QueryCache({
    onSuccess: (_data, query) => {
      if (query.queryKey[0] === 'waitForTransactionReceipt' && query.state.dataUpdateCount === 1) refreshAllowances();
    }
  })
});

// ==============================|| REACT DOM RENDER ||============================== //
// test
const container = document.getElementById('root');
const root = createRoot(container!);

const bootstrap = async () => {
  const runtimeConfig = await loadRuntimeConfig();
  const wagmiConfig = createWagmiConfig(runtimeConfig);

  root.render(
    <Provider store={store}>
      <ConfigProvider>
        <WagmiProvider reconnectOnMount={false} config={wagmiConfig}>
          <QueryClientProvider client={queryClient}>
            <RainbowKitThemeProvider>
              <App />
            </RainbowKitThemeProvider>
          </QueryClientProvider>
        </WagmiProvider>
      </ConfigProvider>
    </Provider>
  );
};

bootstrap();

// If you want your app to work offline and load faster, you can change
// unregister() to register() below. Note this comes with some pitfalls.
// Learn more about service workers: https://bit.ly/CRA-PWA
serviceWorker.unregister();

// If you want to start measuring performance in your app, pass a function
// to log results (for example: reportWebVitals(console.log))
// or send to an analytics endpoint. Learn more: https://bit.ly/CRA-vitals
reportWebVitals();
