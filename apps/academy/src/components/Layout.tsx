import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router';
import { ThemeToggle } from '../theme/ThemeToggle.tsx';

const NAV = [
  { to: '/', label: 'Dashboard', end: true },
  { to: '/curriculum', label: 'Curriculum', end: false },
  { to: '/results', label: 'Results', end: false },
  { to: '/reference', label: 'Reference', end: false },
  { to: '/settings', label: 'Settings', end: false },
];

export function Layout() {
  const { pathname } = useLocation();
  const mainRef = useRef<HTMLElement>(null);
  // The path focus was last handled for. A "first render" flag would not work: StrictMode runs
  // mount effects twice in development, so the second run would move focus on initial load.
  const lastPath = useRef(pathname);
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuPath, setMenuPath] = useState(pathname);
  if (menuPath !== pathname) {
    // Close the mobile menu after navigating.
    setMenuPath(pathname);
    setMenuOpen(false);
  }

  useEffect(() => {
    // Move focus to the content on navigation, but leave the skip link first on initial load.
    if (lastPath.current === pathname) return;
    lastPath.current = pathname;
    mainRef.current?.focus();
  }, [pathname]);

  return (
    <div className="flex min-h-screen flex-col">
      <a
        href="#main"
        className="absolute left-2 top-2 z-50 -translate-y-20 rounded-md bg-accent px-4 py-2 font-medium text-on-accent focus:translate-y-0"
      >
        Skip to main content
      </a>
      <header className="border-b border-line bg-raised">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
          <Link to="/" className="text-lg font-semibold tracking-tight text-ink no-underline">
            <span aria-hidden="true" className="mr-2 font-mono text-accent">
              ▍
            </span>
            Playwright Academy
          </Link>
          <button
            type="button"
            className="ml-auto rounded-md border border-line px-3 py-1.5 text-sm text-ink md:hidden"
            aria-expanded={menuOpen}
            aria-controls="main-nav"
            onClick={() => setMenuOpen((o) => !o)}
          >
            Menu
          </button>
          <nav
            id="main-nav"
            aria-label="Main"
            className={`${menuOpen ? 'flex' : 'hidden'} w-full flex-col gap-1 md:ml-2 md:flex md:w-auto md:flex-1 md:flex-row md:items-center`}
          >
            {NAV.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `rounded-md px-3 py-1.5 text-sm font-medium ${
                    isActive
                      ? 'bg-accent-soft text-accent underline decoration-2 underline-offset-8'
                      : 'text-muted hover:bg-sunken hover:text-ink'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
            <div className="mt-2 md:ml-auto md:mt-0">
              <ThemeToggle />
            </div>
          </nav>
        </div>
      </header>
      <main
        id="main"
        ref={mainRef}
        tabIndex={-1}
        className="mx-auto w-full max-w-6xl flex-1 px-4 py-8"
      >
        <Outlet />
      </main>
      <footer className="border-t border-line">
        <p className="note mx-auto max-w-6xl px-4 py-4">
          Runs entirely on your computer. Your progress is saved in the data folder.
        </p>
      </footer>
    </div>
  );
}
