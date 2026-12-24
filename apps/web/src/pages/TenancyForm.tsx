import { useNavigate, useParams } from '@tanstack/react-router';
import { daysBetween, endDateForPeriods, generateSchedule, todayLocal, type ScheduleEntryDraft } from '@subrent/shared';
import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { cn } from '@/lib/utils';
import { BackLink, FormError, PageHeader, QuickPick, useAction } from '../components/ui';
import { fmtDate, money, parseMoneyField, periodLabel, toMoneyField } from '../data/format';
import { useLeases, useTenancies, useTenants, useUnits } from '../data/hooks';
import type { Lease, Tenancy, Unit } from '../data/types';
import { actions } from '../sync';

const NEW_TENANT = '__new__';
const FIELD = 'flex flex-col gap-1.5 text-[13px] font-bold';

function preview(start: string, end: string, period: string, rent: string): ScheduleEntryDraft[] | null {
  try {
    const amount = parseMoneyField(rent);
    const months = Number(period);
    if (!start || !end || !amount || !Number.isInteger(months) || months < 1 || daysBetween(start, end) < 0) return null;
    return generateSchedule({ startDate: start, endDate: end, periodMonths: months, amount });
  } catch {
    return null;
  }
}

function TenancyFormBody(props: { unit: Unit; lease: Lease; tenancy?: Tenancy }) {
  const { unit, lease, tenancy } = props;
  const navigate = useNavigate();
  const tenants = useTenants();
  const { error, busy, run } = useAction();

  const initialStart = tenancy?.startDate ?? todayLocal();
  const initialPeriod = tenancy?.periodMonths ?? 3;
  const [tenantId, setTenantId] = useState(tenancy?.tenantId ?? '');
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [rent, setRent] = useState(toMoneyField(tenancy?.rentAmount ?? unit.targetPrice));
  const [period, setPeriod] = useState(String(initialPeriod));
  const [start, setStart] = useState(initialStart);
  const [end, setEnd] = useState(tenancy?.endDate ?? endDateForPeriods(initialStart, initialPeriod, 1));
  const [deposit, setDeposit] = useState(toMoneyField(tenancy?.depositHeld));

  if (!tenants) return <p className="p-4 text-sm text-mu">Loading…</p>;
  const choosingNew = tenantId === NEW_TENANT || (tenants.length === 0 && !tenancy);
  const sorted = [...tenants].sort((a, b) => a.name.localeCompare(b.name));
  const tenantItems = [
    ...sorted.map((t) => ({ label: t.name, value: t.id })),
    { label: '+ New tenant', value: NEW_TENANT },
  ];
  const months = Number(period);
  const validMonths = Number.isInteger(months) && months >= 1;

  /** Set the end date to run for a whole number of rent periods from the start. */
  function setTerm(periods: number) {
    if (validMonths && start) setEnd(endDateForPeriods(start, months, periods));
  }

  function changeStart(value: string) {
    setStart(value);
    // Keep the same number of periods when the start moves, so the term does not shrink or grow.
    if (value && validMonths && start && end) {
      try {
        const periods = Math.max(1, Math.round((daysBetween(start, end) + 1) / (months * 30.4375)));
        setEnd(endDateForPeriods(value, months, periods));
      } catch {
        /* partial date */
      }
    }
  }

  const schedule = preview(start, end, period, rent);
  const pastLease = end && daysBetween(lease.endDate, end) > 0;

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!choosingNew && !tenantId) return;
    const saved = await run(async () => {
      let chosen = tenantId;
      if (choosingNew) chosen = (await actions.saveTenant({ name: newName, phone: newPhone })).id;
      const input = {
        unitId: unit.id,
        tenantId: chosen,
        rentAmount: parseMoneyField(rent) ?? 0,
        periodMonths: months,
        startDate: start,
        endDate: end,
        depositHeld: parseMoneyField(deposit) ?? 0,
      };
      return tenancy ? actions.updateTenancy(tenancy.id, input) : actions.startTenancy(input);
    });
    if (saved) void navigate({ to: '/units/$unitId', params: { unitId: unit.id } });
  }

  const periodChip = 'min-h-10 cursor-pointer rounded-full border border-ln bg-transparent px-4 text-[13px] font-semibold text-mu transition-colors hover:border-[#4b473d] hover:text-tx disabled:opacity-50';

  return (
    <Card className="p-6">
      <form className="flex flex-col gap-3.5" onSubmit={submit}>
        <div className={FIELD}>
          <Label htmlFor="tenancy-tenant">Tenant</Label>
          {tenants.length > 0 && (
            <Select
              value={choosingNew ? NEW_TENANT : tenantId || null}
              onValueChange={(value) => { if (value) setTenantId(value); }}
              items={tenantItems}
            >
              <SelectTrigger id="tenancy-tenant">
                <SelectValue placeholder="Choose a tenant…" />
              </SelectTrigger>
              <SelectContent>
                {tenantItems.map((option) => (
                  <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>
        {choosingNew && (
          <div className="flex flex-col gap-3 rounded-[20px] border border-dashed border-ln bg-s2 p-4">
            <div className={FIELD}>
              <Label htmlFor="tenancy-new-name">New tenant's name</Label>
              <Input id="tenancy-new-name" value={newName} onChange={(e) => setNewName(e.target.value)} required />
            </div>
            <div className={FIELD}>
              <Label htmlFor="tenancy-new-phone">Phone</Label>
              <Input
                id="tenancy-new-phone"
                value={newPhone}
                onChange={(e) => setNewPhone(e.target.value)}
                inputMode="tel"
                placeholder="Optional"
              />
            </div>
          </div>
        )}

        <div className={FIELD}>
          <Label htmlFor="tenancy-rent">Rent each period (GHS)</Label>
          <Input
            id="tenancy-rent"
            value={rent}
            onChange={(e) => setRent(e.target.value)}
            inputMode="decimal"
            placeholder="e.g. 1500"
            required
          />
          {unit.targetPrice ? (
            <span className="text-xs font-normal text-mu">Asking rent for this room is {money(unit.targetPrice)}.</span>
          ) : null}
        </div>

        <div className={FIELD}>
          <Label htmlFor="tenancy-period">Rent period (months)</Label>
          <Input
            id="tenancy-period"
            type="number"
            min={1}
            max={120}
            value={period}
            onChange={(e) => setPeriod(e.target.value)}
            required
          />
          <span className="text-xs font-normal text-mu">How often the tenant pays: 2, 3, 6 months or any length you agree.</span>
          <QuickPick options={[1, 2, 3, 6, 12]} value={period} onPick={setPeriod} unit="mo" />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className={FIELD}>
            <Label htmlFor="tenancy-start">Moves in</Label>
            <Input id="tenancy-start" type="date" value={start} onChange={(e) => changeStart(e.target.value)} required />
          </div>
          <div className={FIELD}>
            <Label htmlFor="tenancy-end">Agreement ends</Label>
            <Input
              id="tenancy-end"
              type="date"
              value={end}
              min={start}
              onChange={(e) => setEnd(e.target.value)}
              required
            />
          </div>
        </div>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Length of stay">
          {[1, 2, 3, 4].map((n) => (
            <button type="button" key={n} className={periodChip} onClick={() => setTerm(n)} disabled={!validMonths}>
              {n} {n === 1 ? 'period' : 'periods'}
            </button>
          ))}
        </div>

        {pastLease && (
          <p className="text-[13px] text-[#ffcb5c]">
            This runs past your lease, which ends {fmtDate(lease.endDate)}. You can still save it, but you will need to renew with the landlord.
          </p>
        )}

        <div className={FIELD}>
          <Label htmlFor="tenancy-deposit">Deposit held (GHS)</Label>
          <Input
            id="tenancy-deposit"
            value={deposit}
            onChange={(e) => setDeposit(e.target.value)}
            inputMode="decimal"
            placeholder="0"
          />
        </div>

        {schedule && schedule.length > 0 && (
          <div className="flex flex-wrap gap-3">
            <div className="text-[13px]">
              <strong>{schedule.length === 1 ? '1 payment' : `${schedule.length} payments`} expected</strong> ({periodLabel(months)} each):
            </div>
            <ul className="m-0 list-disc pl-5 text-[13px]">
              {schedule.map((entry) => (
                <li key={entry.dueDate}>
                  {fmtDate(entry.dueDate)}: {money(entry.amountDue)}
                </li>
              ))}
            </ul>
          </div>
        )}

        <FormError message={error} />
        <Button type="submit" variant="gold" size="lg" disabled={busy}>
          {tenancy ? 'Save tenancy' : 'Start tenancy'}
        </Button>
      </form>
    </Card>
  );
}

function useUnitContext(unitId: string | undefined) {
  const units = useUnits();
  const leases = useLeases();
  if (!units || !leases) return undefined;
  const unit = units.find((u) => u.id === unitId);
  const lease = unit && leases.find((l) => l.id === unit.leaseId);
  return { unit, lease };
}

export function NewTenancy() {
  const { unitId } = useParams({ strict: false }) as { unitId: string };
  const ctx = useUnitContext(unitId);
  if (!ctx) return <p className="p-4 text-sm text-mu">Loading…</p>;
  return (
    <div className="flex flex-col gap-11 font-sans text-tx max-[900px]:gap-[26px]">
      <PageHeader
        back={<BackLink to="/units/$unitId" params={{ unitId }}>{ctx.unit?.name ?? 'Room'}</BackLink>}
        title="Start a tenancy"
        subtitle={ctx.unit?.name}
      />
      {ctx.unit && ctx.lease ? <TenancyFormBody unit={ctx.unit} lease={ctx.lease} /> : <p className="text-mu">This room no longer exists.</p>}
    </div>
  );
}

export function EditTenancy() {
  const { tenancyId } = useParams({ strict: false }) as { tenancyId: string };
  const tenancies = useTenancies();
  const tenancy = tenancies?.find((t) => t.id === tenancyId);
  const ctx = useUnitContext(tenancy?.unitId);
  if (!tenancies || !ctx) return <p className="p-4 text-sm text-mu">Loading…</p>;
  return (
    <div className="flex flex-col gap-11 font-sans text-tx max-[900px]:gap-[26px]">
      <PageHeader
        back={tenancy ? <BackLink to="/units/$unitId" params={{ unitId: tenancy.unitId }}>{ctx.unit?.name ?? 'Room'}</BackLink> : undefined}
        title="Edit tenancy"
        subtitle={ctx.unit?.name}
      />
      {tenancy && ctx.unit && ctx.lease ? <TenancyFormBody unit={ctx.unit} lease={ctx.lease} tenancy={tenancy} /> : <p className="text-mu">This tenancy no longer exists.</p>}
    </div>
  );
}
