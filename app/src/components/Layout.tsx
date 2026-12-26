import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { BRAND } from '../config/brand';
import { Icon, type IconName } from './Icon';
import { LanguageSwitcher } from './LanguageSwitcher';
import { LogoMark } from './Logo';
import { ThemeToggle } from './ThemeToggle';
import { BuildIdentity } from './BuildIdentity';
import { LocalUpdateNotice } from './LocalUpdateNotice';
import { LanguageStatusNotice } from './LanguageStatusNotice';
import { FavoriteButton } from './FavoriteButton';
import { MoreMenu } from './MoreMenu';
import { ToolSearchDialog } from './ToolSearchDialog';
import { ToolSearchContext } from './toolSearchContext';
import { PrintUnsupportedNotice } from './PrintUnsupportedNotice';
import { ValidationStrip } from './ValidationStrip';
import { FAVORITE_ROUTES, type Favorite } from '../lib/favorites';
import { useApplyTheme } from '../design-system/themes';
import '../design-system/index.css';

/** Primary navigation. Everything else lives in the "More" menu and the global search. */
const NAV: { to: string; key: string; icon: IconName; end?: boolean }[] = [
  { to: '/', key: 'nav.home', icon: 'home', end: true },
  { to: '/calculator', key: 'nav.calculator', icon: 'drip' },
  { to: '/clinical-note', key: 'nav.clinicalNote', icon: 'note' },
  { to: '/drugs', key: 'nav.drugs', icon: 'pill' },
];

export function Layout() {
  const { t } = useTranslation();
  const location = useLocation();
  useApplyTheme();
  const routeFavorite: Favorite | null = (FAVORITE_ROUTES as readonly string[]).includes(location.pathname) ? ({ kind: 'route', id: location.pathname } as Favorite) : null;
  const mainRef = useRef<HTMLElement>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [screenHeading, setScreenHeading] = useState('');
  const searchButton = useRef<HTMLButtonElement>(null);
  const closeSearch = useCallback(() => { setSearchOpen(false); searchButton.current?.focus(); }, []);

  // "/" or Ctrl/Cmd+K opens the global search unless the user is typing somewhere.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing = !!target && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName));
      if ((event.key === 'k' && (event.ctrlKey || event.metaKey)) || (event.key === '/' && !typing && !event.ctrlKey && !event.metaKey && !event.altKey)) {
        event.preventDefault();
        setSearchOpen(true);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  // Move focus to main content on route change (screen-reader friendly SPA navigation).
  useEffect(() => {
    window.scrollTo(0, 0);
    mainRef.current?.focus({ preventScroll: true });
  }, [location.pathname]);

  // Each screen announces itself in the tab title and history: «<screen heading> · EMERGENCY» (D-07).
  useEffect(() => {
    const main = mainRef.current;
    if (!main) return;
    const apply = () => {
      const heading = main.querySelector('h1')?.textContent?.replace(/\s+/g, ' ').trim();
      const next = heading && heading !== BRAND.name ? `${heading} · ${BRAND.name}` : BRAND.name;
      if (document.title !== next) document.title = next;
      setScreenHeading(heading && heading !== BRAND.name ? heading : '');
    };
    apply();
    const observer = new MutationObserver(apply);
    observer.observe(main, { childList: true, subtree: true, characterData: true });
    return () => observer.disconnect();
  }, [location.pathname]);

  return (
    <div className="min-h-dvh">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:start-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-fg"
      >
        {t('a11y.skip')}
      </a>
      <header className="ux-header sticky top-0 z-30 border-b border-border bg-bg/85 backdrop-blur supports-[backdrop-filter]:bg-bg/70">
        <div className="ux-header-bar mx-auto flex h-14 max-w-6xl items-center gap-2 px-4 sm:h-16 sm:gap-3 sm:px-6">
          <Link to="/" className="ux-logo flex min-h-11 min-w-11 shrink-0 items-center gap-2.5 rounded-lg" aria-label={`${BRAND.name} — ${t('nav.home')}`}>
            <LogoMark size={34} />
            <span className="hidden flex-col leading-tight sm:flex">
              <span className="text-base font-extrabold tracking-tight">{BRAND.name}</span>
              <span className="hidden whitespace-nowrap text-[11px] font-medium text-muted 2xl:block">{t('brand.tagline')}</span>
            </span>
          </Link>
          <nav aria-label={t('a11y.mainNav')} className="ux-nav ms-2 hidden min-w-0 flex-1 lg:block">
            <ul className="flex items-center gap-1">
              {NAV.map((n) => (
                <li key={n.to}>
                  <NavLink
                    to={n.to}
                    end={n.end}
                    className={({ isActive }) =>
                      `ux-nav-link inline-flex min-h-11 items-center whitespace-nowrap rounded-lg px-2.5 py-2 text-sm font-semibold transition-colors ${isActive ? 'bg-surface-2 text-fg' : 'text-muted hover:text-fg'}`
                    }
                  >
                    {t(n.key)}
                  </NavLink>
                </li>
              ))}
              <li><MoreMenu placement="below" /></li>
            </ul>
          </nav>
          <div className="ms-auto flex shrink-0 items-center gap-2">
            {routeFavorite && <span className="hidden min-[360px]:inline-flex"><FavoriteButton favorite={routeFavorite} subject={screenHeading || document.title} compact /></span>}
            <button ref={searchButton} type="button" onClick={() => setSearchOpen(true)} className="btn-ghost min-h-11 min-w-11" aria-label={t('search.tools')} aria-haspopup="dialog" data-testid="open-tool-search">
              <Icon name="search" size={18} />
            </button>
            <LanguageSwitcher />
            <ThemeToggle />
          </div>
        </div>
        <ValidationStrip />
      </header>
      <ToolSearchDialog open={searchOpen} onClose={closeSearch} />
      <PrintUnsupportedNotice />

      {import.meta.env.VITE_INDIVIDUAL_INSTALLATION === '1' && <LocalUpdateNotice />}

      <main id="main" ref={mainRef} tabIndex={-1} className="mx-auto max-w-6xl px-4 pb-28 pt-5 outline-none sm:px-6 lg:pb-12 lg:pt-8">
        <LanguageStatusNotice />
        <ToolSearchContext.Provider value={{ open: () => setSearchOpen(true) }}><Outlet /></ToolSearchContext.Provider>
      </main>

      <footer className="ux-footer mx-auto hidden max-w-6xl border-t border-border px-6 py-6 text-xs text-muted lg:block">
        <p>
          {BRAND.name} {BRAND.appVersion} · <BuildIdentity /> · {t('footer.adultContent', { version: BRAND.contentVersion })} · {t('footer.disclaimer')}{' '}
          <Link to="/about" className="underline underline-offset-2 hover:text-fg">
            {t('nav.about')}
          </Link>
        </p>
      </footer>

      <nav
        aria-label={t('a11y.mainNav')}
        className="ux-tabbar fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
      >
        <ul className="mx-auto grid max-w-lg grid-cols-5">
          {NAV.map((n) => (
            <li key={n.to}>
              <NavLink
                to={n.to}
                end={n.end}
                className={({ isActive }) =>
                  `ux-tab flex min-h-[60px] flex-col items-center justify-center gap-1 text-[10px] font-semibold sm:text-[11px] ${isActive ? 'text-primary' : 'text-muted'}`
                }
              >
                <Icon name={n.icon} size={22} />
                <span className="max-w-full break-words text-center leading-tight [hyphens:auto]">{t(n.key)}</span>
              </NavLink>
            </li>
          ))}
          <li><MoreMenu placement="above" /></li>
        </ul>
      </nav>
    </div>
  );
}
