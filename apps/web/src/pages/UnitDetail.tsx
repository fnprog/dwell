import { Link, useNavigate, useParams } from '@tanstack/react-router';
import { allocateByWeight, summarizeUnit, todayLocal } from '@subrent/shared';
import { useState, type FormEvent } from 'react';
import { ArrowRight, Box, Check, Clock, CreditCard, FileText, MessageCircle, Pencil, Wrench } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import { UnitForm } from '../components/UnitForm';
import { BackLink, Empty, FormError, PageHeader, confirmDelete, useAction } from '../components/ui';
import { useOverlay } from '../components/overlays';
import { cedi, fmtDate, initials, leaseLabel, money, periodLabel, plural, relativeDays } from '../data/format';
import { useLandlords, useLeases, usePayments, useScheduleEntries, useSites, useTenancies, useTenants, useUnits } from '../data/hooks';
import type { Tenancy } from '../data/types';
import { actions } from '../sync';

const SECTION_HEAD = 'mb-4 flex items-baseline justify-between gap-3';
const SECTION_TITLE = 'font-display text-[30px] font-bold tracking-[-0.025em] max-[900px]:text-[25px]';
const MONEY_ROW = 'grid grid-cols-[repeat(auto-fit,minmax(110px,1fr))] gap-4 max-[900px]:gap-3';
const FIELD = 'flex flex-col gap-1.5 text-[13px] font-bold';
const STEP = 'relative flex flex-col pb-5 pl-7 before:absolute before:top-2 before:bottom-[-4px] before:left-[5px] before:w-0.5 before:bg-[#cfc9b8] before:content-[""] last:before:hidden after:absolute after:top-1.5 after:left-0 after:size-3 after:rounded-full after:bg-bink after:content-[""]';

function EndTenancy(props: { tenancy: Tenancy; today: string; onDone: () => void }) {
  const { tenancy, today } = props;
  const [date, setDate] = useState(today < tenancy.startDate ? tenancy.startDate : tenancy.endDate && today > tenancy.endDate ? tenancy.endDate : today);
  const { error, busy, run } = useAction();

  return (
    <form
      className="flex flex-col gap-3 rounded-[20px] border border-dashed border-ln bg-s2 p-4"
      onSubmit={async (event) => {
        event.preventDefault();
        if (await run(() => actions.endTenancy(tenancy.id, date))) props.onDone();
      }}
    >
      <div className={FIELD}>
        <Label htmlFor="end-tenancy-date">Last day in the room</Label>
        <Input
          id="end-tenancy-date"
          type="date"
          value={date}
          min={tenancy.startDate}
          max={tenancy.endDate ?? undefined}
          onChange={(e) => setDate(e.target.value)}
          required
        />
        <span className="text-xs font-normal text-mu">
          The room counts as vacant from the next day. Rent periods that start after this date are removed.
        </span>
      </div>
      <FormError message={error} />
      <div className="grid grid-cols-2 gap-3">
        <Button type="button" onClick={props.onDone}>Cancel</Button>
        <Button type="submit" variant="gold" disabled={busy}>End tenancy</Button>
      </div>
    </form>
  );
}

export function UnitDetail() {
  const { unitId } = useParams({ strict: false }) as { unitId: string };
  const navigate = useNavigate();
  const units = useUnits();
  const leases = useLeases();
  const landlords = useLandlords();
  const sites = useSites();
  const tenancies = useTenancies();
  const tenants = useTenants();
  const entries = useScheduleEntries();
  const payments = usePayments();
  const [editing, setEditing] = useState(false);
  const [ending, setEnding] = useState(false);
  const { error, run } = useAction();
  const { openAdd } = useOverlay();

  if (!units || !leases || !landlords || !sites || !tenancies || !tenants || !entries || !payments) {
    return <p className="p-4 text-sm text-mu">Loading…</p>;
  }
  const unit = units.find((u) => u.id === unitId);
  if (!unit) {
    return (
      <>
        <BackLink to="/sites">Sites</BackLink>
        <Empty>This room no longer exists.</Empty>
      </>
    );
  }
  const lease = leases.find((l) => l.id === unit.leaseId);
  if (!lease) return <Empty>This room's lease no longer exists.</Empty>;
  const site = sites.find((s) => s.id === lease.siteId);
  const landlord = landlords.find((l) => l.id === lease.landlordId);

  const today = todayLocal();
  const tenantById = new Map(tenants.map((t) => [t.id, t]));
  const mine = tenancies.filter((t) => t.unitId === unit.id).sort((a, b) => b.startDate.localeCompare(a.startDate));
  const summary = summarizeUnit(unit, lease, tenancies, today);
  const current = mine.find((t) => t.id === summary.currentTenancyId);
  const tenant = current ? tenantById.get(current.tenantId) : undefined;
  const siblings = units.filter((u) => u.leaseId === lease.id).sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));
  const share = allocateByWeight(lease.rentAmount, siblings.map((s) => s.allocationWeight))[siblings.findIndex((s) => s.id === unit.id)] ?? 0;
  const monthlyCost = Math.round(share / lease.periodMonths);
  const monthlyRent = current ? Math.round(current.rentAmount / current.periodMonths) : 0;
  const offMarket = unit.status === 'off_market';
  const currentEntries = current ? entries.filter((entry) => entry.tenancyId === current.id).sort((a, b) => b.dueDate.localeCompare(a.dueDate)) : [];
  const paidEntries = new Set(payments.map((p) => p.scheduleEntryId).filter(Boolean));
  const due = currentEntries.find((entry) => entry.dueDate <= today && !paidEntries.has(entry.id));
  const daysLeft = current?.endDate ? Math.max(0, Math.round((Date.parse(`${current.endDate}T12:00:00Z`) - Date.parse(`${today}T12:00:00Z`)) / 86_400_000)) : null;
  const totalDays = current?.endDate ? Math.max(1, Math.round((Date.parse(`${current.endDate}T12:00:00Z`) - Date.parse(`${current.startDate}T12:00:00Z`)) / 86_400_000)) : 1;
  const elapsed = current?.endDate ? Math.max(0, Math.min(1, 1 - (daysLeft ?? 0) / totalDays)) : 0;

  return (
    <div className="flex flex-col gap-11 font-sans text-tx max-[900px]:gap-[26px]">
      <h2 className="sr-only">Current tenant</h2>
      <PageHeader
        back={<BackLink to="/sites/$siteId" params={{ siteId: lease.siteId }}>{site?.name ?? 'Site'}</BackLink>}
        title={unit.name}
        subtitle={`${site?.name} · ${leaseLabel(lease, landlord)} · ${unit.name} · ${current ? `let to ${tenant?.name}` : 'empty'}`}
        action={
          <>
            {tenant?.phone && (
              <a
                className={buttonVariants()}
                href={`https://wa.me/${tenant.phone.replace(/\D/g, '')}`}
                target="_blank"
                rel="noreferrer"
              >
                <MessageCircle className="size-[17px]" strokeWidth={1.8} /> Message {tenant.name.split(' ')[0]}
              </a>
            )}
            {current && (
              <Button variant="gold" onClick={() => openAdd('payment')}>
                <CreditCard className="size-[18px]" strokeWidth={1.8} /> Log payment
              </Button>
            )}
            <Button onClick={() => setEditing((open) => !open)}>
              <Pencil className="size-[17px]" strokeWidth={1.8} /> {editing ? 'Close' : 'Edit'}
            </Button>
          </>
        }
      />

      {editing && <UnitForm leaseId={lease.id} unit={unit} onDone={() => setEditing(false)} />}

      {current && tenant ? (
        <section className="grid grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] gap-6 max-[900px]:grid-cols-1">
          <Card className="flex flex-col gap-[22px] p-8">
            <div className="flex items-center gap-3.5">
              <span className="flex size-[72px] shrink-0 items-center justify-center rounded-full bg-gold font-display text-[32px] font-extrabold text-ink">
                {initials(tenant.name).slice(0, 1)}
              </span>
              <span className="flex flex-col">
                <Link
                  to="/tenants/$tenantId"
                  params={{ tenantId: tenant.id }}
                  className="font-display text-[30px] leading-[1.1] font-bold"
                  aria-label={tenant.name}
                >
                  {tenant.name}
                </Link>
                <span className="text-mu">Moved in {fmtDate(current.startDate)}</span>
              </span>
              <Badge tone={due ? 'warn' : 'ok'} className="ml-auto">{due ? 'Rent due' : 'Paid up'}</Badge>
            </div>
            <div className="flex flex-col gap-2.5">
              <div className="flex flex-wrap items-center justify-between gap-3.5">
                <span className="font-display text-[44px] leading-none font-extrabold tabular-nums">{daysLeft} days left</span>
                <span className="text-mu">Ends {fmtDate(current.endDate)}</span>
              </div>
              <div
                className="flex h-3.5 overflow-hidden rounded-full bg-s3"
                role="img"
                aria-label={`Tenancy ${Math.round(elapsed * 100)} percent done`}
              >
                <i
                  className="block h-full rounded-full transition-[width] duration-500 ease-[cubic-bezier(0.2,0.9,0.2,1)]"
                  style={{ width: `${Math.max(2, elapsed * 100)}%`, background: 'var(--gold)' }}
                />
              </div>
            </div>
            <div className={MONEY_ROW}>
              <span className="flex min-w-0 flex-col gap-0.5">
                <span className="text-mu">Rent</span>
                <b className="font-display text-[21px] leading-[1.15] font-extrabold tabular-nums">{cedi(current.rentAmount)}</b>
                <span className="text-[13px] text-mu">every {periodLabel(current.periodMonths)}</span>
              </span>
              <span className="flex min-w-0 flex-col gap-0.5">
                <span className="text-mu">Per month</span>
                <b className="font-display text-[21px] leading-[1.15] font-extrabold tabular-nums">{cedi(monthlyRent)}</b>
              </span>
              <span className="flex min-w-0 flex-col gap-0.5">
                <span className="text-mu">Room costs</span>
                <b className="font-display text-[21px] leading-[1.15] font-extrabold tabular-nums" style={{ color: 'var(--coral)' }}>{cedi(monthlyCost)}</b>
              </span>
            </div>
            <div className="flex flex-wrap gap-3.5">
              <Button onClick={() => openAdd('payment')}>
                <CreditCard className="size-[17px]" strokeWidth={1.8} /> Log payment
              </Button>
              <Link to="/units/$unitId/tenancies/new" params={{ unitId: unit.id }} className={buttonVariants()}>
                Book the next tenant
              </Link>
              <Link to="/tenancies/$tenancyId/edit" params={{ tenancyId: current.id }} className={buttonVariants()}>
                Edit terms
              </Link>
              <Button variant="danger" onClick={() => setEnding(true)}>Tenant is leaving</Button>
              <Link to="/tenants/$tenantId" params={{ tenantId: tenant.id }} className={buttonVariants()}>
                Open profile
              </Link>
            </div>
            {ending && <EndTenancy tenancy={current} today={today} onDone={() => setEnding(false)} />}
          </Card>

          <div className="flex flex-col gap-4 rounded-[28px] bg-bone p-7 text-bink">
            <h2 className="font-display text-[28px] font-extrabold">What happens next</h2>
            <div className="flex flex-1 flex-col">
              <div className={STEP}>
                <span className="font-bold">{fmtDate(current.startDate)}</span>
                <span className="text-bmu">{tenant.name} moved in</span>
              </div>
              <div className={STEP}>
                <span className="font-bold">{current.endDate ? fmtDate(`${current.endDate.slice(0, 8)}14`) : '—'}</span>
                <span className="text-bmu">WhatsApp: are you staying?</span>
              </div>
              <div className={cn(STEP, 'after:bg-gold after:shadow-[0_0_0_4px_#ffe2a1]')}>
                <span className="font-bold">{fmtDate(current.endDate)}</span>
                <span className="text-bmu">Tenancy ends</span>
              </div>
            </div>
            <Link to="/reminders" className={buttonVariants({ variant: 'dark', className: 'mt-auto' })}>
              Set a reminder
            </Link>
          </div>
        </section>
      ) : (
        <section className="flex flex-col gap-4 rounded-[28px] bg-bone p-8 text-bink">
          <div className="flex items-center justify-between gap-3.5">
            <Badge tone={offMarket ? 'default' : 'warn'}>{offMarket ? 'Off the market' : 'Empty room'}</Badge>
            <span className="text-mu">
              {summary.state === 'vacant' ? `${plural(summary.vacantDays, 'day')} empty` : summary.state === 'off_market' ? 'Not lettable' : 'Lease not started'}
            </span>
          </div>
          <h2 className="font-display text-[clamp(36px,4vw,56px)] leading-[1.02] font-extrabold">
            {offMarket ? 'This room is resting.' : summary.vacantDays === 0 ? 'Empty from today.' : `Empty ${plural(summary.vacantDays, 'day')}, since ${fmtDate(summary.vacantSince)}.`}
          </h2>
          <p className="text-bmu">
            The room costs {cedi(monthlyCost)} a month while it sits empty. Book the next tenant early.
          </p>
          {!offMarket && (
            <Link
              to="/units/$unitId/tenancies/new"
              params={{ unitId: unit.id }}
              className={buttonVariants({ variant: 'dark', className: 'self-start' })}
            >
              Start a tenancy
            </Link>
          )}
          {offMarket && <p className="text-bmu">This room is off the market. Put it back to rent it out.</p>}
        </section>
      )}

      {current && (
        <section className="grid grid-cols-3 gap-4 max-[900px]:grid-cols-1">
          {[
            { to: '/inventory', icon: Box, tone: 'bg-sky', title: 'Inventory', sub: 'What is in this room' },
            { to: '/contract', icon: FileText, tone: 'bg-gold', title: 'Contract', sub: 'Signed tenancy agreement' },
            { to: '/issues', icon: Wrench, tone: 'bg-coral', title: 'Issues', sub: 'Repairs and complaints' },
          ].map((item) => {
            const ActionIcon = item.icon;
            return (
              <Link
                key={item.to}
                to={item.to as never}
                className="flex items-center gap-3.5 rounded-[28px] border border-ln bg-s1 px-5 py-[18px] transition-[transform,border-color] duration-200 ease-[var(--ease)] hover:-translate-y-[3px] hover:border-[#4b473d]"
              >
                <span className={cn('flex size-11 shrink-0 items-center justify-center rounded-2xl text-ink', item.tone)}>
                  <ActionIcon className="size-[22px]" strokeWidth={1.8} />
                </span>
                <span className="flex min-w-0 flex-col">
                  <b>{item.title}</b>
                  <span className="text-[13px] text-mu">{item.sub}</span>
                </span>
                <ArrowRight className="ml-auto size-[18px] shrink-0 text-mu" strokeWidth={1.8} />
              </Link>
            );
          })}
        </section>
      )}

      {current && (
        <section>
          <div className={SECTION_HEAD}>
            <h2 className={SECTION_TITLE}>Rent history</h2>
          </div>
          {currentEntries.length === 0 ? (
            <Empty>No rent scheduled yet.</Empty>
          ) : (
            <Card className="p-2">
              {currentEntries.map((entry, index) => {
                const paid = paidEntries.has(entry.id);
                return (
                  <div
                    key={entry.id}
                    className={cn('flex items-center justify-between gap-3.5 px-4 py-3.5', index > 0 && 'border-t border-ln')}
                  >
                    <span className="flex items-center gap-3.5">
                      <span
                        className="flex size-9 items-center justify-center rounded-xl"
                        style={{
                          background: paid ? 'var(--mint)' : entry.dueDate < today ? 'var(--coral)' : 'var(--s2)',
                          color: paid || entry.dueDate < today ? 'var(--ink)' : 'var(--tx)',
                        }}
                      >
                        {paid ? (
                          <Check className="size-[17px]" strokeWidth={1.8} />
                        ) : (
                          <Clock className="size-[17px]" strokeWidth={1.8} />
                        )}
                      </span>
                      <span className="flex flex-col">
                        <b>{fmtDate(entry.dueDate)}</b>
                        <span className="text-[13px] text-mu">
                          {paid ? 'Paid' : entry.dueDate < today ? 'Overdue' : relativeDays(entry.dueDate, today)}
                        </span>
                      </span>
                    </span>
                    <b className="tabular-nums">{money(entry.amountDue)}</b>
                  </div>
                );
              })}
            </Card>
          )}
        </section>
      )}

      <section>
        <div className={SECTION_HEAD}>
          <h2 className={SECTION_TITLE}>History</h2>
        </div>
        {mine.length === 0 ? (
          <Empty>No tenants yet.</Empty>
        ) : (
          <ul className="m-0 flex list-none flex-col gap-3 p-0">
            {mine.map((t) => {
              const isCurrent = t.id === current?.id;
              const upcoming = t.startDate > today;
              return (
                <li key={t.id}>
                  <Card className="p-6">
                    <div className="flex items-center gap-3.5">
                      <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-gold font-display font-extrabold text-ink">
                        {initials(tenantById.get(t.tenantId)?.name ?? '?').slice(0, 1)}
                      </span>
                      <div>
                        <div className="font-semibold">{tenantById.get(t.tenantId)?.name ?? 'Tenant'}</div>
                        <div className="text-[13px] text-mu">{fmtDate(t.startDate)} to {fmtDate(t.endDate)}</div>
                        <div className="text-[13px] text-mu">{money(t.rentAmount)} every {periodLabel(t.periodMonths)}</div>
                      </div>
                      <Badge tone={isCurrent ? 'ok' : upcoming ? 'warn' : 'default'} className="ml-auto">
                        {isCurrent ? 'Current' : upcoming ? 'Upcoming' : 'Past'}
                      </Badge>
                    </div>
                    <div className="mt-2.5 grid grid-cols-2 gap-3">
                      <Link to="/tenancies/$tenancyId/edit" params={{ tenancyId: t.id }} className={buttonVariants()}>
                        Edit
                      </Link>
                      <Button
                        variant="danger"
                        onClick={() => {
                          if (confirmDelete('this tenancy and its rent schedule')) void run(() => actions.removeTenancy(t.id));
                        }}
                      >
                        Delete
                      </Button>
                    </div>
                  </Card>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <FormError message={error} />
      <div className="flex flex-col gap-4">
        <Button
          className="self-start"
          onClick={() => void run(() => actions.setOffMarket(unit.id, !offMarket))}
          disabled={Boolean(current) && !offMarket}
        >
          {offMarket ? 'Put back on the market' : 'Take off the market'}
        </Button>
        {current && !offMarket && (
          <p className="text-[13px] text-mu">End the current tenancy before taking this room off the market.</p>
        )}
        {!current && !offMarket && (
          <Button
            variant="danger"
            className="self-start"
            onClick={async () => {
              if (!confirmDelete(unit.name)) return;
              const done = await run(async () => {
                await actions.removeUnit(unit.id);
                return true;
              });
              if (done) void navigate({ to: '/leases/$leaseId', params: { leaseId: lease.id } });
            }}
          >
            Delete room
          </Button>
        )}
      </div>
    </div>
  );
}
