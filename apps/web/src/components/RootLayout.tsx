import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import type { UserRole } from '@izone/shared';
import { setTheme, useTheme, type Theme } from '../lib/theme';
import { useAuth, type AuthUser } from '../lib/auth';
import { Avatar } from './Avatar';
import { GetHelpNow } from './GetHelpNow';

const NEXT: Record<Theme, Theme> = { light: 'dark', dark: 'system', system: 'light' };
const LABEL: Record<Theme, string> = { light: 'Light', dark: 'Dark', system: 'System' };
const THEME_ICON: Record<Theme, string> = { light: 'sun', dark: 'moon', system: 'desktop' };

function ThemeToggle({
  compact = false,
  onColor = false,
}: {
  compact?: boolean;
  onColor?: boolean;
}) {
  const theme = useTheme();
  return (
    <button
      type="button"
      onClick={() => setTheme(NEXT[theme])}
      aria-label={`Switch theme (current: ${LABEL[theme]} theme)`}
      title={`${LABEL[theme]} theme`}
      className={`inline-flex items-center gap-2 rounded-md px-2.5 py-2 text-sm font-medium transition ${
        onColor
          ? 'text-primary-100 hover:bg-white/10 hover:text-white'
          : 'text-neutral-600 hover:bg-neutral-200/60 hover:text-neutral-900 dark:text-neutral-300 dark:hover:bg-neutral-800 dark:hover:text-white'
      }`}
    >
      <Icon name={THEME_ICON[theme]} className="h-4 w-4" />
      {!compact && LABEL[theme]}
    </button>
  );
}

// ─── Brand ──────────────────────────────────────────────────────────────────

function BrandMark({
  className = 'h-8 w-8',
  onColor = false,
}: {
  className?: string;
  onColor?: boolean;
}) {
  return (
    <span
      className={`flex items-center justify-center rounded-xl ${
        onColor ? 'text-primary-800 bg-white' : 'bg-primary-700 text-white'
      } ${className}`}
    >
      <svg viewBox="0 0 24 24" className="h-[60%] w-[60%]" fill="none" aria-hidden="true">
        <path
          d="M3 12h4l2-5 4 10 2-5h6"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
}

function Brand({
  onClick,
  collapsed,
  onColor,
}: {
  onClick?: () => void;
  collapsed?: boolean;
  onColor?: boolean;
}) {
  return (
    <Link to="/" onClick={onClick} title="izone" className="flex items-center gap-2.5 px-1">
      <BrandMark onColor={onColor} />
      {!collapsed && <span className="text-lg font-bold tracking-tight">izone</span>}
    </Link>
  );
}

// ─── Role-based navigation ──────────────────────────────────────────────────

interface NavItem {
  to: string;
  label: string;
  icon: string;
  end?: boolean;
  danger?: boolean;
}

function navForRole(role: UserRole): NavItem[] {
  const safety: NavItem = { to: '/safety', label: 'Get help', icon: 'lifebuoy', danger: true };
  const home: NavItem = { to: '/', label: 'Home', icon: 'home', end: true };
  switch (role) {
    case 'MEMBER':
      return [
        home,
        { to: '/onboarding', label: 'Check-in', icon: 'clipboard' },
        { to: '/matches', label: 'Matches', icon: 'heart' },
        { to: '/therapists', label: 'Therapists', icon: 'users' },
        { to: '/sessions', label: 'Sessions', icon: 'calendar' },
        { to: '/messages', label: 'Messages', icon: 'chat' },
        { to: '/tools', label: 'Tools', icon: 'grid' },
        safety,
      ];
    case 'THERAPIST':
      return [
        home,
        { to: '/clients', label: 'Clients', icon: 'users' },
        { to: '/messages', label: 'Messages', icon: 'chat' },
        { to: '/availability', label: 'Availability', icon: 'calendar' },
        { to: '/tools/assigned', label: 'Assigned work', icon: 'clipboard' },
        { to: '/tools/goals', label: 'Care goals', icon: 'heart' },
      ];
    case 'SUPER_ADMIN':
      return [
        home,
        { to: '/admin/matches', label: 'Matches', icon: 'heart' },
        { to: '/therapists', label: 'Therapists', icon: 'users' },
        { to: '/items', label: 'Content', icon: 'doc' },
      ];
    default:
      return [
        home,
        { to: '/therapists', label: 'Therapists', icon: 'users' },
        { to: '/items', label: 'Content', icon: 'doc' },
      ];
  }
}

const ROLE_LABEL: Record<UserRole, string> = {
  MEMBER: 'Member',
  THERAPIST: 'Therapist',
  SUPER_ADMIN: 'Administrator',
  EDITOR: 'Editor',
};

// Nav lives on the deep-teal rail, so colours are tuned for light-on-teal.
function navLinkClass(isActive: boolean, danger?: boolean, collapsed?: boolean): string {
  const base = `group flex items-center rounded-lg text-sm font-medium transition ${
    collapsed ? 'justify-center px-2 py-2.5' : 'gap-3 px-3 py-2'
  }`;
  if (danger) {
    return `${base} ${
      isActive
        ? 'bg-rose-600 text-white shadow-sm'
        : 'text-rose-200 hover:bg-white/10 hover:text-white'
    }`;
  }
  return `${base} ${
    isActive
      ? 'bg-white text-primary-900 shadow-sm'
      : 'text-primary-100 hover:bg-white/10 hover:text-white'
  }`;
}

function SidebarBody({
  user,
  onNavigate,
  collapsed = false,
  onToggleCollapse,
}: {
  user: AuthUser;
  onNavigate?: () => void;
  collapsed?: boolean;
  onToggleCollapse?: () => void;
}) {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const items = navForRole(user.role);

  async function handleLogout() {
    onNavigate?.();
    await logout();
    navigate('/');
  }

  return (
    <div className="text-primary-50 flex h-full flex-col">
      <div className={`flex items-center px-1 ${collapsed ? 'flex-col gap-2' : 'justify-between'}`}>
        <Brand onClick={onNavigate} collapsed={collapsed} onColor />
        {onToggleCollapse && (
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={collapsed ? 'Expand' : 'Collapse'}
            className="text-primary-200 rounded-md p-1.5 transition hover:bg-white/10 hover:text-white"
          >
            <Icon name={collapsed ? 'chevron-right' : 'chevron-left'} className="h-4 w-4" />
          </button>
        )}
      </div>

      {!collapsed && (
        <p className="text-primary-200 mt-6 px-3 text-xs font-semibold tracking-wider uppercase">
          Menu
        </p>
      )}
      <nav className={`flex-1 space-y-1 ${collapsed ? 'mt-6' : 'mt-2'}`}>
        {items.map((it) => (
          <NavLink
            key={it.to}
            to={it.to}
            end={it.end}
            onClick={onNavigate}
            title={collapsed ? it.label : undefined}
            className={({ isActive }) => navLinkClass(isActive, it.danger, collapsed)}
          >
            <Icon name={it.icon} className="h-5 w-5 shrink-0" />
            {!collapsed && <span className="truncate">{it.label}</span>}
          </NavLink>
        ))}
      </nav>

      {collapsed ? (
        <div className="bg-surface text-foreground shadow-elevated mt-4 flex flex-col items-center gap-2 rounded-xl p-2">
          <Avatar name={user.name} className="h-9 w-9" />
          <ThemeToggle compact />
          <button
            type="button"
            title="Log out"
            aria-label="Log out"
            onClick={handleLogout}
            className="rounded-md p-2 text-neutral-600 transition hover:bg-neutral-100 hover:text-neutral-900 dark:text-neutral-300 dark:hover:bg-neutral-800 dark:hover:text-white"
          >
            <Icon name="logout" className="h-4 w-4" />
          </button>
        </div>
      ) : (
        <div className="border-border bg-surface text-foreground shadow-elevated mt-4 rounded-xl border p-3">
          <div className="flex items-center gap-3">
            <Avatar name={user.name} className="h-9 w-9" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold" title={user.email}>
                {user.name}
              </p>
              <p className="text-muted-foreground text-xs">{ROLE_LABEL[user.role]}</p>
            </div>
          </div>
          <div className="border-border mt-2 flex items-center justify-between border-t pt-2">
            <ThemeToggle />
            <button
              type="button"
              title="Log out"
              className="inline-flex items-center gap-2 rounded-md px-2.5 py-2 text-sm font-medium text-neutral-600 transition hover:bg-neutral-100 hover:text-neutral-900 dark:text-neutral-300 dark:hover:bg-neutral-800 dark:hover:text-white"
              onClick={handleLogout}
            >
              <Icon name="logout" className="h-4 w-4" />
              Log out
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Dashboard content topbar ───────────────────────────────────────────────

const SECTION_TITLES: Record<string, string> = {
  '': 'Home',
  onboarding: 'Check-in',
  matches: 'Matches',
  therapists: 'Therapists',
  sessions: 'Sessions',
  messages: 'Messages',
  tools: 'Tools',
  clients: 'Clients',
  availability: 'Availability',
  items: 'Content',
  safety: 'Get help',
  account: 'Account',
};

// Small dropdown helper: tracks open state and closes on outside-click / Escape.
function useMenu() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);
  return { open, setOpen, ref };
}

// Language switcher. i18n isn't wired yet, so this persists the choice and sets
// <html lang> — ready to drive translations when the feature lands.
const LANGS = [
  { code: 'en', label: 'English' },
  { code: 'am', label: 'አማርኛ' },
];

function LanguageSwitcher() {
  const { open, setOpen, ref } = useMenu();
  const [lang, setLang] = useState('en');

  useEffect(() => {
    try {
      const stored = localStorage.getItem('lang');
      if (stored) setLang(stored);
    } catch {
      /* ignore */
    }
  }, []);

  function choose(code: string) {
    setLang(code);
    try {
      localStorage.setItem('lang', code);
    } catch {
      /* ignore */
    }
    if (typeof document !== 'undefined') document.documentElement.lang = code;
    setOpen(false);
  }

  const current = LANGS.find((l) => l.code === lang) ?? { code: 'en', label: 'English' };

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Language: ${current.label}`}
        title="Change language"
        className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-2 text-sm font-medium text-neutral-600 transition hover:bg-neutral-200/60 hover:text-neutral-900 dark:text-neutral-300 dark:hover:bg-neutral-800 dark:hover:text-white"
      >
        <Icon name="globe" className="h-4 w-4" />
        <span>{current.code.toUpperCase()}</span>
      </button>
      {open && (
        <div
          role="menu"
          className="border-border bg-surface shadow-elevated-lg absolute right-0 z-30 mt-2 w-44 overflow-hidden rounded-xl border p-1"
        >
          {LANGS.map((l) => (
            <button
              key={l.code}
              type="button"
              role="menuitemradio"
              aria-checked={l.code === current.code}
              onClick={() => choose(l.code)}
              className="text-foreground hover:bg-muted flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-left text-sm transition"
            >
              {l.label}
              {l.code === current.code && <Icon name="check" className="text-action h-4 w-4" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// Avatar button → Account + Log out menu.
function AccountMenu({ user }: { user: AuthUser }) {
  const { open, setOpen, ref } = useMenu();
  const { logout } = useAuth();
  const navigate = useNavigate();

  async function handleLogout() {
    setOpen(false);
    await logout();
    navigate('/');
  }

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Account menu"
        className="hover:bg-muted flex items-center gap-2.5 rounded-full px-1.5 py-1 transition"
      >
        <Avatar name={user.name} className="h-8 w-8" />
        <div className="hidden text-left leading-tight xl:block">
          <p className="text-foreground text-sm font-semibold">{user.name}</p>
          <p className="text-muted-foreground text-xs">{ROLE_LABEL[user.role]}</p>
        </div>
        <Icon name="chevron-down" className="text-muted-foreground hidden h-4 w-4 xl:block" />
      </button>
      {open && (
        <div
          role="menu"
          className="border-border bg-surface shadow-elevated-lg absolute right-0 z-30 mt-2 w-56 overflow-hidden rounded-xl border p-1"
        >
          <div className="border-border border-b px-3 py-2">
            <p className="text-foreground truncate text-sm font-semibold">{user.name}</p>
            <p className="text-muted-foreground truncate text-xs">{user.email}</p>
          </div>
          <Link
            to="/account"
            role="menuitem"
            onClick={() => setOpen(false)}
            className="text-foreground hover:bg-muted mt-1 flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition"
          >
            <Icon name="user" className="text-muted-foreground h-4 w-4" />
            Account
          </Link>
          <button
            type="button"
            role="menuitem"
            onClick={handleLogout}
            className="text-foreground hover:bg-muted flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm transition"
          >
            <Icon name="logout" className="text-muted-foreground h-4 w-4" />
            Log out
          </button>
        </div>
      )}
    </div>
  );
}

function useSectionTitle(): string {
  const { pathname } = useLocation();
  const seg = pathname.split('/').filter(Boolean)[0] ?? '';
  return SECTION_TITLES[seg] ?? seg.charAt(0).toUpperCase() + seg.slice(1);
}

// Sticky top bar for the authenticated content area (desktop only — small
// screens use the mobile header). Shows the current section + quick actions.
function ContentTopbar({ user }: { user: AuthUser }) {
  const title = useSectionTitle();
  return (
    <header className="border-border bg-surface/80 sticky top-0 z-20 hidden items-center justify-between gap-4 border-b px-6 py-3 backdrop-blur lg:flex lg:px-10">
      <div className="min-w-0">
        <p className="text-muted-foreground text-xs font-medium tracking-wide uppercase">izone</p>
        <h1 className="text-foreground truncate text-base font-semibold">{title}</h1>
      </div>
      <div className="flex items-center gap-1.5">
        {user.role === 'MEMBER' && (
          <Link
            to="/safety"
            className="border-border-strong text-foreground hover:border-action hover:bg-muted inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-sm font-medium transition active:scale-[0.98]"
          >
            <Icon name="lifebuoy" className="text-action h-4 w-4" />
            <span className="hidden sm:inline">Get help</span>
          </Link>
        )}
        <LanguageSwitcher />
        <ThemeToggle compact />
        <span className="bg-border h-6 w-px" />
        <AccountMenu user={user} />
      </div>
    </header>
  );
}

// ─── Authenticated shell (sidebar + content) ────────────────────────────────

function AppShell({ user }: { user: AuthUser }) {
  const [open, setOpen] = useState(false);
  const [collapsed, setCollapsed] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return localStorage.getItem('sidebar-collapsed') === '1';
  });

  function toggleCollapsed() {
    setCollapsed((c) => {
      const next = !c;
      try {
        localStorage.setItem('sidebar-collapsed', next ? '1' : '0');
      } catch {
        // ignore (private mode, etc.)
      }
      return next;
    });
  }

  return (
    <div className="min-h-screen bg-white text-neutral-900 lg:flex dark:bg-neutral-950 dark:text-neutral-100">
      {/* Desktop sidebar (collapsible to an icon rail) */}
      <aside
        className={`border-primary-950/40 from-primary-800 to-primary-950 sticky top-0 hidden h-screen shrink-0 overflow-y-auto border-r bg-gradient-to-b transition-[width] duration-200 lg:block ${
          collapsed ? 'w-[4.5rem] p-2' : 'w-64 p-4'
        }`}
      >
        <SidebarBody user={user} collapsed={collapsed} onToggleCollapse={toggleCollapsed} />
      </aside>

      {/* Mobile top bar */}
      <header className="flex items-center justify-between border-b border-neutral-200 px-4 py-3 lg:hidden dark:border-neutral-800">
        <button
          type="button"
          aria-label="Open menu"
          onClick={() => setOpen(true)}
          className="rounded-md p-2 text-neutral-600 hover:bg-neutral-100 dark:text-neutral-300 dark:hover:bg-neutral-800"
        >
          <Icon name="menu" className="h-5 w-5" />
        </button>
        <Brand />
        <ThemeToggle compact />
      </header>

      {/* Mobile drawer */}
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true">
          <div className="absolute inset-0 bg-black/50" onClick={() => setOpen(false)} />
          <div className="from-primary-800 to-primary-950 absolute top-0 left-0 h-full w-72 overflow-y-auto bg-gradient-to-b p-4 shadow-xl">
            <SidebarBody user={user} onNavigate={() => setOpen(false)} />
          </div>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <ContentTopbar user={user} />
        <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-6 py-8 lg:px-10">
          <Outlet />
        </main>
        <footer className="border-t border-neutral-200 dark:border-neutral-800">
          <div className="mx-auto max-w-6xl px-6 py-6 text-sm text-neutral-500 lg:px-10 dark:text-neutral-400">
            © {new Date().getFullYear()} izone. If you are in crisis, use “Get help now”.
          </div>
        </footer>
      </div>

      {user.role === 'MEMBER' && <GetHelpNow />}
    </div>
  );
}

// ─── Public layout (anonymous / loading) ────────────────────────────────────

const PUBLIC_LINKS = [
  { to: '/', label: 'Home', end: true },
  { to: '/therapists', label: 'Therapists' },
  { to: '/safety', label: 'Safety' },
];

// Glass navbar link — active page gets a filled pill so location is visible.
function publicLinkClass(isActive: boolean): string {
  return `rounded-full px-3.5 py-2 text-sm font-medium transition ${
    isActive
      ? 'bg-muted text-foreground'
      : 'text-muted-foreground hover:bg-muted hover:text-foreground'
  }`;
}

function PublicLayout() {
  const [menuOpen, setMenuOpen] = useState(false);
  const { pathname } = useLocation();

  // Close the mobile menu whenever navigation happens.
  useEffect(() => setMenuOpen(false), [pathname]);

  return (
    <div className="bg-background text-foreground flex min-h-screen flex-col">
      {/* Translucent "glass" nav — lets the hero gradient glow through. */}
      <header className="border-border bg-background/80 sticky top-0 z-30 border-b backdrop-blur-md">
        <nav className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
          <Brand />

          {/* Desktop links */}
          <div className="hidden items-center gap-1 md:flex">
            {PUBLIC_LINKS.map((l) => (
              <NavLink
                key={l.to}
                to={l.to}
                end={l.end}
                className={({ isActive }) => publicLinkClass(isActive)}
              >
                {l.label}
              </NavLink>
            ))}
            <span className="bg-border mx-2 h-6 w-px" aria-hidden="true" />
            <Link to="/login" className={publicLinkClass(false)}>
              Log in
            </Link>
            <Link
              to="/register"
              className="bg-action text-on-action shadow-elevated ml-1 rounded-full px-4 py-2 text-sm font-semibold transition hover:opacity-90 active:scale-[0.98]"
            >
              Get started
            </Link>
            <ThemeToggle compact />
          </div>

          {/* Mobile: CTA stays visible, everything else in the menu */}
          <div className="flex items-center gap-2 md:hidden">
            <Link
              to="/register"
              className="bg-action text-on-action rounded-full px-3.5 py-2 text-sm font-semibold transition active:scale-[0.98]"
            >
              Get started
            </Link>
            <button
              type="button"
              aria-label={menuOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((o) => !o)}
              className="text-muted-foreground hover:bg-muted hover:text-foreground rounded-md p-2 transition"
            >
              <Icon name={menuOpen ? 'close' : 'menu'} className="h-5 w-5" />
            </button>
          </div>
        </nav>

        {/* Mobile menu panel */}
        {menuOpen && (
          <div className="border-border bg-surface shadow-elevated-lg border-t md:hidden">
            <div className="mx-auto max-w-7xl space-y-1 px-4 py-3 sm:px-6">
              {PUBLIC_LINKS.map((l) => (
                <NavLink
                  key={l.to}
                  to={l.to}
                  end={l.end}
                  className={({ isActive }) =>
                    `block rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                      isActive
                        ? 'bg-muted text-foreground'
                        : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                    }`
                  }
                >
                  {l.label}
                </NavLink>
              ))}
              <Link
                to="/login"
                className="text-muted-foreground hover:bg-muted hover:text-foreground block rounded-lg px-3 py-2.5 text-sm font-medium transition"
              >
                Log in
              </Link>
              <div className="border-border flex items-center justify-between border-t pt-2">
                <span className="text-muted-foreground px-3 text-xs">Theme</span>
                <ThemeToggle />
              </div>
            </div>
          </div>
        )}
      </header>

      <main id="main" className="mx-auto w-full max-w-5xl flex-1 px-6 py-12">
        <Outlet />
      </main>

      <PublicFooter />
      <GetHelpNow />
    </div>
  );
}

function PublicFooter() {
  return (
    <footer className="border-border bg-surface border-t">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:grid-cols-2 sm:px-6 lg:grid-cols-4 lg:px-8">
        {/* Brand + mission */}
        <div className="sm:col-span-2 lg:col-span-1">
          <Brand />
          <p className="text-muted-foreground mt-3 max-w-xs text-sm">
            Private mental-health check-ins and support that meets you where you are.
          </p>
        </div>

        <FooterColumn
          title="Explore"
          links={[
            { to: '/', label: 'Home' },
            { to: '/therapists', label: 'Find a therapist' },
            { to: '/items', label: 'Resources' },
          ]}
        />
        <FooterColumn
          title="Get started"
          links={[
            { to: '/register', label: 'Create an account' },
            { to: '/login', label: 'Log in' },
          ]}
        />
        <div>
          <h2 className="text-foreground text-sm font-semibold">Safety</h2>
          <ul className="mt-3 space-y-2">
            <li>
              <Link
                to="/safety"
                className="text-muted-foreground hover:text-foreground text-sm transition"
              >
                Crisis resources
              </Link>
            </li>
          </ul>
          <p className="text-muted-foreground mt-4 text-xs leading-relaxed">
            izone is not an emergency service. If you're in immediate danger, contact your local
            emergency number.
          </p>
        </div>
      </div>
      <div className="border-border border-t">
        <div className="text-muted-foreground mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-5 text-sm sm:px-6 lg:px-8">
          <span>© {new Date().getFullYear()} izone. All rights reserved.</span>
          <span>If you are in crisis, use “Get help now”.</span>
        </div>
      </div>
    </footer>
  );
}

function FooterColumn({ title, links }: { title: string; links: { to: string; label: string }[] }) {
  return (
    <div>
      <h2 className="text-foreground text-sm font-semibold">{title}</h2>
      <ul className="mt-3 space-y-2">
        {links.map((l) => (
          <li key={l.to}>
            <Link
              to={l.to}
              className="text-muted-foreground hover:text-foreground text-sm transition"
            >
              {l.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function RootLayout() {
  const { status, user } = useAuth();
  if (status === 'authenticated' && user) {
    return <AppShell user={user} />;
  }
  return <PublicLayout />;
}

// ─── Icons (inline, dependency-free) ─────────────────────────────────────────

const ICON_PATHS: Record<string, ReactNode> = {
  home: (
    <>
      <path d="M3 10.5 12 3l9 7.5" />
      <path d="M5 9.5V21h14V9.5" />
    </>
  ),
  clipboard: (
    <>
      <rect x="6" y="4" width="12" height="17" rx="2" />
      <path d="M9 4h6v3H9z" />
      <path d="M9 13l2 2 4-4" />
    </>
  ),
  heart: (
    <path d="M12 20s-7-4.3-7-9.3A3.7 3.7 0 0 1 12 7a3.7 3.7 0 0 1 7 3.7C19 15.7 12 20 12 20Z" />
  ),
  users: (
    <>
      <circle cx="9" cy="8" r="3" />
      <path d="M3.5 20a5.5 5.5 0 0 1 11 0" />
      <path d="M16 5.5a3 3 0 0 1 0 5" />
      <path d="M18 20a5.5 5.5 0 0 0-3-4.9" />
    </>
  ),
  calendar: (
    <>
      <rect x="4" y="5" width="16" height="16" rx="2" />
      <path d="M8 3v4M16 3v4M4 10h16" />
    </>
  ),
  chat: <path d="M21 11.5a8 8 0 0 1-11.6 7.1L4 20l1.4-5.4A8 8 0 1 1 21 11.5Z" />,
  grid: (
    <>
      <rect x="4" y="4" width="7" height="7" rx="1.5" />
      <rect x="13" y="4" width="7" height="7" rx="1.5" />
      <rect x="4" y="13" width="7" height="7" rx="1.5" />
      <rect x="13" y="13" width="7" height="7" rx="1.5" />
    </>
  ),
  lifebuoy: (
    <>
      <circle cx="12" cy="12" r="9" />
      <circle cx="12" cy="12" r="3.5" />
      <path d="M5 5l4 4M15 15l4 4M19 5l-4 4M9 15l-4 4" />
    </>
  ),
  doc: (
    <>
      <path d="M7 3h7l5 5v13H7z" />
      <path d="M14 3v5h5" />
    </>
  ),
  logout: (
    <>
      <path d="M14 4h5v16h-5" />
      <path d="M10 8l-4 4 4 4" />
      <path d="M6 12h10" />
    </>
  ),
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  close: <path d="M6 6l12 12M18 6 6 18" />,
  'chevron-left': <path d="M15 6l-6 6 6 6" />,
  'chevron-right': <path d="M9 6l6 6-6 6" />,
  'chevron-down': <path d="M6 9l6 6 6-6" />,
  check: <path d="M20 6 9 17l-5-5" />,
  user: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 20a8 8 0 0 1 16 0" />
    </>
  ),
  globe: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18" />
      <path d="M12 3c2.5 2.5 2.5 15 0 18M12 3c-2.5 2.5-2.5 15 0 18" />
    </>
  ),
  sun: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5 19 19M19 5l-1.5 1.5M6.5 17.5 5 19" />
    </>
  ),
  moon: <path d="M20 13.5A8 8 0 1 1 10.5 4 6.5 6.5 0 0 0 20 13.5Z" />,
  desktop: (
    <>
      <rect x="3" y="4" width="18" height="12" rx="2" />
      <path d="M8 20h8M12 16v4" />
    </>
  ),
};

function Icon({ name, className }: { name: string; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {ICON_PATHS[name]}
    </svg>
  );
}
