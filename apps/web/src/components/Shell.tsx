import {
  Link,
  Outlet,
  useNavigate,
  useRouterState,
} from '@tanstack/react-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { todayLocal } from '@subrent/shared';
import {
  ArrowRight,
  Bell,
  Building2,
  CalendarDays,
  CreditCard,
  DoorOpen,
  FileText,
  Home,
  Inbox,
  LogOut,
  Map as MapIcon,
  Plus,
  Search,
  UserPlus,
  Users,
  Wallet,
  Wrench,
  ChevronRight,
  type LucideIcon,
} from 'lucide-react';
import { cedi, initials, todayLabel } from '../data/format';
import { useDwellData } from '../data/derive';
import { signOut, useSession } from '../sync';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Logo } from './Icon';
import { OverlayProvider, useOverlay } from './overlays';
import { SyncBadge } from './SyncBadge';
import { Login } from '../pages/Login';

const NAV: { to: string; label: string; a11y: string; icon: LucideIcon; exact?: boolean; badge?: boolean }[] = [
  { to: '/', label: 'Today', a11y: 'Today', icon: Home, exact: true },
  { to: '/sites', label: 'Portfolio', a11y: 'Portfolio', icon: Building2 },
  { to: '/map', label: 'Map', a11y: 'Map', icon: MapIcon },
  { to: '/calendar', label: 'Calendar', a11y: 'Calendar', icon: CalendarDays },
  { to: '/inbox', label: 'Inbox', a11y: 'Inbox', icon: Inbox, badge: true },
  { to: '/tenants', label: 'People', a11y: 'People', icon: Users },
  { to: '/money', label: 'Money', a11y: 'Money', icon: Wallet },
  { to: '/issues', label: 'Issues', a11y: 'Issues', icon: Wrench },
  { to: '/reminders', label: 'Reminders', a11y: 'Reminders', icon: Bell },
];

const SEARCH_ICONS: Record<'building' | 'room' | 'people' | 'calendar' | 'money' | 'map', LucideIcon> = {
  building: Building2,
  room: DoorOpen,
  people: Users,
  calendar: CalendarDays,
  money: Wallet,
  map: MapIcon,
};

export function Shell() {
  const session = useSession();
  const location = useRouterState({ select: (state) => state.location.pathname });
  const [searchOpen, setSearchOpen] = useState(false);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setSearchOpen((open) => !open);
      }
      if (event.key === 'Escape') setSearchOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  if (session === undefined) {
    return (
      <div className="grid min-h-dvh place-items-center p-4 font-sans text-tx">
        <div className="flex flex-col items-center gap-2.5">
          <Logo width={44} height={48} />
          <span className="text-mu">Opening Dwell…</span>
        </div>
      </div>
    );
  }
  if (session === null) return <Login />;

  return (
    <OverlayProvider>
      <div className="relative flex min-h-dvh bg-bg font-sans text-tx">
        <Sidebar path={location} />
        <div className="flex min-w-0 flex-1 flex-col">
          <div
            className={cn(
              'relative flex w-full flex-1 flex-col',
              location !== '/map' &&
                'gap-11 px-12 pt-7 pb-16 max-[1180px]:px-8 max-[900px]:mx-auto max-[900px]:max-w-[680px] max-[900px]:gap-[26px] max-[900px]:px-5 max-[900px]:pt-6 max-[900px]:pb-[calc(124px+env(safe-area-inset-bottom))] print:max-w-none print:gap-0 print:p-0',
            )}
          >
            <Outlet />
          </div>
        </div>
        <MobileNav path={location} />
        <SearchPalette open={searchOpen} onClose={() => setSearchOpen(false)} />
        <SearchButtonBridge onOpen={() => setSearchOpen(true)} />
      </div>
    </OverlayProvider>
  );
}

function Sidebar({ path }: { path: string }) {
  const data = useDwellData();
  const session = useSession();
  const navigate = useNavigate();
  const unread = data?.unread ?? 0;

  return (
    <aside
      className="sticky top-0 z-[15] flex min-h-dvh w-[var(--side)] flex-[0_0_var(--side)] flex-col gap-8 self-start border-r border-ln bg-[#0a0907] px-[18px] py-7 max-[900px]:hidden print:hidden"
      aria-label="Dwell"
    >
      <Link to="/" className="flex min-h-11 items-center gap-3 px-2" aria-label="Dwell home">
        <Logo width={32} height={36} />
        <span className="font-display text-[30px] font-extrabold tracking-[-0.04em] text-tx">Dwell</span>
      </Link>

      <nav className="flex flex-col gap-1" aria-label="Main">
        {NAV.map((item) => {
          const active = item.exact ? path === item.to : path.startsWith(item.to);
          const NavIcon = item.icon;
          return (
            <Link
              key={item.to}
              to={item.to as never}
              aria-label={item.a11y}
              activeOptions={item.exact ? { exact: true } : undefined}
              className={cn(
                'flex min-h-11 items-center gap-3 rounded-full px-3.5 font-medium transition-[color,background-color,transform]',
                active
                  ? 'bg-tx font-semibold text-bink'
                  : 'text-mu hover:translate-x-[3px] hover:bg-s2 hover:text-tx',
              )}
            >
              <NavIcon className="size-5 shrink-0" strokeWidth={1.75} />
              <span>{item.label}</span>
              {item.badge && unread > 0 ? (
                <span className="ml-auto inline-flex h-[22px] min-h-[22px] items-center justify-center rounded-full bg-gold px-2 text-xs font-semibold text-ink">
                  {unread}
                </span>
              ) : null}
            </Link>
          );
        })}
      </nav>

      <div className="mt-auto flex flex-col gap-3.5">
        <div className="self-start">
          <SyncBadge />
        </div>
        <Link
          to="/settings"
          className="flex items-center gap-3 rounded-[20px] border border-ln bg-s1 p-2.5 transition-[border-color,background-color] hover:border-[#4b473d] hover:bg-s2"
          aria-label="Settings"
        >
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-gold font-display font-extrabold text-ink">
            {initials(session?.user.name ?? 'Dwell')}
          </span>
          <span className="flex min-w-0 flex-col leading-[1.3]">
            <b className="truncate font-semibold text-tx">{session?.user.name ?? 'Partner'}</b>
            <span className="text-xs text-mu">Partner · Settings</span>
          </span>
          <ChevronRight className="ml-auto size-4 shrink-0 text-mu" strokeWidth={1.8} />
        </Link>
        <Link to="/more" className="sr-only" aria-label="More">More</Link>
        <button
          type="button"
          className="flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-[14px] border-0 bg-transparent px-3 text-[13px] text-mu transition-colors hover:bg-s3"
          onClick={() => {
            signOut()
              .then(() => navigate({ to: '/' }))
              .catch((error: Error) => window.alert(error.message));
          }}
        >
          <LogOut className="size-[17px]" strokeWidth={1.8} /> Sign out
        </button>
      </div>
    </aside>
  );
}

function MobileNav({ path }: { path: string }) {
  const { openAdd } = useOverlay();
  const data = useDwellData();
  const todayActive = path === '/';
  const sitesActive = path.startsWith('/sites') || path.startsWith('/units') || path.startsWith('/leases');
  const inboxActive = path.startsWith('/inbox') || path.startsWith('/issues') || path.startsWith('/reminders');
  const calendarActive = path.startsWith('/calendar');
  const itemClass = (active: boolean) =>
    cn(
      'relative flex min-h-[52px] flex-1 flex-col items-center justify-center gap-px rounded-full text-[10px] font-semibold',
      active ? 'text-gold' : 'text-mu',
    );

  return (
    <nav
      className="fixed right-3.5 bottom-[calc(14px+env(safe-area-inset-bottom))] left-3.5 z-[55] hidden h-[68px] items-center justify-between gap-1 rounded-full border border-ln bg-[rgba(20,18,14,0.95)] px-3.5 shadow-[0_18px_50px_rgba(0,0,0,0.55)] backdrop-blur-md max-[900px]:flex print:hidden"
      aria-label="Main mobile"
    >
      <Link to="/" aria-label="Today mobile" className={itemClass(todayActive)}>
        <Home className="size-[22px]" strokeWidth={1.9} />
        <span>Today</span>
      </Link>
      <Link to="/sites" aria-label="Sites mobile" className={itemClass(sitesActive)}>
        <Building2 className="size-[22px]" strokeWidth={1.9} />
      </Link>
      <button
        type="button"
        className="mt-[-28px] flex size-[62px] shrink-0 cursor-pointer items-center justify-center rounded-full border-[5px] border-bg bg-gold text-ink shadow-[0_12px_28px_rgba(255,185,31,0.25)] transition-transform active:scale-[0.92]"
        aria-label="Add"
        onClick={() => openAdd('menu')}
      >
        <Plus className="size-[26px]" strokeWidth={2.4} />
      </button>
      <Link
        to="/inbox"
        aria-label="Inbox mobile"
        className={cn(
          itemClass(inboxActive),
          (data?.unread ?? 0) > 0 &&
            "after:absolute after:top-2 after:right-[calc(50%-16px)] after:size-[7px] after:rounded-full after:bg-gold after:content-['']",
        )}
      >
        <Inbox className="size-[22px]" strokeWidth={1.9} />
      </Link>
      <Link to="/calendar" aria-label="Calendar mobile" className={itemClass(calendarActive)}>
        <CalendarDays className="size-[22px]" strokeWidth={1.9} />
      </Link>
    </nav>
  );
}

function SearchButtonBridge({ onOpen }: { onOpen: () => void }) {
  useEffect(() => {
    const listener = () => onOpen();
    window.addEventListener('dwell:search', listener);
    return () => window.removeEventListener('dwell:search', listener);
  }, [onOpen]);
  return null;
}

export function openSearch() {
  window.dispatchEvent(new Event('dwell:search'));
}

function SearchPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const data = useDwellData();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      window.setTimeout(() => inputRef.current?.focus(), 30);
    }
  }, [open]);

  const results = useMemo(() => {
    if (!data) return [];
    const needle = query.trim().toLowerCase();
    const rows: { label: string; sub: string; to: string; params?: Record<string, string>; icon: keyof typeof SEARCH_ICONS }[] = [
      ...data.siteInfos.map((site) => ({
        label: site.site.name,
        sub: `${site.occupied}/${site.total} rooms let · ${site.site.address ?? 'Site'}`,
        to: '/sites/$siteId',
        params: { siteId: site.site.id },
        icon: 'building' as const,
      })),
      ...data.rooms.map((room) => ({
        label: room.unit.name,
        sub: `${room.site.name} · ${room.tenantName}`,
        to: '/units/$unitId',
        params: { unitId: room.unit.id },
        icon: 'room' as const,
      })),
      ...data.tenants.map((tenant) => ({
        label: tenant.name,
        sub: tenant.phone ?? 'Tenant',
        to: '/tenants/$tenantId',
        params: { tenantId: tenant.id },
        icon: 'people' as const,
      })),
      { label: 'Money', sub: 'Payments, expenses, and rent due', to: '/money', icon: 'money' as const },
      { label: 'Calendar', sub: 'Everything coming up', to: '/calendar', icon: 'calendar' as const },
      { label: 'Map', sub: 'Where your rooms are', to: '/map', icon: 'map' as const },
    ];
    const filtered = needle
      ? rows.filter((row) => `${row.label} ${row.sub}`.toLowerCase().includes(needle))
      : rows.slice(0, 8);
    return filtered.slice(0, 10);
  }, [data, query]);

  if (!open) return null;

  return (
    <>
      <button
        type="button"
        className="fixed inset-0 z-[80] cursor-default border-0 bg-[rgba(10,9,7,0.6)] animate-inv-fade"
        aria-label="Close search"
        onClick={onClose}
      />
      <div
        className="fixed top-1/2 left-1/2 z-[90] w-[min(620px,calc(100vw-32px))] -translate-x-1/2 -translate-y-1/2 animate-inv-modal rounded-[28px] border border-ln bg-[rgba(23,22,18,0.9)] p-3 text-tx shadow-[0_24px_60px_rgba(0,0,0,0.5)] backdrop-blur-[14px]"
        role="dialog"
        aria-label="Search"
      >
        <div className="flex items-center gap-2.5 px-2 pt-1 pb-2.5">
          <Search className="size-[18px] shrink-0 text-mu" strokeWidth={1.8} />
          <input
            ref={inputRef}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search sites, rooms, people…"
            aria-label="Search sites, rooms, people"
            className="min-h-10 flex-1 border-0 bg-transparent px-1 text-[17px] text-tx outline-none placeholder:text-[#7d786b]"
            onKeyDown={(event) => {
              if (event.key === 'Enter' && results[0]) {
                const first = results[0];
                void navigate({ to: first.to as never, params: first.params as never });
                onClose();
              }
            }}
          />
          <span className="inline-flex min-h-7 items-center rounded-full bg-s3 px-2.5 text-[11px] font-semibold">Esc</span>
        </div>
        <div className="flex flex-col gap-0.5">
          {results.length === 0 ? (
            <p className="p-3.5 text-mu">Nothing matches “{query}”.</p>
          ) : (
            results.map((row) => {
              const RowIcon = SEARCH_ICONS[row.icon];
              return (
                <button
                  key={`${row.to}-${row.label}`}
                  type="button"
                  className="flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-[14px] border-0 bg-transparent px-3 text-left transition-colors hover:bg-s3"
                  onClick={() => {
                    void navigate({ to: row.to as never, params: row.params as never });
                    onClose();
                  }}
                >
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-s3 text-tx">
                    <RowIcon className="size-[17px]" strokeWidth={1.8} />
                  </span>
                  <span className="flex flex-1 flex-col text-left">
                    <b className="font-semibold">{row.label}</b>
                    <span className="text-[13px] text-mu">{row.sub}</span>
                  </span>
                  <ArrowRight className="size-4 text-mu" strokeWidth={1.8} />
                </button>
              );
            })
          )}
        </div>
      </div>
    </>
  );
}

/** The top-of-page utility row used by Today and Settings. */
export function UtilityBar({ tone = 'desktop' }: { tone?: 'desktop' | 'plain' }) {
  const { openAdd } = useOverlay();
  const data = useDwellData();
  const [notifOpen, setNotifOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const navigate = useNavigate();
  const today = data?.today ?? todayLocal();

  return (
    <header
      className="relative z-[12] flex flex-wrap items-center justify-between gap-4"
      data-tone={tone}
    >
      <span className="font-medium text-mu">{todayLabel(today)}</span>
      <div className="flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          className="hidden min-h-11 min-w-[280px] cursor-pointer items-center justify-between gap-2 rounded-full border border-ln bg-transparent px-5 font-medium text-mu transition-colors hover:border-[#4b473d] hover:bg-s2 max-[900px]:hidden min-[901px]:inline-flex"
          onClick={openSearch}
        >
          <span className="flex items-center gap-2.5">
            <Search className="size-[18px]" strokeWidth={1.8} /> Search or jump to
          </span>
          <span className="rounded-lg bg-s3 px-2 py-0.5 text-xs">Ctrl K</span>
        </button>
        <div className="relative">
          <button
            type="button"
            className="relative flex size-11 cursor-pointer items-center justify-center rounded-full border border-ln bg-transparent text-tx transition-colors hover:border-[#4b473d] hover:bg-s2"
            aria-label={`Notifications, ${data?.unread ?? 0} new`}
            onClick={() => {
              setNotifOpen((open) => !open);
              setMenuOpen(false);
            }}
          >
            <Bell className="size-5" strokeWidth={1.8} />
            {(data?.unread ?? 0) > 0 && (
              <span className="absolute top-[9px] right-2.5 size-2.5">
                <span className="absolute inset-0 animate-ping rounded-full bg-gold" />
                <span className="absolute inset-0 rounded-full bg-gold" />
              </span>
            )}
          </button>
          {notifOpen && (
            <>
              <button
                type="button"
                className="fixed inset-0 z-40 cursor-default border-0 bg-[rgba(10,9,7,0.6)] animate-inv-fade"
                aria-label="Close notifications"
                onClick={() => setNotifOpen(false)}
              />
              <div
                className="absolute top-14 right-0 z-50 w-[min(420px,calc(100vw-32px))] animate-inv-pop rounded-[24px] border border-ln bg-s2 p-3 shadow-[0_24px_60px_rgba(0,0,0,0.55)]"
                role="dialog"
                aria-label="Notifications"
              >
                <div className="flex items-center justify-between px-3 pt-2.5 pb-3">
                  <span className="font-display text-[22px] font-bold">Inbox</span>
                  <Link to="/inbox" onClick={() => setNotifOpen(false)} className="text-[13px] font-semibold text-gold">
                    See all
                  </Link>
                </div>
                {(data?.inbox ?? []).slice(0, 4).map((item, index) => (
                  <button
                    key={item.id}
                    type="button"
                    className="flex w-full cursor-pointer items-start gap-2.5 rounded-[14px] border-0 bg-transparent p-3 text-left transition-colors hover:bg-s3"
                    onClick={() => {
                      setNotifOpen(false);
                      void navigate({ to: item.to as never, params: item.params as never });
                    }}
                  >
                    <span
                      className={cn(
                        'mt-[7px] size-2.5 shrink-0 rounded-full',
                        index > 1 ? 'bg-s3' : 'bg-gold',
                      )}
                    />
                    <span className="flex flex-col">
                      <span className="font-semibold">{item.title}</span>
                      <span className="text-[13px] text-mu">{item.body}</span>
                    </span>
                  </button>
                ))}
                {(data?.inbox.length ?? 0) === 0 && <p className="p-3 text-mu">Nothing needs you right now.</p>}
              </div>
            </>
          )}
        </div>
        <div className="relative">
          <Button
            variant="gold"
            onClick={() => {
              setMenuOpen((open) => !open);
              setNotifOpen(false);
            }}
          >
            <Plus className="size-[18px]" strokeWidth={2.4} /> New
          </Button>
          {menuOpen && (
            <>
              <button
                type="button"
                className="fixed inset-0 z-40 cursor-default border-0 bg-[rgba(10,9,7,0.6)] animate-inv-fade"
                aria-label="Close menu"
                onClick={() => setMenuOpen(false)}
              />
              <div
                className="absolute top-14 right-0 z-50 w-[280px] animate-inv-pop rounded-[24px] border border-ln bg-s2 p-2.5 shadow-[0_24px_60px_rgba(0,0,0,0.55)]"
                role="menu"
                aria-label="Create"
              >
                {[
                  { label: 'Log a payment', icon: CreditCard, kind: 'payment' as const },
                  { label: 'Add a tenant', icon: UserPlus, kind: 'tenant' as const },
                  { label: 'Add a room', icon: DoorOpen, kind: 'room' as const },
                  { label: 'Add a site', icon: Building2, kind: 'site' as const },
                  { label: 'Add an expense', icon: FileText, kind: 'expense' as const },
                ].map((item) => {
                  const MenuIcon = item.icon;
                  return (
                    <button
                      key={item.kind}
                      type="button"
                      className="flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-[14px] border-0 bg-transparent px-3 text-left transition-colors hover:bg-s3"
                      role="menuitem"
                      onClick={() => {
                        setMenuOpen(false);
                        openAdd(item.kind);
                      }}
                    >
                      <MenuIcon className="size-5" strokeWidth={1.8} /> {item.label}
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </div>
      </div>
    </header>
  );
}

/** Mobile page header: date + greeting + avatar, like the prototype. */
export function MobileGreeting({ name }: { name: string }) {
  return (
    <header className="mb-1 flex items-center justify-between gap-3">
      <div className="flex flex-col">
        <span className="text-mu">{todayLabel(todayLocal())}</span>
        <span className="font-display text-2xl font-bold">Good day, {name}</span>
      </div>
      <Link
        to="/settings"
        className="flex size-12 items-center justify-center rounded-full border border-gold bg-gold font-extrabold text-ink"
        aria-label="Your profile"
      >
        <span className="font-display text-xl">{initials(name).slice(0, 1)}</span>
      </Link>
    </header>
  );
}

/** A small money line, shared by cards. */
export function MoneyLine({ amount, palette = 'auto' }: { amount: number; palette?: 'auto' | 'ink' }) {
  const tone = palette === 'ink' ? undefined : amount >= 0 ? 'var(--mint)' : 'var(--coral)';
  return <span className="tabular-nums" style={{ color: tone }}>{cedi(amount)}</span>;
}

export function useMobileGreetingName(): string {
  const session = useSession();
  return (session?.user.name ?? 'partner').split(' ')[0]!.toLowerCase();
}
