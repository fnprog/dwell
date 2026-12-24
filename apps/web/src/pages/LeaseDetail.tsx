import { Link, useNavigate, useParams } from '@tanstack/react-router';
import { allocateByWeight, findLeaseFlags, summarizeUnit, todayLocal } from '@subrent/shared';
import { useState } from 'react';
import { Check, Clock, Pencil } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { UnitForm } from '../components/UnitForm';
import { BackLink, Empty, FormError, PageHeader, confirmDelete, useAction } from '../components/ui';
import { cedi, fmtDate, money, periodLabel, plural, relativeDays } from '../data/format';
import { useLandlords, useLeases, useScheduleEntries, useSites, useTenancies, useTenants, useUnits } from '../data/hooks';
import { actions } from '../sync';

const SECTION_HEAD = 'mb-4 flex items-baseline justify-between gap-3';
const SECTION_TITLE = 'font-display text-[30px] font-bold tracking-[-0.025em] max-[900px]:text-[25px]';
const ROOM_GRID = 'grid grid-cols-[repeat(auto-fill,minmax(270px,1fr))] gap-4 max-[900px]:grid-cols-1';
const MONEY_ROW = 'grid grid-cols-[repeat(auto-fit,minmax(110px,1fr))] gap-4 max-[900px]:gap-3';
const STEP = 'relative flex flex-col pb-5 pl-7 before:absolute before:top-2 before:bottom-[-4px] before:left-[5px] before:w-0.5 before:bg-[#cfc9b8] before:content-[""] last:before:hidden after:absolute after:top-1.5 after:left-0 after:size-3 after:rounded-full after:bg-bink after:content-[""]';

export function LeaseDetail() {
  const { leaseId } = useParams({ strict: false }) as { leaseId: string };
  const navigate = useNavigate();
  const leases = useLeases();
  const sites = useSites();
  const landlords = useLandlords();
  const units = useUnits();
  const tenancies = useTenancies();
  const tenants = useTenants();
  const entries = useScheduleEntries();
  const [addingRoom, setAddingRoom] = useState(false);
  const { error, run } = useAction();

  if (!leases || !sites || !landlords || !units || !tenancies || !tenants || !entries) {
    return <p className="p-4 text-sm text-mu">Loading…</p>;
  }
  const lease = leases.find((l) => l.id === leaseId);
  if (!lease) {
    return (
      <>
        <BackLink to="/sites">Sites</BackLink>
        <Empty>This lease no longer exists.</Empty>
      </>
    );
  }

  const today = todayLocal();
  const site = sites.find((s) => s.id === lease.siteId);
  const landlord = landlords.find((l) => l.id === lease.landlordId);
  const rooms = units.filter((u) => u.leaseId === lease.id).sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));
  const tenantById = new Map(tenants.map((t) => [t.id, t]));
  const tenancyById = new Map(tenancies.map((t) => [t.id, t]));
  const shares = allocateByWeight(lease.rentAmount, rooms.map((r) => r.allocationWeight));
  const flags = findLeaseFlags([lease], rooms, tenancies, today).filter((f) => f.kind === 'tenancy_outlasts_lease');
  const schedule = entries.filter((e) => e.leaseId === lease.id).sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const ended = lease.endDate < today;
  const notStarted = lease.startDate > today;
  const equal = new Set(rooms.map((r) => r.allocationWeight)).size <= 1;
  const monthlyCost = Math.round(lease.rentAmount / lease.periodMonths);
  const nextDue = schedule.find((entry) => entry.dueDate >= today);
  const occupied = rooms.filter((room) => summarizeUnit(room, lease, tenancies, today).state === 'occupied').length;

  return (
    <div className="flex flex-col gap-11 font-sans text-tx max-[900px]:gap-[26px]">
      <PageHeader
        back={
          <Link to="/sites/$siteId" params={{ siteId: lease.siteId }} className="inline-flex items-center gap-1.5 text-sm font-medium text-mu no-underline transition-[color,gap] hover:gap-[9px] hover:text-tx">
            ← {site?.name ?? 'Site'}
          </Link>
        }
        title={`${landlord?.name ?? 'Landlord'}'s lease`}
        subtitle={`${site?.name} · ${fmtDate(lease.startDate)} to ${fmtDate(lease.endDate)}`}
        action={
          <Link to="/leases/$leaseId/edit" params={{ leaseId }} className={buttonVariants()}>
            <Pencil className="size-[17px]" strokeWidth={1.8} /> Edit
          </Link>
        }
      />

      <section className="grid grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] gap-6 max-[900px]:grid-cols-1">
        <Card className="flex flex-col gap-5 p-8">
          <div className="flex items-center justify-between gap-3.5">
            <Badge tone={ended ? 'bad' : notStarted ? 'warn' : 'ok'}>
              {ended ? 'Ended' : notStarted ? 'Upcoming' : 'Active'}
            </Badge>
            <span className="text-[13px] text-mu">{relativeDays(lease.endDate, today)}</span>
          </div>
          <span className="font-display text-[clamp(44px,5vw,72px)] leading-none font-extrabold tabular-nums">
            {cedi(lease.rentAmount)}
          </span>
          <span className="text-mu">every {periodLabel(lease.periodMonths)} · about {cedi(monthlyCost)} a month</span>
          <div className={MONEY_ROW}>
            <span className="flex min-w-0 flex-col gap-0.5">
              <span className="text-mu">Rooms let</span>
              <b className="font-display text-[21px] leading-[1.15] font-extrabold tabular-nums">{occupied} of {rooms.length}</b>
            </span>
            <span className="flex min-w-0 flex-col gap-0.5">
              <span className="text-mu">Advance</span>
              <b className="font-display text-[21px] leading-[1.15] font-extrabold tabular-nums">{cedi(lease.advancePaid)}</b>
            </span>
            <span className="flex min-w-0 flex-col gap-0.5">
              <span className="text-mu">Deposit</span>
              <b className="font-display text-[21px] leading-[1.15] font-extrabold tabular-nums">{cedi(lease.depositPaid)}</b>
            </span>
          </div>
          {lease.notes && <p className="text-[13px] text-mu">{lease.notes}</p>}
        </Card>
        <div className="flex flex-col gap-3.5 rounded-[28px] bg-bone p-7 text-bink">
          <span className="text-xs font-semibold tracking-[0.01em] text-bmu">Next rent to the landlord</span>
          <span className="font-display text-[38px] leading-[1.05] font-extrabold">
            {nextDue ? fmtDate(nextDue.dueDate) : 'No payment due'}
          </span>
          <span className="text-bmu">
            {nextDue ? `${cedi(nextDue.amountDue)} · ${relativeDays(nextDue.dueDate, today)}` : 'Every rent period is settled.'}
          </span>
          <div className="mt-3 flex flex-col">
            <div className={STEP}>
              <span className="font-bold">{fmtDate(lease.startDate)}</span>
              <span className="text-bmu">Lease starts</span>
            </div>
            <div className={cn(STEP, 'after:bg-gold after:shadow-[0_0_0_4px_#ffe2a1]')}>
              <span className="font-bold">{fmtDate(lease.endDate)}</span>
              <span className="text-bmu">Lease ends</span>
            </div>
          </div>
          <div className="mt-auto flex flex-wrap gap-3.5">
            <Button variant="dark" onClick={() => setAddingRoom((open) => !open)}>
              {addingRoom ? 'Close' : 'Add room'}
            </Button>
            <Link to="/sites/$siteId" params={{ siteId: lease.siteId }} className={buttonVariants({ variant: 'bone' })}>
              Open site
            </Link>
          </div>
        </div>
      </section>

      {addingRoom && <UnitForm leaseId={lease.id} onDone={() => setAddingRoom(false)} />}

      {flags.length > 0 && (
        <Card className="border-[#5c2b2e] p-[22px]">
          <strong>Heads up:</strong>{' '}
          {plural(flags.length, 'tenancy', 'tenancies')} {flags.length === 1 ? 'runs' : 'run'} past the end of this lease. Renew with the landlord or shorten the tenancy.
        </Card>
      )}

      <section>
        <div className={SECTION_HEAD}>
          <h2 className={SECTION_TITLE}>Rooms</h2>
        </div>
        {rooms.length === 0 ? (
          <div className="flex flex-col items-center gap-3 rounded-[28px] border-[1.5px] border-dashed border-ln px-6 py-11 text-center text-mu">
            <b className="font-display text-[24px] text-tx">No rooms yet</b>
            <span>Add the rooms you sublet under this lease. A whole house can be one room.</span>
          </div>
        ) : (
          <>
            <p className="mb-3.5 text-[13px] text-mu">
              {rooms.length === 1
                ? `This room carries the whole ${money(lease.rentAmount)} you pay per period.`
                : equal
                  ? `The landlord's ${money(lease.rentAmount)} per period is split equally across ${rooms.length} rooms.`
                  : `The landlord's ${money(lease.rentAmount)} per period is split across ${rooms.length} rooms by each room's share.`}
            </p>
            <div className={ROOM_GRID}>
              {rooms.map((room, index) => {
                const summary = summarizeUnit(room, lease, tenancies, today);
                const tenancy = summary.currentTenancyId ? tenancyById.get(summary.currentTenancyId) : undefined;
                const tenant = tenancy && tenantById.get(tenancy.tenantId);
                return (
                  <Link
                    key={room.id}
                    to="/units/$unitId"
                    params={{ unitId: room.id }}
                    className={cn(
                      'flex min-h-[188px] flex-col gap-2.5 rounded-[24px] border border-ln p-[22px] transition-[transform,border-color] duration-250 ease-[var(--ease)] hover:-translate-y-[3px] hover:border-[#4b473d]',
                      summary.state === 'occupied' ? 'bg-[linear-gradient(150deg,#1d1b16,#171612)]' : 'bg-s1',
                    )}
                    aria-label={`${room.name}${tenant ? `, ${tenant.name}` : ''}`}
                  >
                    <span className="flex items-center justify-between gap-3.5">
                      <span className="font-display text-[28px] leading-none font-extrabold">{room.name}</span>
                      <Badge tone={summary.state === 'occupied' ? 'ok' : summary.state === 'vacant' ? 'warn' : 'default'}>
                        {summary.state === 'occupied' ? 'Let' : summary.state === 'vacant' ? 'Vacant' : summary.state === 'off_market' ? 'Off' : 'Soon'}
                      </Badge>
                    </span>
                    <span className="text-[13px] text-mu">
                      {summary.state === 'occupied'
                        ? `${tenant?.name ?? 'Tenant'} · ${money(tenancy?.rentAmount ?? 0)} per ${periodLabel(tenancy?.periodMonths ?? 1)}`
                        : summary.state === 'vacant'
                          ? summary.vacantDays === 0
                            ? 'Vacant from today'
                            : `Vacant ${plural(summary.vacantDays, 'day')}`
                          : summary.state === 'off_market'
                            ? 'Off the market'
                            : 'Lease not started'}
                    </span>
                    <span className="border-t border-ln pt-2.5 text-xs text-mu">
                      Your cost: {money(shares[index] ?? 0)} per {periodLabel(lease.periodMonths)}
                    </span>
                  </Link>
                );
              })}
            </div>
          </>
        )}
      </section>

      <section>
        <div className={SECTION_HEAD}>
          <h2 className={SECTION_TITLE}>Rent you owe the landlord</h2>
        </div>
        {schedule.length === 0 ? (
          <Empty>No payments scheduled.</Empty>
        ) : (
          <Card className="p-2">
            {schedule.map((entry, index) => (
              <div
                key={entry.id}
                className={cn('flex items-center justify-between gap-3.5 px-4 py-3.5', index > 0 && 'border-t border-ln')}
              >
                <span className="flex items-center gap-3">
                  <span
                    className="flex size-9 items-center justify-center rounded-xl"
                    style={{
                      background: entry.dueDate < today ? 'var(--mint)' : 'var(--s2)',
                      color: entry.dueDate < today ? 'var(--ink)' : 'var(--tx)',
                    }}
                  >
                    {entry.dueDate < today ? (
                      <Check className="size-[18px]" strokeWidth={1.8} />
                    ) : (
                      <Clock className="size-[18px]" strokeWidth={1.8} />
                    )}
                  </span>
                  <span className="flex flex-col">
                    <b>{fmtDate(entry.dueDate)}</b>
                    <span className="text-[13px] text-mu">{relativeDays(entry.dueDate, today)}</span>
                  </span>
                </span>
                <b className="tabular-nums">{money(entry.amountDue)}</b>
              </div>
            ))}
          </Card>
        )}
      </section>

      <FormError message={error} />
      <Button
        variant="danger"
        className="self-start"
        onClick={async () => {
          if (!confirmDelete('this lease')) return;
          const done = await run(async () => {
            await actions.removeLease(lease.id);
            return true;
          });
          if (done) void navigate({ to: '/sites/$siteId', params: { siteId: lease.siteId } });
        }}
      >
        Delete lease
      </Button>
    </div>
  );
}
