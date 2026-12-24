import { Link } from '@tanstack/react-router';
import { useState } from 'react';
import { Check, Clock, CreditCard, Download, FileText, Plus } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Segmented } from '@/components/ui/segmented';
import { cn } from '@/lib/utils';
import { PageHeader } from '../components/ui';
import { useOverlay } from '../components/overlays';
import { cedi, fmtDate, fmtDayMonth, relativeDays } from '../data/format';
import { useDwellData } from '../data/derive';

const CATEGORY_LABEL: Record<string, string> = {
  maintenance: 'Maintenance',
  repair: 'Repairs',
  cleaning: 'Cleaning',
  furnishing: 'Furniture',
  other: 'Other',
};

export function MoneyPage() {
  const data = useDwellData();
  const [filter, setFilter] = useState<'all' | 'in' | 'out'>('all');
  const { openAdd } = useOverlay();

  if (!data) return <p className="p-4 text-sm text-mu">Loading…</p>;

  const totalIn = data.payments.filter((p) => p.direction === 'in').reduce((sum, p) => sum + p.amount, 0);
  const totalOut = data.expenses.reduce((sum, e) => sum + e.amount, 0);
  const net = totalIn - totalOut;
  const cover = totalOut > 0 ? Math.round((totalIn / totalOut) * 100) : totalIn > 0 ? 100 : 0;

  const nextDue = data.entries
    .filter((entry) => entry.kind === 'tenant_rent' && entry.dueDate >= data.today)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))[0];
  const nextDueTenancy = nextDue?.tenancyId ? data.tenancies.find((t) => t.id === nextDue.tenancyId) : undefined;
  const nextDueRoom = nextDueTenancy ? data.rooms.find((r) => r.unit.id === nextDueTenancy.unitId) : undefined;

  const activity = [
    ...data.payments.map((payment) => {
      const entry = payment.scheduleEntryId ? data.entries.find((e) => e.id === payment.scheduleEntryId) : undefined;
      const tenancy = entry?.tenancyId ? data.tenancies.find((t) => t.id === entry.tenancyId) : undefined;
      const room = tenancy ? data.rooms.find((r) => r.unit.id === tenancy.unitId) : undefined;
      return {
        id: payment.id,
        kind: 'in' as const,
        date: payment.paidOn,
        title: `Rent from ${room?.tenantName ?? 'a tenant'}`,
        subtitle: `${room?.unit.name ?? 'Room'}${room ? ` · ${room.site.name}` : ''} · ${payment.method}`,
        amount: payment.amount,
        to: room ? '/units/$unitId' : '/money',
        params: room ? { unitId: room.unit.id } : undefined,
      };
    }),
    ...data.expenses.map((expense) => {
      const room = expense.unitId ? data.rooms.find((r) => r.unit.id === expense.unitId) : undefined;
      const site = expense.siteId ? data.sites.find((s) => s.id === expense.siteId) : undefined;
      return {
        id: expense.id,
        kind: 'out' as const,
        date: expense.spentOn,
        title: CATEGORY_LABEL[expense.category] ?? 'Expense',
        subtitle: `${room?.unit.name ?? site?.name ?? 'Shared'}${expense.vendor ? ` · ${expense.vendor}` : ''}${expense.note ? ` · ${expense.note}` : ''}`,
        amount: expense.amount,
        to: room ? '/units/$unitId' : '/money',
        params: room ? { unitId: room.unit.id } : undefined,
      };
    }),
    ...data.entries
      .filter((entry) => entry.kind === 'tenant_rent' && entry.dueDate <= data.today && !data.payments.some((p) => p.scheduleEntryId === entry.id))
      .map((entry) => {
        const tenancy = entry.tenancyId ? data.tenancies.find((t) => t.id === entry.tenancyId) : undefined;
        const room = tenancy ? data.rooms.find((r) => r.unit.id === tenancy.unitId) : undefined;
        return {
          id: `due-${entry.id}`,
          kind: 'due' as const,
          date: entry.dueDate,
          title: `Rent due from ${room?.tenantName ?? 'a tenant'}`,
          subtitle: `${room?.unit.name ?? 'Room'} · not logged yet`,
          amount: entry.amountDue,
          to: room ? '/units/$unitId' : '/money',
          params: room ? { unitId: room.unit.id } : undefined,
        };
      }),
  ]
    .filter((row) => filter === 'all' || (filter === 'in' && row.kind !== 'out') || (filter === 'out' && row.kind === 'out'))
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 40);

  const categories = Object.entries(
    data.expenses.reduce<Record<string, number>>((acc, expense) => {
      acc[expense.category] = (acc[expense.category] ?? 0) + expense.amount;
      return acc;
    }, {}),
  ).sort((a, b) => b[1] - a[1]);
  const categoryTotal = categories.reduce((sum, [, value]) => sum + value, 0);

  const sectionHead = 'mb-4 flex items-baseline justify-between gap-3';
  const sectionTitle = 'font-display text-[30px] font-bold tracking-[-0.025em] max-[900px]:text-[25px]';
  const bar = 'flex overflow-hidden rounded-full bg-s3';

  return (
    <div className="flex flex-col gap-11 font-sans text-tx max-[900px]:gap-[26px]">
      <PageHeader
        title="Money"
        subtitle="Every cedi in and out, tied back to the room."
        action={
          <>
            <Segmented
              ariaLabel="Filter"
              value={filter}
              onChange={setFilter}
              options={[
                { value: 'all', label: 'All' },
                { value: 'in', label: 'In' },
                { value: 'out', label: 'Out' },
              ]}
              className="max-[900px]:basis-full max-[900px]:justify-center max-[900px]:[&>button]:flex-1"
            />
            <Button onClick={() => window.print()} className="max-[900px]:flex-1">
              <Download className="size-[17px]" strokeWidth={1.8} />
              Statement
            </Button>
            <Button onClick={() => openAdd('expense')} className="max-[900px]:flex-1">Add expense</Button>
            <Button variant="gold" onClick={() => openAdd('payment')} className="max-[900px]:flex-1">
              <Plus className="size-[17px]" strokeWidth={2.4} />
              Log payment
            </Button>
          </>
        }
      />

      <section className="grid grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)] items-stretch gap-6 max-[900px]:grid-cols-1">
        <Card className="gap-[22px] p-8">
          <div className="flex flex-col">
            <span className="text-mu">Net so far</span>
            <span
              className="font-display text-[clamp(52px,6vw,84px)] leading-none font-extrabold tabular-nums"
              style={{ color: net >= 0 ? 'var(--mint)' : 'var(--coral)' }}
            >
              {net >= 0 ? '+' : '−'}{cedi(Math.abs(net))}
            </span>
          </div>
          <div
            className={cn(bar, 'h-3.5')}
            role="img"
            aria-label={`Rent covers ${cover} percent of costs`}
          >
            <i
              className="block h-full rounded-full transition-[width] duration-500 ease-[cubic-bezier(0.2,0.9,0.2,1)]"
              style={{ width: `${Math.min(100, cover)}%`, background: 'var(--mint)' }}
            />
          </div>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(110px,1fr))] gap-4 max-[900px]:gap-3">
            <span className="flex min-w-0 flex-col gap-0.5">
              <span className="text-mu">Money in</span>
              <b className="font-display text-[21px] leading-[1.15] font-extrabold tabular-nums" style={{ color: 'var(--mint)' }}>{cedi(totalIn)}</b>
            </span>
            <span className="flex min-w-0 flex-col gap-0.5">
              <span className="text-mu">Money out</span>
              <b className="font-display text-[21px] leading-[1.15] font-extrabold tabular-nums">{cedi(totalOut)}</b>
            </span>
            <span className="flex min-w-0 flex-col gap-0.5">
              <span className="text-mu">Rent covers</span>
              <b className="font-display text-[21px] leading-[1.15] font-extrabold tabular-nums">{cover}%</b>
            </span>
            <span className="flex min-w-0 flex-col gap-0.5">
              <span className="text-mu">Outstanding</span>
              <b
                className="font-display text-[21px] leading-[1.15] font-extrabold tabular-nums"
                style={{ color: data.rentOutstanding > 0 ? 'var(--coral)' : undefined }}
              >
                {cedi(data.rentOutstanding)}
              </b>
            </span>
          </div>
        </Card>

        <div className="flex flex-col gap-3 rounded-[28px] bg-bone p-7 text-bink">
          <span className="font-semibold text-bmu">Next rent due</span>
          <span className="font-display text-[40px] leading-[1.05] font-extrabold">
            {nextDue ? fmtDate(nextDue.dueDate) : 'Nothing due'}
          </span>
          <span className="text-bmu">
            {nextDue && nextDueRoom
              ? `${cedi(nextDue.amountDue)} from ${nextDueRoom.tenantName}, ${nextDueRoom.unit.name}. ${relativeDays(nextDue.dueDate, data.today)} to go.`
              : 'No future rent is on the schedule yet.'}
          </span>
          <div className="mt-auto flex flex-wrap gap-3.5">
            <Link to="/reminders" className={buttonVariants({ variant: 'dark' })}>Remind tenant</Link>
            <Button variant="bone" onClick={() => openAdd('payment')}>Log payment</Button>
          </div>
        </div>
      </section>

      <section className="grid grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)] items-stretch gap-6 max-[900px]:grid-cols-1">
        <Card className="p-7">
          <div className={sectionHead}>
            <h2 className={sectionTitle}>Activity</h2>
            <span className="text-[13px] text-mu">Newest first</span>
          </div>
          {activity.length === 0 ? (
            <div className="flex flex-col items-center gap-3 rounded-[28px] border-[1.5px] border-dashed border-ln px-6 py-11 text-center text-mu">
              <span className="flex size-[52px] items-center justify-center rounded-[18px] bg-s2 text-tx">
                <CreditCard className="size-[26px]" strokeWidth={1.8} />
              </span>
              <b className="font-display text-[24px] text-tx">No money logged yet</b>
              <span>Log a rent payment or an expense and it will show up here.</span>
              <div className="flex flex-wrap gap-3.5">
                <Button variant="gold" onClick={() => openAdd('payment')}>Log payment</Button>
                <Button onClick={() => openAdd('expense')}>Add expense</Button>
              </div>
            </div>
          ) : (
            <div>
              {activity.map((row, index) => (
                <Link
                  key={row.id}
                  to={row.to as never}
                  params={row.params as never}
                  className={cn(
                    'flex items-center gap-3.5 px-1 py-[15px] transition-colors hover:bg-s2',
                    index > 0 && 'border-t border-ln',
                  )}
                >
                  <span
                    className="flex size-9 shrink-0 items-center justify-center rounded-xl"
                    style={{
                      background: row.kind === 'in' ? 'var(--mint)' : row.kind === 'out' ? 'var(--s2)' : 'var(--coral)',
                      color: row.kind === 'out' ? 'var(--tx)' : 'var(--ink)',
                    }}
                  >
                    {row.kind === 'out' ? (
                      <FileText className="size-[17px]" strokeWidth={1.8} />
                    ) : row.kind === 'due' ? (
                      <Clock className="size-[17px]" strokeWidth={1.8} />
                    ) : (
                      <Check className="size-[17px]" strokeWidth={1.8} />
                    )}
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col">
                    <b>{row.title}</b>
                    <span className="text-[13px] text-mu">{row.subtitle}</span>
                  </span>
                  <span className="flex flex-col text-right">
                    <b
                      className="tabular-nums"
                      style={{ color: row.kind === 'in' ? 'var(--mint)' : row.kind === 'due' ? 'var(--coral)' : undefined }}
                    >
                      {row.kind === 'in' ? '+' : row.kind === 'due' ? '' : '−'}{cedi(row.amount)}
                    </b>
                    <span className="text-[13px] text-mu">{fmtDayMonth(row.date)}</span>
                  </span>
                </Link>
              ))}
            </div>
          )}
        </Card>

        <div className="flex flex-col gap-6">
          <Card className="p-7">
            <div className={sectionHead}>
              <h2 className={sectionTitle}>Where it went</h2>
              <span className="text-[13px] text-mu">All time</span>
            </div>
            {categories.length === 0 ? (
              <p className="text-mu">No expenses yet.</p>
            ) : (
              <div className="flex flex-col gap-2.5">
                {categories.map(([category, amount]) => (
                  <div key={category} className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between gap-3.5">
                      <span>{CATEGORY_LABEL[category] ?? category}</span>
                      <b className="tabular-nums">{cedi(amount)}</b>
                    </div>
                    <div className={cn(bar, 'h-[9px]')}>
                      <i
                        className="block h-full rounded-full transition-[width] duration-500 ease-[cubic-bezier(0.2,0.9,0.2,1)]"
                        style={{
                          width: `${categoryTotal ? (amount / categoryTotal) * 100 : 0}%`,
                          background: category === 'repair' ? 'var(--coral)' : category === 'furnishing' ? 'var(--gold)' : 'var(--sky)',
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
          <div className="rounded-[28px] bg-bone p-7 text-bink">
            <span className="text-xs font-semibold tracking-[0.01em] text-bmu">This month</span>
            <div className="mt-3 flex items-center justify-between gap-3.5">
              <span className="text-bmu">Rent collected</span>
              <b className="font-display text-[28px] tabular-nums">{cedi(data.paidThisMonth)}</b>
            </div>
            <div className="mt-2 flex items-center justify-between gap-3.5">
              <span className="text-bmu">Spent</span>
              <b className="font-display text-[28px] tabular-nums">{cedi(data.spentThisMonth)}</b>
            </div>
            <div className="mt-3.5 flex items-center justify-between gap-3.5 border-t border-[#d9d2c0] pt-3.5">
              <span className="text-bmu">Left</span>
              <b
                className="font-display text-[34px] tabular-nums"
                style={{ color: data.paidThisMonth - data.spentThisMonth >= 0 ? '#0f6b4a' : '#a52d1f' }}
              >
                {cedi(data.paidThisMonth - data.spentThisMonth)}
              </b>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
