import { addDays, addMonths, allocateByWeight, parseDate, summarizeDashboard, summarizeUnit, todayLocal } from '@subrent/shared';
import { cedi, dueIn, monthly, plural } from './format';
import {
  useDocuments,
  useExpenses,
  useItems,
  useLandlords,
  useLeases,
  usePayments,
  useRepairs,
  useScheduleEntries,
  useSites,
  useTenancies,
  useTenants,
  useUnits,
} from './hooks';
import type {
  Document,
  Expense,
  Item,
  Landlord,
  Lease,
  Payment,
  Repair,
  ScheduleEntry,
  Site,
  Tenancy,
  Tenant,
  Unit,
} from './types';

export interface RoomInfo {
  unit: Unit;
  lease: Lease;
  site: Site;
  state: ReturnType<typeof summarizeUnit>['state'];
  current: Tenancy | null;
  upcoming: Tenancy | null;
  tenant: Tenant | null;
  tenantName: string;
  monthlyCost: number;
  monthlyRent: number;
  net: number;
  daysLeft: number | null;
  endDate: string | null;
  vacantDays: number;
}

export interface SiteInfo {
  site: Site;
  /** Primary lease (first live lease, or latest if none are live). */
  lease: Lease | null;
  leases: Lease[];
  /** All leases active today. Empty when the site only has historical/upcoming leases. */
  activeLeases: Lease[];
  rooms: RoomInfo[];
  occupied: number;
  vacant: number;
  offMarket: number;
  total: number;
  monthlyCost: number;
  monthlyRent: number;
  net: number;
  rate: number | null;
}

export type Tone = 'gold' | 'mint' | 'coral' | 'sky' | 'ink' | 'mu';

export interface DiaryEvent {
  id: string;
  date: string;
  title: string;
  subtitle: string;
  tone: Tone;
  to?: string;
  params?: Record<string, string>;
}

export interface InboxItem {
  id: string;
  title: string;
  body: string;
  days?: number;
  tone: 'gold' | 'coral' | 'mint' | 'sky';
  to: string;
  params?: Record<string, string>;
  read?: boolean;
}

export interface DwellData {
  today: string;
  sites: Site[];
  landlords: Landlord[];
  leases: Lease[];
  units: Unit[];
  tenants: Tenant[];
  tenancies: Tenancy[];
  entries: ScheduleEntry[];
  payments: Payment[];
  expenses: Expense[];
  items: Item[];
  repairs: Repair[];
  documents: Document[];
  rooms: RoomInfo[];
  siteInfos: SiteInfo[];
  summary: ReturnType<typeof summarizeDashboard>;
  primarySite: SiteInfo | null;
  primaryRoom: RoomInfo | null;
  primaryTenant: Tenant | null;
  netMonthly: number;
  rentMonthly: number;
  costMonthly: number;
  events: DiaryEvent[];
  inbox: InboxItem[];
  unread: number;
  rentOutstanding: number;
  paidThisMonth: number;
  spentThisMonth: number;
}

const hrefRoom = (unitId: string) => ({ to: '/units/$unitId' as const, params: { unitId } });
const hrefTenant = (tenantId: string) => ({ to: '/tenants/$tenantId' as const, params: { tenantId } });
const hrefSite = (siteId: string) => ({ to: '/sites/$siteId' as const, params: { siteId } });
const hrefLease = (leaseId: string) => ({ to: '/leases/$leaseId' as const, params: { leaseId } });

function daysBetweenInclusive(a: string, b: string): number {
  const first = Date.parse(`${a}T12:00:00Z`);
  const second = Date.parse(`${b}T12:00:00Z`);
  return Math.round((second - first) / 86_400_000);
}

function monthStart(iso: string, offset = 0): string {
  const { y, m } = parseDate(iso);
  const date = new Date(Date.UTC(y, m - 1 + offset, 1, 12));
  return date.toISOString().slice(0, 10);
}

function monthEnd(iso: string): string {
  const { y, m } = parseDate(iso);
  const date = new Date(Date.UTC(y, m, 0, 12));
  return date.toISOString().slice(0, 10);
}

function inMonth(date: string, start: string): boolean {
  return date >= start && date <= monthEnd(start);
}

export function buildDwellData(args: {
  sites: Site[];
  landlords: Landlord[];
  leases: Lease[];
  units: Unit[];
  tenants: Tenant[];
  tenancies: Tenancy[];
  entries: ScheduleEntry[];
  payments: Payment[];
  expenses: Expense[];
  items: Item[];
  repairs: Repair[];
  documents: Document[];
  asOf?: string;
}): DwellData {
  const today = args.asOf ?? todayLocal();
  const siteById = new Map(args.sites.map((s) => [s.id, s]));
  const leaseById = new Map(args.leases.map((l) => [l.id, l]));
  const unitById = new Map(args.units.map((u) => [u.id, u]));
  const tenantById = new Map(args.tenants.map((t) => [t.id, t]));
  const tenancyById = new Map(args.tenancies.map((t) => [t.id, t]));

  const liveLease = (lease: Lease) => lease.startDate <= today && lease.endDate >= today;
  const siteLeases = (siteId: string) =>
    args.leases
      .filter((l) => l.siteId === siteId)
      .sort((a, b) => Number(liveLease(b)) - Number(liveLease(a)) || b.startDate.localeCompare(a.startDate));

  const rooms: RoomInfo[] = [];
  for (const unit of args.units) {
    const lease = leaseById.get(unit.leaseId);
    if (!lease) continue;
    const site = siteById.get(lease.siteId);
    if (!site) continue;
    const summary = summarizeUnit(unit, lease, args.tenancies, today);
    const current = summary.currentTenancyId ? (tenancyById.get(summary.currentTenancyId) ?? null) : null;
    const upcoming = summary.upcomingTenancyId ? (tenancyById.get(summary.upcomingTenancyId) ?? null) : null;
    const tenant = current ? (tenantById.get(current.tenantId) ?? null) : null;
    const siblings = args.units.filter((u) => u.leaseId === lease.id);
    const share = allocateByWeight(
      lease.rentAmount,
      siblings.map((s) => s.allocationWeight),
    )[siblings.findIndex((s) => s.id === unit.id)];
    const monthlyCost = monthly(share ?? 0, lease.periodMonths);
    const monthlyRent = current ? monthly(current.rentAmount, current.periodMonths) : 0;
    rooms.push({
      unit,
      lease,
      site,
      state: summary.state,
      current,
      upcoming,
      tenant,
      tenantName: tenant?.name ?? 'Empty room',
      monthlyCost,
      monthlyRent,
      net: monthlyRent - monthlyCost,
      daysLeft: current?.endDate ? daysBetweenInclusive(today, current.endDate) : null,
      endDate: current?.endDate ?? null,
      vacantDays: summary.vacantDays,
    });
  }

  const siteInfos: SiteInfo[] = args.sites
    .map((site) => {
      const leases = siteLeases(site.id);
      const activeLeases = leases.filter(liveLease);
      const metricLeases = activeLeases.length > 0 ? activeLeases : leases[0] ? [leases[0]] : [];
      const lease = metricLeases[0] ?? null;
      const leaseIds = new Set(metricLeases.map((l) => l.id));
      const siteRooms = rooms.filter((r) => leaseIds.has(r.lease.id));
      const occupied = siteRooms.filter((r) => r.state === 'occupied').length;
      const vacant = siteRooms.filter((r) => r.state === 'vacant').length;
      const offMarket = siteRooms.filter((r) => r.state === 'off_market').length;
      const cost = metricLeases.reduce((sum, l) => sum + monthly(l.rentAmount, l.periodMonths), 0);
      const rent = siteRooms.reduce((sum, r) => sum + r.monthlyRent, 0);
      const rated = occupied + vacant;
      return {
        site,
        lease,
        leases,
        activeLeases,
        rooms: siteRooms,
        occupied,
        vacant,
        offMarket,
        total: siteRooms.length,
        monthlyCost: cost,
        monthlyRent: rent,
        net: rent - cost,
        rate: rated === 0 ? null : occupied / rated,
      } satisfies SiteInfo;
    })
    .sort((a, b) => b.occupied - a.occupied || a.site.name.localeCompare(b.site.name));

  const summary = summarizeDashboard(
    { leases: args.leases, units: args.units, tenancies: args.tenancies },
    today,
  );

  const primarySite =
    siteInfos.find((s) => s.rooms.length > 0 && s.lease && liveLease(s.lease)) ?? siteInfos[0] ?? null;
  const primaryRoom =
    primarySite?.rooms.find((r) => r.state === 'occupied') ??
    primarySite?.rooms.find((r) => r.state === 'vacant') ??
    primarySite?.rooms[0] ??
    null;

  const rentMonthly = siteInfos.reduce((sum, s) => sum + s.monthlyRent, 0);
  const costMonthly = siteInfos.reduce((sum, s) => sum + s.monthlyCost, 0);

  // ---- diary --------------------------------------------------------------
  const events: DiaryEvent[] = [];
  for (const room of rooms) {
    if (room.current?.endDate) {
      events.push({
        id: `tenancy-end-${room.current.id}`,
        date: room.current.endDate,
        title: `${room.tenantName}'s tenancy ends`,
        subtitle: `${room.unit.name} · ${room.site.name}`,
        tone: 'coral',
        ...hrefRoom(room.unit.id),
      });
      events.push({
        id: `tenancy-ask-${room.current.id}`,
        date: addDays(room.current.endDate, -14),
        title: `Ask ${room.tenantName} if they are staying`,
        subtitle: `Reminder before ${room.unit.name} comes free`,
        tone: 'gold',
        to: '/reminders',
      });
    }
    if (room.upcoming) {
      events.push({
        id: `tenancy-start-${room.upcoming.id}`,
        date: room.upcoming.startDate,
        title: `${tenantById.get(room.upcoming.tenantId)?.name ?? 'New tenant'} moves in`,
        subtitle: `${room.unit.name} · ${room.site.name}`,
        tone: 'mint',
        ...hrefRoom(room.unit.id),
      });
    }
  }
  for (const lease of args.leases) {
    const site = siteById.get(lease.siteId);
    const namedLease = lease.name ? ` · ${lease.name}` : '';
    events.push({
      id: `lease-end-${lease.id}`,
      date: lease.endDate,
      title: `${site?.name ?? 'Site'}${namedLease} lease ends`,
      subtitle: `${landlordName(args.landlords, lease.landlordId)} · renew or renegotiate`,
      tone: 'ink',
      ...hrefLease(lease.id),
    });
    events.push({
      id: `lease-decide-${lease.id}`,
      date: addDays(lease.endDate, -90),
      title: `Decide on ${site?.name ?? 'the'}${namedLease} lease`,
      subtitle: '90 days before it ends',
      tone: 'gold',
      ...hrefLease(lease.id),
    });
  }
  for (const entry of args.entries) {
    if (entry.dueDate < today) continue;
    const tenancy = entry.tenancyId ? tenancyById.get(entry.tenancyId) : undefined;
    const lease = entry.leaseId ? leaseById.get(entry.leaseId) : undefined;
    if (tenancy) {
      const room = rooms.find((r) => r.current?.id === tenancy.id) ?? rooms.find((r) => r.unit.id === tenancy.unitId);
      events.push({
        id: `rent-in-${entry.id}`,
        date: entry.dueDate,
        title: `${room?.tenantName ?? 'Tenant'}'s rent due`,
        subtitle: `${cedi(entry.amountDue)} · ${room?.unit.name ?? 'Room'}`,
        tone: 'mint',
        ...(room ? hrefRoom(room.unit.id) : { to: '/money' }),
      });
    } else if (lease) {
      const site = siteById.get(lease.siteId);
      events.push({
        id: `rent-out-${entry.id}`,
        date: entry.dueDate,
        title: `Pay ${site?.name ?? 'landlord'} rent`,
        subtitle: `${cedi(entry.amountDue)} to ${landlordName(args.landlords, lease.landlordId)}${lease.name ? ` · ${lease.name}` : ''}`,
        tone: 'coral',
        ...hrefLease(lease.id),
      });
    }
  }
  const uniqueEvents = [...new Map(events.map((event) => [event.id, event])).values()]
    .filter((event) => event.date >= today)
    .sort((a, b) => a.date.localeCompare(b.date));
  const upcoming = uniqueEvents.slice(0, 24);

  // ---- money --------------------------------------------------------------
  const thisMonth = monthStart(today);
  const paidThisMonth = args.payments
    .filter((p) => p.direction === 'in' && p.paidOn >= thisMonth && p.paidOn <= monthEnd(thisMonth))
    .reduce((sum, p) => sum + p.amount, 0);
  const spentThisMonth = args.expenses
    .filter((e) => e.spentOn >= thisMonth && e.spentOn <= monthEnd(thisMonth))
    .reduce((sum, e) => sum + e.amount, 0);
  const paidByEntry = new Set(args.payments.map((p) => p.scheduleEntryId).filter(Boolean));
  const rentOutstanding = args.entries
    .filter((e) => e.kind === 'tenant_rent' && e.dueDate <= today && !paidByEntry.has(e.id))
    .reduce((sum, e) => sum + e.amountDue, 0);

  // ---- inbox and reminders ------------------------------------------------
  const inbox: InboxItem[] = [];
  for (const site of siteInfos) {
    if (site.vacant > 0) {
      inbox.push({
        id: `vacant-${site.site.id}`,
        title: `${plural(site.vacant, 'room')} empty at ${site.site.name}`,
        body: "Book the next tenant early so the room doesn't sit dark.",
        tone: 'gold',
        to: '/sites/$siteId',
        params: { siteId: site.site.id },
      });
    }
    if (site.net < 0) {
      inbox.push({
        id: `gap-${site.site.id}`,
        title: `${site.site.name} is losing ${cedi(-site.net)} a month`,
        body: site.monthlyCost > 0
          ? `Rent covers ${Math.round((site.monthlyRent / site.monthlyCost) * 100)}% of the lease.`
          : 'Rent does not cover the lease yet.',
        tone: 'coral',
        to: '/sites/$siteId',
        params: { siteId: site.site.id },
      });
    }
  }
  for (const flag of summary.flags) {
    const room = rooms.find((r) => r.unit.id === flag.unitId);
    if (flag.kind === 'tenancy_outlasts_lease' && room) {
      inbox.push({
        id: `outlast-${flag.unitId}`,
        title: `${room.tenantName} stays past your lease`,
        body: `${room.unit.name} · renew with the landlord before it bites.`,
        tone: 'coral',
        ...hrefRoom(room.unit.id),
      });
    }
  }
  const nextTenancyEnd = rooms
    .filter((r) => r.daysLeft !== null && r.daysLeft >= 0)
    .sort((a, b) => (a.daysLeft ?? 0) - (b.daysLeft ?? 0))[0];
  if (nextTenancyEnd && nextTenancyEnd.daysLeft !== null) {
    inbox.push({
      id: `leaving-${nextTenancyEnd.unit.id}`,
      title: `${nextTenancyEnd.tenantName} leaves in ${dueIn(nextTenancyEnd.endDate!, today)}`,
      body: `${nextTenancyEnd.unit.name} · book the next tenant early.`,
      tone: 'gold',
      ...hrefRoom(nextTenancyEnd.unit.id),
    });
  }
  for (const entry of args.entries) {
    if (entry.kind !== 'tenant_rent' || entry.dueDate > today) continue;
    if (paidByEntry.has(entry.id)) continue;
    const tenancy = entry.tenancyId ? tenancyById.get(entry.tenancyId) : undefined;
    const room = tenancy ? rooms.find((r) => r.unit.id === tenancy.unitId) : undefined;
    if (!tenancy) continue;
    inbox.push({
      id: `due-${entry.id}`,
      title: `${room?.tenantName ?? 'Tenant'} owes ${cedi(entry.amountDue)}`,
      body: `${room?.unit.name ?? 'Room'} · due ${dueIn(entry.dueDate, today)}`,
      tone: 'gold',
      ...(room ? hrefRoom(room.unit.id) : { to: '/money' }),
    });
  }
  // Keep one alert per theme, newest first.
  const inboxUnique = [...new Map(inbox.map((item) => [item.id, item])).values()].slice(0, 12);
  const unreadCount = inboxUnique.length;

  return {
    today,
    sites: args.sites,
    landlords: args.landlords,
    leases: args.leases,
    units: args.units,
    tenants: args.tenants,
    tenancies: args.tenancies,
    entries: args.entries,
    payments: args.payments,
    expenses: args.expenses,
    items: args.items,
    repairs: args.repairs,
    documents: args.documents,
    rooms,
    siteInfos,
    summary,
    primarySite,
    primaryRoom,
    primaryTenant: primaryRoom?.tenant ?? null,
    netMonthly: rentMonthly - costMonthly,
    rentMonthly,
    costMonthly,
    events: upcoming,
    inbox: inboxUnique,
    unread: unreadCount,
    rentOutstanding,
    paidThisMonth,
    spentThisMonth,
  };
}

function landlordName(landlords: Landlord[], id: string): string {
  return landlords.find((l) => l.id === id)?.name ?? 'Landlord';
}

/** Everything the Dwell screens need, from the live on-device database. */
export function useDwellData(): DwellData | undefined {
  const sites = useSites();
  const landlords = useLandlords();
  const leases = useLeases();
  const units = useUnits();
  const tenants = useTenants();
  const tenancies = useTenancies();
  const entries = useScheduleEntries();
  const payments = usePayments();
  const expenses = useExpenses();
  const items = useItems();
  const repairs = useRepairs();
  const documents = useDocuments();

  if (
    !sites ||
    !landlords ||
    !leases ||
    !units ||
    !tenants ||
    !tenancies ||
    !entries ||
    !payments ||
    !expenses ||
    !items ||
    !repairs ||
    !documents
  ) {
    return undefined;
  }

  return buildDwellData({
    sites,
    landlords,
    leases,
    units,
    tenants,
    tenancies,
    entries,
    payments,
    expenses,
    items,
    repairs,
    documents,
  });
}

/** Five monthly rows used by the rent-against-cost charts. */
export function rentSeries(data: DwellData): { label: string; start: string; rent: number; cost: number; net: number }[] {
  const out = [];
  for (let i = 0; i < 5; i += 1) {
    const start = monthStart(data.today, i);
    const month = parseDate(start).m;
    const label = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][month - 1]!;
    const rentEntries = data.entries
      .filter((e) => e.kind === 'tenant_rent' && inMonth(e.dueDate, start))
      .reduce((sum, e) => sum + e.amountDue, 0);
    const costEntries = data.entries
      .filter((e) => e.kind === 'landlord_rent' && inMonth(e.dueDate, start))
      .reduce((sum, e) => sum + e.amountDue, 0);
    out.push({
      label,
      start,
      rent: rentEntries,
      cost: costEntries,
      net: rentEntries - costEntries,
    });
  }
  return out;
}

export function monthMatrix(iso: string): { date: string; inMonth: boolean; isToday: boolean }[] {
  const { y, m } = parseDate(iso);
  const first = new Date(Date.UTC(y, m - 1, 1, 12));
  const startOffset = first.getUTCDay();
  const days = new Date(Date.UTC(y, m, 0, 12)).getUTCDate();
  const cells: { date: string; inMonth: boolean; isToday: boolean }[] = [];
  for (let i = 0; i < 42; i += 1) {
    const day = new Date(Date.UTC(y, m - 1, 1 - startOffset + i, 12));
    const date = day.toISOString().slice(0, 10);
    cells.push({ date, inMonth: date.slice(0, 7) === iso.slice(0, 7), isToday: date === todayLocal() });
  }
  return cells;
}

export { addMonths, monthStart, monthEnd, daysBetweenInclusive };
