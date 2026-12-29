import { Link } from '@tanstack/react-router';
import { parseDate } from '@subrent/shared';
import { useState } from 'react';
import {
  Bell,
  Building2,
  CalendarPlus,
  Check,
  CreditCard,
  DoorOpen,
  FileText,
  UserPlus,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { cedi, dueIn, fmtDate, fmtDayMonth, initials, leaseLabel, num, plural } from '../data/format';
import { rentSeries, useDwellData, type DiaryEvent } from '../data/derive';
import { useOverlay } from '../components/overlays';
import { Logo, ProgressRing } from '../components/Icon';
import { OsmMap } from '../components/MapArt';
import { MobileGreeting, UtilityBar, useMobileGreetingName } from '../components/Shell';

const PAGE_GAP = 'flex flex-col gap-11 max-[900px]:gap-[26px]';
const SECTION_HEAD = 'mb-4 flex items-baseline justify-between gap-3';
const SECTION_TITLE = 'font-display text-[30px] font-bold tracking-[-0.025em] max-[900px]:text-[25px]';
const DASH_SPLIT = 'grid items-stretch gap-6 max-[900px]:grid-cols-1';
const IC_BASE =
  'inline-flex items-center gap-2.5 rounded-full px-[18px] py-0.5 pl-2 leading-[1.12] align-baseline transition-[transform,background-color] hover:-translate-y-0.5';

function icTone(tone?: 'ok' | 'bad' | 'warn'): string {
  if (tone === 'ok') return 'bg-[#12372a] text-mint';
  if (tone === 'bad') return 'bg-[#3f1b16] text-[#ff9c8c]';
  if (tone === 'warn') return 'bg-[#3b2b07] text-[#ffcb5c]';
  return 'bg-s3 text-tx hover:bg-[#35332b]';
}

export function Dashboard() {
  const data = useDwellData();
  const name = useMobileGreetingName();
  const { openAdd } = useOverlay();
  const [selectedSite, setSelectedSite] = useState<string | null>(null);

  if (!data) return <p className="p-4 text-sm text-mu">Loading…</p>;
  if (data.sites.length === 0) return <FirstDay name={name} />;

  const site = data.primarySite;
  const room = data.primaryRoom;
  const tenant = data.primaryTenant;
  const net = data.netMonthly;
  const series = rentSeries(data);
  const thisMonth = series[0]!;
  const netNow = thisMonth.rent - thisMonth.cost || net;
  const costNow = thisMonth.cost || data.costMonthly;
  const rentNow = thisMonth.rent || data.rentMonthly;
  const gapNow = Math.max(0, costNow - rentNow);
  const upCount = data.events.length;
  const full = site ? site.vacant === 0 && site.total > 0 : false;
  const located = data.siteInfos.filter((entry) => entry.site.lat != null && entry.site.lng != null).length;

  return (
    <div className={PAGE_GAP}>
      <h1 className="sr-only">Home</h1>
      <div className="max-[900px]:hidden"><UtilityBar /></div>
      <div className="hidden max-[900px]:block"><MobileGreeting name={name} /></div>

      <section className="grid min-h-[330px] grid-cols-[minmax(0,1fr)_minmax(0,670px)] items-center gap-10 max-[900px]:block max-[900px]:min-h-0">
        <div className="flex min-w-0 flex-col gap-8 max-[900px]:gap-6">
          <div className="max-[900px]:hidden">
            <h1 className="m-0 font-display text-[50px] leading-[1.27] font-bold text-[#7a7567] [text-wrap:pretty] max-[1180px]:text-[42px] max-[900px]:text-[38px] max-[640px]:text-[34px]">
              <span className="inline-block animate-inv-rise" style={{ animationDelay: '.05s' }}>
                Hey <span className="text-tx">{name},</span>
              </span>{' '}
              {site && (
                <span className="inline-block animate-inv-rise" style={{ animationDelay: '.14s' }}>
                  <Link to="/sites/$siteId" params={{ siteId: site.site.id }} className={cn(IC_BASE, icTone())}>
                    <Building2 className="size-[30px]" strokeWidth={2} /> {site.site.name}
                  </Link>
                </span>
              )}{' '}
              <span className="inline-block animate-inv-rise" style={{ animationDelay: '.22s' }}>is</span>{' '}
              <span className="inline-block animate-inv-rise" style={{ animationDelay: '.3s' }}>
                <span className={cn(IC_BASE, icTone(full ? 'ok' : 'warn'))}>
                  {full ? <Check className="size-[26px]" strokeWidth={2.6} /> : <DoorOpen className="size-[26px]" strokeWidth={2.6} />}
                  {full ? 'full' : `${plural(site?.vacant ?? 0, 'room')} empty`}
                </span>
              </span>{' '}
              <span className="inline-block animate-inv-rise" style={{ animationDelay: '.38s' }}>
                {net >= 0 ? 'and making' : 'and losing'}
              </span>{' '}
              <span className="inline-block animate-inv-rise tabular-nums" style={{ animationDelay: '.46s' }}>
                <Link to="/money" className={cn(IC_BASE, icTone(net >= 0 ? 'ok' : 'bad'))}>
                  {net >= 0 ? '+' : '−'}{cedi(Math.abs(net)).replace(/^GHS /, 'GHS ')}
                </Link>
              </span>{' '}
              <span className="inline-block animate-inv-rise" style={{ animationDelay: '.54s' }}>a month.</span>
              {tenant && (
                <>
                  {' '}
                  <span className="inline-block animate-inv-rise" style={{ animationDelay: '.64s' }}>
                    <Link
                      to="/tenants/$tenantId"
                      params={{ tenantId: tenant.id }}
                      className={cn(IC_BASE, icTone())}
                    >
                      <span className="inline-flex size-10 items-center justify-center rounded-full bg-gold text-[20px] font-extrabold text-ink">
                        {initials(tenant.name).slice(0, 1)}
                      </span>
                      {tenant.name.split(' ')[0]!.toLowerCase()}
                    </Link>
                  </span>{' '}
                  <span className="inline-block animate-inv-rise" style={{ animationDelay: '.72s' }}>leaves in</span>{' '}
                  <span className="inline-block animate-inv-rise tabular-nums" style={{ animationDelay: '.8s' }}>
                    <span className={cn(IC_BASE, icTone('warn'))}>{room?.daysLeft ?? 0} days</span>
                  </span>
                  <span className="inline-block animate-inv-rise" style={{ animationDelay: '.86s' }}>, and</span>
                </>
              )}{' '}
              <span className="inline-block animate-inv-rise" style={{ animationDelay: '.94s' }}>
                <Link to="/reminders" className={cn(IC_BASE, icTone())}>
                  <Bell className="size-[26px]" strokeWidth={2} /> {plural(upCount, 'reminder')}
                </Link>
              </span>{' '}
              <span className="inline-block animate-inv-rise" style={{ animationDelay: '1s' }}>is queued.</span>
            </h1>
          </div>

          <div className="hidden max-[900px]:block">
            <h1 className="mb-2.5 font-display text-[clamp(34px,9vw,42px)] leading-[1.15] font-extrabold tracking-[-0.04em]">
              You are{' '}
              <span style={{ color: net >= 0 ? 'var(--mint)' : 'var(--coral)' }}>
                {net >= 0 ? '+' : '−'}{cedi(Math.abs(net))}
              </span>{' '}
              {net >= 0 ? 'up' : 'down'} each month.
            </h1>
            <p className="text-mu">
              {room ? `${room.unit.name} earns ${cedi(room.monthlyRent)} and costs ${cedi(room.monthlyCost)}.` : 'Add your rooms to see how they perform.'}
            </p>
          </div>

          <div className="flex flex-wrap items-start gap-7 max-[900px]:justify-between max-[900px]:gap-2.5" aria-label="Quick actions">
            <QuickAction label="Log payment" icon={CreditCard} onClick={() => openAdd('payment')} />
            <QuickAction label="Add tenant" icon={UserPlus} onClick={() => openAdd('tenant')} />
            <QuickAction label="Book next" icon={CalendarPlus} to="/calendar" />
            <QuickAction label="Add expense" icon={FileText} onClick={() => openAdd('expense')} />
          </div>
        </div>

        {site && room && tenant && (
          <div className="flex min-h-[360px] items-start justify-end pr-2.5 [perspective:1000px] max-[900px]:hidden" aria-label="Your place right now">
            <Link
              to="/sites/$siteId"
              params={{ siteId: site.site.id }}
              className="relative z-[1] flex h-[282px] w-[210px] shrink-0 -rotate-2 flex-col items-center justify-between overflow-hidden rounded-[26px] border border-[#3d3a31] bg-s2 p-5 text-tx shadow-[0_20px_40px_rgba(0,0,0,0.45)] transition-transform duration-400 ease-[var(--ease)] hover:z-[5] hover:-translate-y-2.5 hover:rotate-0 hover:scale-[1.03]"
              aria-label={`${site.site.name}, ${full ? 'full house' : `${site.vacant} empty`}`}
            >
              <span className="flex w-full flex-col gap-[3px]">
                <span className="font-display text-2xl leading-none font-extrabold">{site.site.name}</span>
                <span className="text-xs font-bold text-gold">{full ? 'Full house' : `${plural(site.vacant, 'room')} empty`}</span>
              </span>
              <HeroBuilding />
            </Link>
            <Link
              to="/units/$unitId"
              params={{ unitId: room.unit.id }}
              className="relative z-[2] -mt-[30px] -ml-[34px] flex h-[262px] w-[194px] shrink-0 rotate-2 flex-col justify-between overflow-hidden rounded-[26px] border border-transparent bg-gold p-5 text-ink shadow-[0_20px_40px_rgba(0,0,0,0.45)] transition-transform duration-400 ease-[var(--ease)] hover:z-[5] hover:-translate-y-2.5 hover:rotate-0 hover:scale-[1.03]"
              aria-label={`${room.unit.name}, let to ${tenant.name}`}
            >
              <span className="text-xs font-bold opacity-75">Room</span>
              <span className="-ml-[3px] font-display text-[106px] leading-[0.82] font-extrabold tracking-[-0.07em] tabular-nums">
                {room.unit.name.replace(/^\D+/g, '') || room.unit.name.slice(0, 2)}
              </span>
              <span className="flex flex-col gap-[3px]">
                <b className="font-bold lowercase">Let to {tenant.name.split(' ')[0]!.toLowerCase()}</b>
                <span className="text-xs font-semibold opacity-75">
                  {cedi(room.current?.rentAmount ?? 0)} every {room.current?.periodMonths ?? 1} months
                </span>
              </span>
            </Link>
            <Link
              to="/tenants/$tenantId"
              params={{ tenantId: tenant.id }}
              className="relative z-[3] mt-[22px] -ml-[34px] flex h-[262px] w-[194px] shrink-0 -rotate-3 flex-col items-center justify-between overflow-hidden rounded-[26px] border border-[#3d3a31] bg-s3 p-5 text-tx shadow-[0_20px_40px_rgba(0,0,0,0.45)] transition-transform duration-400 ease-[var(--ease)] hover:z-[5] hover:-translate-y-2.5 hover:rotate-0 hover:scale-[1.03]"
              aria-label={`${tenant.name}, ${room.daysLeft ?? 0} days left`}
            >
              <span className="self-start font-display text-[31px] leading-none font-extrabold">
                {tenant.name.split(' ')[0]!.toLowerCase()}
              </span>
              <span className="relative grid size-28 place-items-center">
                <ProgressRing size={112} pct={Math.max(0.02, Math.min(1, ((room.daysLeft ?? 0) / 120)))} />
                <span className="absolute inset-0 flex flex-col items-center justify-center font-display text-[28px] leading-none font-extrabold tracking-[-0.04em] tabular-nums">
                  {room.daysLeft ?? 0}
                  <span className="mt-[3px] text-[9px] font-bold tracking-normal text-mu">days left</span>
                </span>
              </span>
              <span className="text-xs font-semibold text-mu">Until {fmtDate(room.endDate)}</span>
            </Link>
          </div>
        )}
      </section>

      <Card className="grid grid-cols-4 rounded-[28px] border border-ln bg-s1 px-2 py-[22px] max-[900px]:grid-cols-2 max-[900px]:gap-y-[18px] max-[900px]:px-0 max-[900px]:py-[18px]" aria-label="Portfolio pulse">
        <PulseMetric
          value={`${Math.round((data.summary.occupancy.rate ?? 0) * 100)}%`}
          label="of rooms let"
          detail={`${data.summary.occupancy.occupied} of ${data.summary.occupancy.total} rooms let`}
          first
        />
        <PulseMetric
          value={String(data.summary.occupancy.vacant)}
          color={data.summary.occupancy.vacant > 0 ? 'var(--gold)' : 'var(--mint)'}
          label={plural(data.summary.occupancy.vacant, 'vacant room')}
          detail={data.summary.vacantUnits[0] ? `Vacant ${plural(data.summary.vacantUnits[0].vacantDays, 'day')}` : 'Every room has someone in it'}
        />
        <PulseMetric
          value={`${net >= 0 ? '+' : '−'}${cedi(Math.abs(net))}`}
          color={net >= 0 ? 'var(--mint)' : 'var(--coral)'}
          label="net each month"
          detail={`${cedi(data.rentMonthly)} in · ${cedi(data.costMonthly)} out`}
          noLeftOnMobile
        />
        <PulseMetric
          value={String(data.events.length)}
          label={`${plural(data.events.length, 'date')} ahead`}
          detail={data.events[0] ? `Next ${fmtDayMonth(data.events[0].date)}` : 'Nothing queued'}
        />
      </Card>

      <Card className="px-[30px] py-7 max-[900px]:px-[18px] max-[900px]:py-[22px]">
        <div className={SECTION_HEAD}>
          <h2 className={SECTION_TITLE}>Rooms</h2>
          <Link to="/sites" className="inline-flex min-h-7 items-center rounded-full bg-s3 px-3 text-xs font-semibold text-tx">
            See portfolio
          </Link>
        </div>
        {data.rooms.length === 0 ? (
          <p className="text-mu">No rooms yet. Add a site and lease to start.</p>
        ) : (
          <div className="grid grid-cols-[repeat(auto-fill,minmax(250px,1fr))] gap-2.5 max-[900px]:grid-cols-1">
            {data.rooms.map((entry) => {
              const multiLeaseSite =
                (data.siteInfos.find((info) => info.site.id === entry.site.id)?.activeLeases.length ?? 0) > 1;
              return (
                <Link
                  key={entry.unit.id}
                  to="/units/$unitId"
                  params={{ unitId: entry.unit.id }}
                  className="flex flex-col gap-[5px] rounded-[18px] border border-transparent bg-s2 px-[18px] py-4 transition-[border-color,transform] duration-200 ease-[var(--ease)] hover:-translate-y-0.5 hover:border-[#4b473d]"
                >
                  <span className="flex w-full items-center justify-between gap-3.5">
                    <b>{entry.site.name} · {entry.unit.name}</b>
                    <Badge tone={entry.state === 'occupied' ? 'ok' : entry.state === 'vacant' ? 'warn' : 'default'}>
                      {entry.state === 'occupied' ? 'Let' : entry.state === 'vacant' ? 'Empty' : entry.state === 'off_market' ? 'Off' : 'Soon'}
                    </Badge>
                  </span>
                  {multiLeaseSite && (
                    <span className="text-xs text-mu">
                      {leaseLabel(entry.lease, data.landlords.find((l) => l.id === entry.lease.landlordId))}
                    </span>
                  )}
                  <span className="text-[13px] text-mu">
                    {entry.state === 'occupied'
                      ? `${entry.tenantName} · ${cedi(entry.monthlyRent)} a month`
                      : entry.state === 'vacant'
                        ? `${plural(entry.vacantDays, 'day')} empty · ${cedi(entry.monthlyCost)} a month to hold`
                        : 'Not lettable right now'}
                  </span>
                </Link>
              );
            })}
          </div>
        )}
      </Card>

      <section className={cn(DASH_SPLIT, 'grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]')}>
        <Card className="flex flex-col gap-[18px] px-8 py-[30px] max-[900px]:p-[22px]">
          <div className={cn(SECTION_HEAD, 'max-[900px]:flex-col max-[900px]:items-stretch max-[900px]:gap-2.5')}>
            <h2 className={SECTION_TITLE}>Rent against cost</h2>
            <div className="flex items-center gap-2">
              <Button className="min-h-10 rounded-full border-[#4b473d] bg-s3 px-4 text-[13px] font-semibold text-tx">Per month</Button>
              <Link to="/money" className={buttonVariants({ className: 'min-h-10 px-4 text-[13px] font-semibold text-mu hover:text-tx' })}>
                Whole lease
              </Link>
            </div>
          </div>

          <div className="flex flex-col gap-[18px] max-[900px]:hidden">
            <RentBubbles cost={costNow} rent={rentNow} gap={gapNow} />
            <div className="mt-1.5 flex flex-col gap-3.5">
              {series.map((row, index) => {
                const max = Math.max(row.rent, row.cost, 1);
                return (
                  <div className="flex items-center gap-4" key={row.start}>
                    <span className="w-[92px] font-medium text-mu tabular-nums">{row.label}</span>
                    <div className="flex h-6 flex-1 overflow-hidden rounded-full bg-s3">
                      <i
                        className="block h-full origin-left animate-inv-growx"
                        style={{ width: `${Math.max(4, (row.rent / max) * 100)}%`, background: 'var(--mint)', animationDelay: `${index * 0.06}s` }}
                      />
                      <i
                        className="block h-full origin-left animate-inv-growx"
                        style={{ width: `${Math.max(0, ((row.cost - row.rent) / max) * 100)}%`, background: 'var(--coral)', animationDelay: `${index * 0.06 + 0.1}s` }}
                      />
                    </div>
                    <span
                      className="w-[92px] text-right font-semibold tabular-nums"
                      style={{ color: row.net >= 0 ? 'var(--mint)' : 'var(--coral)' }}
                    >
                      {row.net >= 0 ? '+' : '−'}{cedi(Math.abs(row.net)).replace('GHS ', '')}
                    </span>
                  </div>
                );
              })}
            </div>
            <p className="-mt-1.5 max-w-[560px] text-mu">
              {full ? 'Every room is let. ' : `${plural(site?.vacant ?? 0, 'room')} still empty. `}
              Green is rent in; red is what the lease still costs.
            </p>
          </div>

          <div className="hidden max-[900px]:block">
            <div className="flex items-end justify-between gap-2.5">
              {series.map((row) => {
                const pct = row.cost > 0 ? Math.min(100, Math.round((row.rent / row.cost) * 100)) : row.rent > 0 ? 100 : 0;
                return (
                  <div className="flex flex-1 flex-col items-center gap-2" key={row.start}>
                    <div
                      className={cn(
                        'flex h-[140px] w-full max-w-12 flex-col justify-end overflow-hidden rounded-full',
                        row.rent === 0 ? 'bg-s3' : 'bg-[#3f1b16]',
                      )}
                    >
                      {row.rent > 0 && <i className="block rounded-full bg-mint" style={{ height: `${pct}%` }} />}
                    </div>
                    <span className="text-xs text-mu">{row.label}</span>
                  </div>
                );
              })}
            </div>
            <p className="mt-5 text-[13px] text-mu">Green is rent in. Red is what the room still costs. Grey months have no tenant booked yet.</p>
          </div>
        </Card>

        <div className="flex flex-col gap-0.5 rounded-[28px] bg-bone px-[18px] py-6 text-bink">
          <div className="mb-1 flex items-baseline justify-between gap-3 px-2">
            <h2 className={SECTION_TITLE}>Coming up</h2>
            <Link to="/calendar" className="text-[13px] font-semibold text-bmu">Calendar</Link>
          </div>
          {(data.events.length ? data.events.slice(0, 4) : []).map((event) => (
            <EventRow key={event.id} event={event} />
          ))}
          {data.events.length === 0 && (
            <p className="px-2 py-3 text-bmu">Nothing on the horizon yet. Add a tenancy or lease to fill the calendar.</p>
          )}
        </div>
      </section>

      <section
        className="relative h-[420px] w-full overflow-hidden rounded-[28px] border border-ln bg-[#13120f] max-[900px]:h-[320px]"
        aria-label="Your sites on the map"
      >
        <OsmMap
          sites={data.siteInfos}
          selectedId={selectedSite}
          onSelect={setSelectedSite}
        />
        <div className="pointer-events-none absolute bottom-4 left-4 z-10 flex max-w-[calc(100%-32px)] items-center gap-3 rounded-[22px] border border-ln bg-[rgba(14,13,11,0.82)] px-4 py-3 text-tx backdrop-blur-sm max-[900px]:right-2.5 max-[900px]:bottom-2.5 max-[900px]:left-2.5 max-[900px]:max-w-none max-[900px]:justify-between max-[900px]:gap-2 max-[900px]:rounded-full max-[900px]:px-3.5 max-[900px]:py-1.5">
          <div className="flex min-w-0 flex-col gap-0.5">
            <span className="font-display text-xl font-bold max-[900px]:text-[15px]">Where your rooms are</span>
            <span className="truncate text-xs text-mu max-[900px]:hidden">
              {located === 0
                ? 'No pins yet. Add an address and find its pin.'
                : `${plural(data.sites.length, 'site')} across your patch.`}
            </span>
          </div>
          <Link
            to="/map"
            className={buttonVariants({ variant: 'gold', size: 'sm', className: 'pointer-events-auto shrink-0 max-[900px]:min-h-8 max-[900px]:px-3 max-[900px]:text-xs' })}
          >
            Open map
          </Link>
        </div>
      </section>

      {data.summary.flags.length > 0 && (
        <Card className="p-6 max-[640px]:p-5">
          <div className={SECTION_HEAD}>
            <h2 className={SECTION_TITLE}>Needs attention</h2>
            <Link to="/inbox">
              <Badge tone="bad">{plural(data.summary.flags.length, 'alert')}</Badge>
            </Link>
          </div>
          <div className="flex flex-col gap-2.5">
            {data.summary.flags.slice(0, 3).map((flag) => {
              const roomInfo = data.rooms.find((r) => r.unit.id === flag.unitId);
              return (
                <Link
                  key={`${flag.kind}-${flag.unitId}`}
                  to="/units/$unitId"
                  params={{ unitId: flag.unitId }}
                  className="flex items-center justify-between gap-3.5 border-t border-ln py-3"
                >
                  <span className="flex flex-col">
                    <b>
                      {roomInfo
                        ? roomInfo.state === 'vacant'
                          ? `${roomInfo.site.name}: an empty room needs a booking`
                          : `${roomInfo.tenantName} in ${roomInfo.site.name} · ${roomInfo.unit.name}`
                        : 'A room needs a look'}
                    </b>
                    <span className="text-[13px] text-mu">
                      {flag.kind === 'tenancy_outlasts_lease'
                        ? 'This tenancy runs past your lease.'
                        : `${roomInfo?.site.name ?? 'This site'} still has lease left and an empty room.`}
                    </span>
                  </span>
                  <Badge tone={flag.kind === 'tenancy_outlasts_lease' ? 'bad' : 'warn'}>
                    {flag.kind === 'tenancy_outlasts_lease' ? 'Lease gap' : 'Empty'}
                  </Badge>
                </Link>
              );
            })}
          </div>
        </Card>
      )}
    </div>
  );
}

function PulseMetric({
  value,
  label,
  detail,
  color,
  first,
  noLeftOnMobile,
}: {
  value: string;
  label: string;
  detail: string;
  color?: string;
  first?: boolean;
  noLeftOnMobile?: boolean;
}) {
  return (
    <div
      className={cn(
        'flex min-w-0 flex-col gap-px border-l border-ln px-6 max-[900px]:px-[18px]',
        first && 'border-l-0',
        noLeftOnMobile && 'max-[900px]:border-l-0',
      )}
    >
      <span
        className="font-display text-[clamp(30px,3.2vw,44px)] leading-[1.05] font-extrabold tracking-[-0.04em] tabular-nums max-[900px]:text-[30px]"
        style={{ color }}
      >
        {value}
      </span>
      <span className="text-mu">{label}</span>
      <span className="truncate text-xs text-mu">{detail}</span>
    </div>
  );
}

function QuickAction({ label, icon: ActionIcon, to, onClick }: { label: string; icon: LucideIcon; to?: string; onClick?: () => void }) {
  const cls =
    'group flex w-[84px] cursor-pointer flex-col items-center gap-2.5 border-0 bg-transparent p-0 text-[13px] font-semibold text-mu transition-colors hover:text-tx max-[900px]:w-[74px] max-[900px]:text-xs';
  const body = (
    <>
      <span className="flex size-[60px] items-center justify-center rounded-full border border-ln bg-s2 text-tx transition-[transform,background-color,color,border-color] duration-[250ms] group-hover:-translate-y-1 group-hover:-rotate-6 group-hover:border-gold group-hover:bg-gold group-hover:text-ink group-active:scale-[0.92] max-[900px]:size-14">
        <ActionIcon className="size-6" strokeWidth={1.8} />
      </span>
      {label}
    </>
  );
  return to ? <Link to={to as never} className={cls}>{body}</Link> : <button type="button" className={cls} onClick={onClick}>{body}</button>;
}

function FirstDay({ name }: { name: string }) {
  const { openAdd } = useOverlay();
  return (
    <div className={PAGE_GAP}>
      <h1 className="sr-only">Home</h1>
      <div className="max-[900px]:hidden"><UtilityBar /></div>
      <div className="hidden max-[900px]:block"><MobileGreeting name={name} /></div>
      <section className="grid min-h-[330px] grid-cols-[minmax(0,1fr)_minmax(0,670px)] items-center gap-10 max-[900px]:block max-[900px]:min-h-0">
        <div className="flex min-w-0 flex-col gap-8 max-[900px]:gap-6">
          <h1 className="m-0 font-display text-[50px] leading-[1.27] font-bold text-[#7a7567] [text-wrap:pretty] max-[1180px]:text-[42px] max-[900px]:text-[38px] max-[640px]:text-[34px]">
            <span className="inline-block animate-inv-rise">Hey <span className="text-tx">{name},</span></span>{' '}
            <span className="inline-block animate-inv-rise" style={{ animationDelay: '.12s' }}>your first house is</span>{' '}
            <span className="inline-block animate-inv-rise" style={{ animationDelay: '.24s' }}>
              <span className={cn(IC_BASE, 'bg-gold text-ink')}>
                <Logo width={26} height={28} tone="ink" /> a blank page.
              </span>
            </span>
          </h1>
          <p className="max-w-[520px] text-mu">
            A site is a house, hostel, or block. Add the lease you hold, the rooms you sublet, and the people in them.
          </p>
          <div className="flex flex-wrap items-start gap-7 max-[900px]:justify-between max-[900px]:gap-2.5">
            <QuickAction label="Add a site" icon={Building2} onClick={() => openAdd('site')} />
            <QuickAction label="Add tenant" icon={UserPlus} onClick={() => openAdd('tenant')} />
            <QuickAction label="Book next" icon={CalendarPlus} to="/calendar" />
          </div>
        </div>
      </section>

      <section className={cn(DASH_SPLIT, 'grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]')}>
        <div className="flex flex-col gap-4 rounded-[28px] bg-bone p-8 text-bink">
          <span className="flex size-[52px] items-center justify-center rounded-[18px] bg-gold text-ink">
            <Building2 className="size-7" strokeWidth={1.8} />
          </span>
          <h2 className="font-display text-[32px] leading-[1.05] font-extrabold">Start with your first site</h2>
          <p className="text-bmu">
            Then add the lease you hold on it, the rooms you sublet, and your tenants. Dwell will do the rent maths for you.
          </p>
          <div className="flex flex-wrap gap-3.5">
            <Link to="/sites" className={buttonVariants({ variant: 'dark' })}>Add a site</Link>
            <Link to="/sites" className={buttonVariants({ variant: 'bone' })}>See how it works</Link>
          </div>
        </div>
        <Card className="flex flex-col gap-[18px] p-8">
          <h2 className="font-display text-[28px] font-bold">What Dwell tracks</h2>
          {([
            [Building2, 'Sites and leases', 'What you hold, what it costs, and when it ends.'],
            [DoorOpen, 'Rooms and tenants', 'Who is in, who is leaving, and what is empty.'],
            [Wallet, 'Rent against cost', 'Whether each room is making or losing money.'],
          ] as const).map(([TrackIcon, title, body]) => (
            <div className="flex items-center gap-3.5" key={title}>
              <span className="flex size-11 items-center justify-center rounded-2xl bg-s2 text-tx">
                <TrackIcon className="size-[22px]" strokeWidth={1.8} />
              </span>
              <span className="flex flex-col">
                <b>{title}</b>
                <span className="text-[13px] text-mu">{body}</span>
              </span>
            </div>
          ))}
        </Card>
      </section>
    </div>
  );
}

function EventRow({ event }: { event: DiaryEvent }) {
  const { m, d } = parseDate(event.date);
  const month = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][m - 1]!;
  const bg =
    event.tone === 'gold' ? 'var(--gold)' :
    event.tone === 'mint' ? 'var(--mint)' :
    event.tone === 'coral' ? 'var(--coral)' :
    event.tone === 'sky' ? 'var(--sky)' :
    event.tone === 'ink' ? 'var(--bink)' : 'var(--s3)';
  const fg = event.tone === 'ink' ? 'var(--bone)' : 'var(--ink)';
  return (
    <Link
      to={(event.to ?? '/calendar') as never}
      params={event.params as never}
      className="flex items-center gap-4 rounded-[20px] p-3 transition-colors hover:bg-[rgba(26,24,19,0.07)]"
    >
      <span
        className="flex h-14 w-[50px] shrink-0 flex-col items-center justify-center rounded-2xl text-[10px] leading-[1.1] font-bold uppercase"
        style={{ background: bg, color: fg }}
      >
        <span>{month}</span>
        <span className="font-display text-[23px] leading-none">{d}</span>
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="font-semibold">{event.title}</span>
        <span className="text-[13px] text-bmu">{event.subtitle}</span>
      </span>
      <span className="text-xs font-semibold whitespace-nowrap text-bmu">
        {dueIn(event.date, new Date().toISOString().slice(0, 10))}
      </span>
    </Link>
  );
}

function RentBubbles({ cost, rent, gap }: { cost: number; rent: number; gap: number }) {
  const lhs = (v: number) => (v >= 100000 ? `${Math.round(v / 100000)}k` : num(Math.round(v / 100)));
  const max = cost + gap;
  const pill = max > 0 ? Math.round((rent / Math.max(rent + gap, 1)) * 100) : 0;
  return (
    <svg className="w-full max-w-[640px] self-center" viewBox="0 0 600 250" role="img" aria-label={`Lease cost ${cedi(cost)} a month, rent in ${cedi(rent)}, leaving a gap of ${cedi(gap)}`}>
      <g className="animate-inv-bub [transform-box:fill-box] [transform-origin:center]" style={{ animationDelay: '.1s' }}>
        <circle cx="140" cy="125" r="108" fill="#2A2822" stroke="#3D3A31" />
        <text x="140" y="116" textAnchor="middle" fill="#A8A291" fontSize="14" fontWeight="500">Lease cost</text>
        <text className="font-display tabular-nums" x="140" y="156" textAnchor="middle" fill="#F4F0E6" fontSize="42" fontWeight="700">{lhs(cost)}</text>
      </g>
      <g className="animate-inv-bub [transform-box:fill-box] [transform-origin:center]" style={{ animationDelay: '.25s' }}>
        <circle cx="300" cy="140" r="90" fill="#62E6B1" />
        <text x="300" y="132" textAnchor="middle" fill="#14110A" fontSize="14" fontWeight="600">Rent in</text>
        <text className="font-display tabular-nums" x="300" y="170" textAnchor="middle" fill="#14110A" fontSize="42" fontWeight="700">{lhs(rent)}</text>
      </g>
      <g className="animate-inv-bub [transform-box:fill-box] [transform-origin:center]" style={{ animationDelay: '.4s' }}>
        <circle cx="440" cy="172" r="58" fill={gap > 0 ? '#FF6F5B' : '#62E6B1'} />
        <text x="440" y="166" textAnchor="middle" fill="#14110A" fontSize="13" fontWeight="600">{gap > 0 ? 'Gap' : 'Green'}</text>
        <text className="font-display tabular-nums" x="440" y="196" textAnchor="middle" fill="#14110A" fontSize="30" fontWeight="700">{gap > 0 ? '−' : '+'}{lhs(gap)}</text>
      </g>
      <text x="300" y="246" textAnchor="middle" fill="#A8A291" fontSize="12">{pill}% of the lease is covered by rent</text>
    </svg>
  );
}

function HeroBuilding() {
  return (
    <svg width="148" height="120" viewBox="0 0 148 120" fill="none" stroke="#1A1813" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="mt-auto text-tx">
      <path d="M2 116h144M14 116V84h22v32M116 116V70h26v46" />
      <rect x="40" y="14" width="68" height="102" rx="3" />
      <path d="M52 32h12M78 32h12M52 54h12M78 54h12M52 76h12M78 76h12M66 116v-20h16v20" />
    </svg>
  );
}
