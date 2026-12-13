import { useEffect, useLayoutEffect, useRef, type MouseEvent } from 'react';
import { Outlet, useHref, useLocation, useNavigate } from 'react-router-dom';
import { useIntl } from 'react-intl';
import { AppShell } from '@cp0x/pi-ui';

import Container from '@mui/material/Container';
import { useTheme } from '@mui/material/styles';
import useMediaQuery from '@mui/material/useMediaQuery';

import { donate, footerLinks, socials } from './Footer';
import { menuItems } from 'menu-items';
import ConnectButtonCustom from 'components/ConnectButtonCustom';
import LanguageSwitcher from 'components/LanguageSwitcher';
import Loader from 'ui-component/Loader';
import useConfig from 'hooks/useConfig';
import { handlerDrawerOpen, useGetMenuMaster } from 'api/menu';
import './MainLayout.css';

export default function MainLayout() {
  const theme = useTheme();
  const intl = useIntl();
  const downMD = useMediaQuery(theme.breakpoints.down('md'));
  const { miniDrawer } = useConfig();
  const { menuMasterLoading } = useGetMenuMaster();
  const shellRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const homeHref = useHref('/');
  const location = useLocation();
  // `/` redirects to `/stake`, so both paths render the page Home points at.
  const isHomeCurrent = location.pathname === '/' || location.pathname.startsWith('/stake');

  const nav = menuItems.map(({ titleId, title, href }) => ({
    label: intl.formatMessage({ id: titleId, defaultMessage: title }),
    href: href === '/' ? homeHref : href,
    active: href === '/' && isHomeCurrent,
    newTab: /^https?:/.test(href)
  }));
  const localizedFooterLinks = footerLinks.map(({ href, label, labelId }) => ({
    href,
    label: labelId === undefined ? label : intl.formatMessage({ id: labelId, defaultMessage: label }),
    newTab: /^https?:/.test(href)
  }));
  const socialLinks = socials.map(({ labelId, label, ...social }) => ({
    ...social,
    label: intl.formatMessage({ id: labelId, defaultMessage: label })
  }));

  const handleShellClick = (event: MouseEvent<HTMLDivElement>) => {
    if (!(event.target instanceof Element)) return;
    const link = event.target.closest<HTMLAnchorElement>('a[href]');
    const header = link?.closest('header');
    if (!link || header?.parentElement?.parentElement !== event.currentTarget) return;

    if (
      link.getAttribute('href') !== homeHref ||
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return;
    }

    event.preventDefault();
    navigate('/', { replace: isHomeCurrent && location.search === '' && location.hash === '' });
  };

  useEffect(() => {
    handlerDrawerOpen(!miniDrawer);
  }, [miniDrawer]);

  useEffect(() => {
    downMD && handlerDrawerOpen(false);
  }, [downMD]);

  useLayoutEffect(() => {
    if (menuMasterLoading) return;
    const header = shellRef.current?.querySelector<HTMLElement>(':scope > div > header');
    if (!header) return;

    const rootStyle = document.documentElement.style;
    const updateHeaderHeight = () => rootStyle.setProperty('--app-header-h', `${header.offsetHeight}px`);
    updateHeaderHeight();

    const resizeObserver = new ResizeObserver(updateHeaderHeight);
    resizeObserver.observe(header, { box: 'border-box' });

    return () => {
      resizeObserver.disconnect();
      rootStyle.removeProperty('--app-header-h');
    };
  }, [menuMasterLoading]);

  if (menuMasterLoading) return <Loader />;

  return (
    <div ref={shellRef} className="ethena-shell" onClick={handleShellClick}>
      <AppShell
        product="Ethena"
        homeHref={homeHref}
        nav={nav}
        labels={{
          menu: intl.formatMessage({ id: 'site.openMenu', defaultMessage: 'Open site menu' }),
          closeMenu: intl.formatMessage({ id: 'site.closeMenu', defaultMessage: 'Close site menu' }),
          nav: intl.formatMessage({ id: 'site.linksLabel', defaultMessage: 'cp0x site links' }),
          copied: intl.formatMessage({ id: 'common.copied', defaultMessage: 'Copied' }),
          copyFailed: intl.formatMessage({ id: 'common.addressCopyFailed', defaultMessage: 'Failed to copy address' }),
          copyAddress: (label) =>
            intl.formatMessage({ id: 'common.copyLabelAddress', defaultMessage: 'Copy {label} address' }, { label }),
          newTab: (label) =>
            intl.formatMessage({ id: 'app.nav.newTab', defaultMessage: '{label} (opens in a new tab)' }, { label })
        }}
        actions={
          <>
            <LanguageSwitcher />
            <ConnectButtonCustom chainStatus="icon" />
          </>
        }
        donate={donate}
        socials={socialLinks}
        footerLinks={localizedFooterLinks}
      >
        <Container data-ui="page" id="main-content" maxWidth="lg" sx={{ pt: 2, pb: 4 }}>
          <Outlet />
        </Container>
      </AppShell>
    </div>
  );
}
