'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Activity,
  Bot,
  ChevronRight,
  Compass,
  FileText,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Monitor,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  Search,
  Settings,
  Sun,
  Wrench,
  X,
} from 'lucide-react';
import { doc, updateDoc } from 'firebase/firestore';
import { cn } from '@/lib/utils';
import { isBotBuilderEnabled } from '@/lib/flags';
import { siteConfig } from '@/config/site';
import { getFirebaseDb } from '@/lib/firebase/client';
import { useAuth } from '@/components/providers/auth-provider';
import { useTheme } from '@/components/providers/theme-provider';
import { Button } from '@/components/ui/button';
import { CommandPalette } from '@/components/ui/command-palette';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';

interface InspectorContextValue {
  inspectorContent: React.ReactNode | null;
  inspectorTitle: string;
  inspectorOpen: boolean;
  setInspector: (opts: { title?: string; content: React.ReactNode | null; open?: boolean }) => void;
  setInspectorOpen: (open: boolean) => void;
}

const InspectorContext = React.createContext<InspectorContextValue | null>(null);

export function useInspector() {
  const ctx = React.useContext(InspectorContext);
  if (!ctx) throw new Error('useInspector must be used within AppShell');
  return ctx;
}

const NAV_ITEMS = [
  { href: '/app', label: 'Dashboard', icon: LayoutDashboard, exact: true },
  { href: '/app/agents', label: 'Agents', icon: Bot, exact: false },
  { href: '/app/chat', label: 'Chat', icon: MessageSquare, exact: false },
  { href: '/app/runs', label: 'Runs', icon: Activity, exact: false },
  { href: '/app/artifacts', label: 'Artifacts', icon: FileText, exact: false },
  { href: '/app/settings', label: 'Settings', icon: Settings, exact: false },
];

function getBreadcrumbs(pathname: string): Array<{ label: string; href: string }> {
  const parts = pathname.split('/').filter(Boolean);
  if (parts.length <= 1) return [{ label: 'Dashboard', href: '/app' }];

  const map: Record<string, string> = {
    app: 'Dashboard',
    agents: 'Agents',
    chat: 'Chat',
    runs: 'Runs',
    artifacts: 'Artifacts',
    settings: 'Settings',
    onboarding: 'Onboarding',
    builder: 'Builder',
  };

  const crumbs: Array<{ label: string; href: string }> = [];
  let acc = '';
  for (let i = 0; i < parts.length; i++) {
    const seg = parts[i]!;
    acc += `/${seg}`;
    if (i === 0 && seg === 'app') {
      crumbs.push({ label: 'PaperPilot', href: '/app' });
      continue;
    }
    crumbs.push({
      label: map[seg] || seg.slice(0, 18),
      href: acc,
    });
  }
  return crumbs;
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, profile, settings, signOut } = useAuth();
  const { theme, setTheme } = useTheme();

  const [collapsed, setCollapsed] = React.useState(false);
  const [mobileNavOpen, setMobileNavOpen] = React.useState(false);
  const [userMenuOpen, setUserMenuOpen] = React.useState(false);
  const [cmdOpen, setCmdOpen] = React.useState(false);

  const [inspectorContent, setInspectorContent] = React.useState<React.ReactNode | null>(null);
  const [inspectorTitle, setInspectorTitle] = React.useState('Inspector');
  const [inspectorOpen, setInspectorOpen] = React.useState(false);
  const [inspectorWidth, setInspectorWidth] = React.useState(360);
  const resizingRef = React.useRef(false);

  // Sync Firestore persisted theme on first load
  const syncedThemeRef = React.useRef(false);
  React.useEffect(() => {
    if (settings?.ui?.theme && !syncedThemeRef.current) {
      syncedThemeRef.current = true;
      setTheme(settings.ui.theme);
    }
  }, [settings?.ui?.theme, setTheme]);

  const handleCycleTheme = async () => {
    const order: Array<'dark' | 'light' | 'system'> = ['dark', 'light', 'system'];
    const next = order[(order.indexOf(theme) + 1) % order.length]!;
    setTheme(next);
    if (user) {
      try {
        const db = getFirebaseDb();
        await updateDoc(doc(db, 'users', user.uid), { 'settings.ui.theme': next });
      } catch {
        // Best-effort persistence; localStorage already updated
      }
    }
  };

  const setInspector = React.useCallback(
    (opts: { title?: string; content: React.ReactNode | null; open?: boolean }) => {
      if (opts.title !== undefined) setInspectorTitle(opts.title);
      setInspectorContent(opts.content);
      if (opts.open !== undefined) setInspectorOpen(opts.open);
    },
    []
  );

  // Clear inspector when navigating between top-level sections
  React.useEffect(() => {
    setMobileNavOpen(false);
    setUserMenuOpen(false);
  }, [pathname]);

  // Resizable inspector drag
  React.useEffect(() => {
    const onMove = (e: MouseEvent) => {
      if (!resizingRef.current) return;
      const next = Math.min(560, Math.max(280, window.innerWidth - e.clientX));
      setInspectorWidth(next);
    };
    const onUp = () => {
      resizingRef.current = false;
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, []);

  const navItems = React.useMemo(() => {
    const items = [...NAV_ITEMS];
    if (isBotBuilderEnabled()) {
      items.push({ href: '/app/builder', label: 'Builder', icon: Wrench, exact: false });
    }
    return items;
  }, []);

  const breadcrumbs = React.useMemo(() => getBreadcrumbs(pathname), [pathname]);

  const ThemeIcon = theme === 'light' ? Sun : theme === 'system' ? Monitor : Moon;

  return (
    <InspectorContext.Provider
      value={{
        inspectorContent,
        inspectorTitle,
        inspectorOpen,
        setInspector,
        setInspectorOpen,
      }}
    >
      <div className="flex h-screen w-full overflow-hidden bg-[var(--bg)] text-[var(--text)]">
        {/* Desktop Sidebar (248px or 64px rail) */}
        <aside
          aria-label="Primary sidebar"
          className={cn(
            'hidden md:flex shrink-0 flex-col border-r border-[var(--border)] bg-[var(--surface-1)] transition-[width] duration-200 ease-out',
            collapsed ? 'w-[64px]' : 'w-[248px]'
          )}
        >
          <div className="flex h-14 items-center justify-between border-b border-[var(--border)] px-3">
            {!collapsed && (
              <Link
                href="/app"
                className="flex items-center gap-2.5 px-1 font-semibold tracking-[-0.02em]"
              >
                <span className="flex h-7 w-7 items-center justify-center rounded-[8px] bg-[var(--primary)] text-[var(--on-primary)]">
                  <Compass className="h-4 w-4" strokeWidth={1.75} />
                </span>
                <span className="text-sm">{siteConfig.name}</span>
              </Link>
            )}
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setCollapsed((c) => !c)}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className={collapsed ? 'mx-auto' : ''}
            >
              {collapsed ? (
                <PanelLeftOpen className="h-4 w-4" strokeWidth={1.5} />
              ) : (
                <PanelLeftClose className="h-4 w-4" strokeWidth={1.5} />
              )}
            </Button>
          </div>

          <nav className="flex-1 space-y-1 p-2 overflow-y-auto" aria-label="Workspace navigation">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = item.exact
                ? pathname === item.href
                : pathname === item.href || pathname.startsWith(`${item.href}/`);

              const linkEl = (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    'flex items-center gap-3 rounded-[8px] px-2.5 py-2 text-sm font-medium transition-colors duration-150',
                    active
                      ? 'bg-[var(--surface-3)] text-[var(--text)]'
                      : 'text-[var(--text-muted)] hover:bg-[var(--surface-2)] hover:text-[var(--text)]',
                    collapsed && 'justify-center px-0'
                  )}
                >
                  <Icon
                    className={cn('h-4 w-4 shrink-0', active && 'text-[var(--primary)]')}
                    strokeWidth={1.5}
                  />
                  {!collapsed && <span className="truncate">{item.label}</span>}
                </Link>
              );

              if (collapsed) {
                return (
                  <Tooltip key={item.href}>
                    <TooltipTrigger asChild>{linkEl}</TooltipTrigger>
                    <TooltipContent side="right">{item.label}</TooltipContent>
                  </Tooltip>
                );
              }
              return linkEl;
            })}
          </nav>

          {/* Status summary in sidebar footer */}
          <div className="border-t border-[var(--border)] p-3">
            {collapsed ? (
              <Tooltip>
                <TooltipTrigger asChild>
                  <Link
                    href="/app/settings"
                    className="mx-auto flex h-8 w-8 items-center justify-center rounded-[8px] bg-[var(--surface-2)]"
                    aria-label="Connection status"
                  >
                    <span
                      className={cn(
                        'h-2 w-2 rounded-full',
                        settings?.gemini.connected ? 'bg-[var(--accent)]' : 'bg-[var(--warning)]'
                      )}
                    />
                  </Link>
                </TooltipTrigger>
                <TooltipContent side="right">
                  {settings?.gemini.connected ? 'Gemini connected' : 'Gemini setup required'}
                </TooltipContent>
              </Tooltip>
            ) : (
              <Link
                href="/app/settings"
                className="flex items-center justify-between rounded-[8px] border border-[var(--border)] bg-[var(--surface-2)] px-3 py-2 text-xs hover:bg-[var(--surface-3)]"
              >
                <span className="flex items-center gap-2 text-[var(--text-muted)]">
                  <span
                    className={cn(
                      'h-2 w-2 rounded-full',
                      settings?.gemini.connected ? 'bg-[var(--accent)]' : 'bg-[var(--warning)]'
                    )}
                  />
                  Gemini
                </span>
                <span className="font-mono text-[11px] text-[var(--text)]">
                  {settings?.gemini.connected ? 'Ready' : 'Setup'}
                </span>
              </Link>
            )}
          </div>
        </aside>

        {/* Main Column */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Top Bar */}
          <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-[var(--border)] bg-[var(--surface-1)] px-4">
            <div className="flex min-w-0 items-center gap-2">
              <Button
                variant="ghost"
                size="icon"
                className="md:hidden"
                onClick={() => setMobileNavOpen(true)}
                aria-label="Open navigation menu"
              >
                <Menu className="h-5 w-5" strokeWidth={1.5} />
              </Button>

              <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1.5 text-sm">
                {breadcrumbs.map((crumb, idx) => (
                  <React.Fragment key={crumb.href}>
                    {idx > 0 && (
                      <ChevronRight
                        className="h-3.5 w-3.5 shrink-0 text-[var(--text-faint)]"
                        strokeWidth={1.5}
                      />
                    )}
                    <Link
                      href={crumb.href}
                      className={cn(
                        'truncate',
                        idx === breadcrumbs.length - 1
                          ? 'font-medium text-[var(--text)]'
                          : 'text-[var(--text-muted)] hover:text-[var(--text)]'
                      )}
                    >
                      {crumb.label}
                    </Link>
                  </React.Fragment>
                ))}
              </nav>
            </div>

            <div className="flex items-center gap-1.5">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setCmdOpen(true)}
                aria-label="Open command palette"
                className="hidden sm:inline-flex text-[var(--text-muted)]"
              >
                <Search className="h-3.5 w-3.5" strokeWidth={1.5} />
                <span className="text-xs">Search</span>
                <kbd className="ml-1 rounded-[4px] border border-[var(--border)] bg-[var(--surface-1)] px-1 font-mono text-[10px]">
                  ⌘K
                </kbd>
              </Button>

              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={handleCycleTheme}
                    aria-label={`Theme: ${theme}. Click to cycle theme.`}
                  >
                    <ThemeIcon className="h-4 w-4" strokeWidth={1.5} />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>Theme: {theme}</TooltipContent>
              </Tooltip>

              {inspectorContent && (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => setInspectorOpen((v) => !v)}
                      aria-label={inspectorOpen ? 'Close inspector' : 'Open inspector'}
                    >
                      {inspectorOpen ? (
                        <PanelRightClose className="h-4 w-4" strokeWidth={1.5} />
                      ) : (
                        <PanelRightOpen className="h-4 w-4" strokeWidth={1.5} />
                      )}
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>
                    {inspectorOpen ? 'Hide Inspector' : 'Show Inspector'}
                  </TooltipContent>
                </Tooltip>
              )}

              {/* User Menu */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setUserMenuOpen((o) => !o)}
                  aria-label="User menu"
                  aria-expanded={userMenuOpen}
                  className="flex h-8 items-center gap-2 rounded-[8px] border border-[var(--border)] bg-[var(--surface-2)] px-2 text-xs font-medium hover:bg-[var(--surface-3)] cursor-pointer"
                >
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[var(--primary)]/20 text-[11px] font-semibold text-[var(--primary)]">
                    {(profile?.displayName || profile?.email || 'R')[0]?.toUpperCase()}
                  </span>
                  <span className="hidden max-w-[120px] truncate sm:inline">
                    {profile?.displayName || 'Researcher'}
                  </span>
                </button>

                {userMenuOpen && (
                  <div
                    role="menu"
                    className="popover-shadow absolute right-0 mt-2 w-56 rounded-[12px] border border-[var(--border)] bg-[var(--surface-2)] p-1.5 z-50"
                  >
                    <div className="border-b border-[var(--border)] px-2.5 py-2">
                      <p className="truncate text-xs font-medium text-[var(--text)]">
                        {profile?.displayName || 'Researcher'}
                      </p>
                      <p className="truncate text-[11px] text-[var(--text-muted)]">
                        {profile?.email}
                      </p>
                    </div>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setUserMenuOpen(false);
                        router.push('/app/settings');
                      }}
                      className="mt-1 flex w-full items-center gap-2 rounded-[8px] px-2.5 py-1.5 text-left text-xs text-[var(--text)] hover:bg-[var(--surface-3)] cursor-pointer"
                    >
                      <Settings className="h-3.5 w-3.5" strokeWidth={1.5} />
                      Settings
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={async () => {
                        setUserMenuOpen(false);
                        await signOut();
                        router.replace('/login');
                      }}
                      className="flex w-full items-center gap-2 rounded-[8px] px-2.5 py-1.5 text-left text-xs text-[var(--danger)] hover:bg-[var(--surface-3)] cursor-pointer"
                    >
                      <LogOut className="h-3.5 w-3.5" strokeWidth={1.5} />
                      Sign out
                    </button>
                  </div>
                )}
              </div>
            </div>
          </header>

          {/* Content + Optional Inspector */}
          <div className="flex min-h-0 flex-1 overflow-hidden">
            <main className="min-w-0 flex-1 overflow-y-auto">{children}</main>

            {/* Desktop Resizable Inspector */}
            {inspectorContent && inspectorOpen && (
              <aside
                aria-label={inspectorTitle}
                style={{ width: `${inspectorWidth}px` }}
                className="relative hidden lg:flex shrink-0 flex-col border-l border-[var(--border)] bg-[var(--surface-1)]"
              >
                <div
                  role="separator"
                  aria-orientation="vertical"
                  onMouseDown={() => {
                    resizingRef.current = true;
                  }}
                  className="absolute inset-y-0 -left-1 w-2 cursor-col-resize hover:bg-[var(--primary)]/30"
                />
                <div className="flex h-12 shrink-0 items-center justify-between border-b border-[var(--border)] px-4">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    {inspectorTitle}
                  </span>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => setInspectorOpen(false)}
                    aria-label="Close inspector"
                  >
                    <X className="h-4 w-4" strokeWidth={1.5} />
                  </Button>
                </div>
                <div className="flex-1 overflow-y-auto p-4">{inspectorContent}</div>
              </aside>
            )}
          </div>
        </div>

        {/* Mobile Bottom Sheet Navigation */}
        {mobileNavOpen && (
          <div className="fixed inset-0 z-50 md:hidden">
            <div
              className="fixed inset-0 bg-black/70 backdrop-blur-xs"
              onClick={() => setMobileNavOpen(false)}
            />
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Mobile navigation"
              className="popover-shadow fixed inset-x-0 bottom-0 z-50 rounded-t-[16px] border-t border-[var(--border)] bg-[var(--surface-1)] p-4 pb-6"
            >
              <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-[var(--border)]" />
              <div className="mb-3 flex items-center justify-between">
                <span className="text-sm font-semibold">{siteConfig.name}</span>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setMobileNavOpen(false)}
                  aria-label="Close navigation menu"
                >
                  <X className="h-4 w-4" strokeWidth={1.5} />
                </Button>
              </div>
              <nav className="grid grid-cols-2 gap-2">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const active = item.exact
                    ? pathname === item.href
                    : pathname === item.href || pathname.startsWith(`${item.href}/`);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMobileNavOpen(false)}
                      className={cn(
                        'flex items-center gap-2.5 rounded-[8px] border px-3 py-2.5 text-sm font-medium',
                        active
                          ? 'border-[var(--primary)]/40 bg-[var(--surface-3)] text-[var(--text)]'
                          : 'border-[var(--border)] bg-[var(--surface-2)] text-[var(--text-muted)]'
                      )}
                    >
                      <Icon className="h-4 w-4" strokeWidth={1.5} />
                      <span>{item.label}</span>
                    </Link>
                  );
                })}
              </nav>
            </div>
          </div>
        )}

        {/* Mobile Full-Screen Inspector Sheet */}
        {inspectorContent && inspectorOpen && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label={inspectorTitle}
            className="fixed inset-0 z-50 flex flex-col bg-[var(--surface-1)] lg:hidden"
          >
            <div className="flex h-14 items-center justify-between border-b border-[var(--border)] px-4">
              <span className="text-sm font-semibold">{inspectorTitle}</span>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setInspectorOpen(false)}
                aria-label="Close inspector"
              >
                <X className="h-4 w-4" strokeWidth={1.5} />
              </Button>
            </div>
            <div className="flex-1 overflow-y-auto p-4">{inspectorContent}</div>
          </div>
        )}

        <CommandPalette open={cmdOpen} onOpenChange={setCmdOpen} />
      </div>
    </InspectorContext.Provider>
  );
}
