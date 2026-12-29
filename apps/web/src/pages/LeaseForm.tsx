import { useNavigate, useParams } from '@tanstack/react-router';
import { addDays, addMonths, generateSchedule, type ScheduleEntryDraft } from '@subrent/shared';
import { useState, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { BackLink, FormError, PageHeader, QuickPick, useAction } from '../components/ui';
import { fmtDate, money, parseMoneyField, periodLabel, toMoneyField } from '../data/format';
import { useLandlords, useLeases, useSites } from '../data/hooks';
import type { Lease } from '../data/types';
import { actions } from '../sync';

const NEW_LANDLORD = '__new__';
const FIELD = 'flex flex-col gap-2.5 text-[13px] font-bold';

function previewSchedule(startDate: string, endDate: string, periodMonths: string, rent: string): ScheduleEntryDraft[] | null {
  try {
    const amount = parseMoneyField(rent);
    const months = Number(periodMonths);
    if (!amount || !Number.isInteger(months) || months < 1) return null;
    return generateSchedule({ startDate, endDate, periodMonths: months, amount });
  } catch {
    return null;
  }
}

function LeaseFormBody(props: { siteId: string; lease?: Lease; onCancel?: () => void }) {
  const { siteId, lease, onCancel } = props;
  const navigate = useNavigate();
  const landlords = useLandlords();
  const leases = useLeases();
  const { error, busy, run } = useAction();

  const [name, setName] = useState(lease?.name ?? '');
  const [landlordId, setLandlordId] = useState(lease?.landlordId ?? '');
  const [newLandlord, setNewLandlord] = useState('');
  const [newLandlordPhone, setNewLandlordPhone] = useState('');
  const [rent, setRent] = useState(toMoneyField(lease?.rentAmount));
  const [period, setPeriod] = useState(String(lease?.periodMonths ?? 12));
  const [startDate, setStartDate] = useState(lease?.startDate ?? '');
  const [endDate, setEndDate] = useState(lease?.endDate ?? '');
  const [endTouched, setEndTouched] = useState(Boolean(lease));
  const [advance, setAdvance] = useState(toMoneyField(lease?.advancePaid));
  const [deposit, setDeposit] = useState(toMoneyField(lease?.depositPaid));
  const [notes, setNotes] = useState(lease?.notes ?? '');

  if (!landlords || !leases) return <p className="p-4 text-sm text-mu">Loading…</p>;
  const choosingNew = landlordId === NEW_LANDLORD || (landlords.length === 0 && !lease);
  const nameClash =
    !choosingNew &&
    Boolean(landlords.find((l) => l.id === landlordId)) &&
    leases.some((item) => item.siteId === siteId && item.landlordId === landlordId && item.id !== lease?.id);
  const sortedLandlords = [...landlords].sort((a, b) => a.name.localeCompare(b.name));
  const landlordItems = [
    ...sortedLandlords.map((l) => ({ label: l.name, value: l.id })),
    { label: '+ New landlord', value: NEW_LANDLORD },
  ];

  function changeStart(value: string) {
    setStartDate(value);
    // Until the end date is set by hand, assume a one-year lease.
    if (!endTouched && value) {
      try {
        setEndDate(addDays(addMonths(value, 12), -1));
      } catch {
        /* partial date while typing */
      }
    }
  }

  const schedule = startDate && endDate ? previewSchedule(startDate, endDate, period, rent) : null;

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!choosingNew && !landlordId) return;
    const saved = await run(async () => {
      let chosenLandlord = landlordId;
      if (choosingNew) {
        const created = await actions.saveLandlord({ name: newLandlord, phone: newLandlordPhone });
        chosenLandlord = created.id;
      }
      const rentAmount = parseMoneyField(rent);
      return actions.saveLease(
        {
          siteId,
          landlordId: chosenLandlord,
          name,
          rentAmount: rentAmount ?? 0,
          periodMonths: Number(period),
          startDate,
          endDate,
          advancePaid: parseMoneyField(advance) ?? 0,
          depositPaid: parseMoneyField(deposit) ?? 0,
          notes,
        },
        lease?.id,
      );
    });
    if (saved) void navigate({ to: '/leases/$leaseId', params: { leaseId: saved.id } });
  }

  return (
    <form className="flex flex-1 flex-col gap-4" onSubmit={submit}>
        <div className={FIELD}>
          <Label htmlFor="lease-name">Lease name</Label>
          <Input
            id="lease-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Room 2, or Whole house"
            required={nameClash}
          />
          <span className="text-xs font-normal text-mu">
            {nameClash
              ? 'This landlord already has a lease on this site. Name this one so the two are easy to tell apart.'
              : 'Optional. Helps tell leases apart when the same landlord has several.'}
          </span>
        </div>
        <div className={FIELD}>
          <Label htmlFor="lease-landlord">Landlord</Label>
          {landlords.length > 0 && (
            <Select
              value={choosingNew ? NEW_LANDLORD : landlordId || null}
              onValueChange={(value) => { if (value) setLandlordId(value); }}
              items={landlordItems}
            >
              <SelectTrigger id="lease-landlord">
                <SelectValue placeholder="Choose a landlord…" />
              </SelectTrigger>
              <SelectContent>
                {landlordItems.map((option) => (
                  <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>
        {choosingNew && (
          <div className="flex flex-col gap-3 rounded-[20px] border border-dashed border-ln bg-s2 p-4">
            <div className={FIELD}>
              <Label htmlFor="lease-new-landlord">New landlord's name</Label>
              <Input id="lease-new-landlord" value={newLandlord} onChange={(e) => setNewLandlord(e.target.value)} required />
            </div>
            <div className={FIELD}>
              <Label htmlFor="lease-new-landlord-phone">Phone</Label>
              <Input
                id="lease-new-landlord-phone"
                value={newLandlordPhone}
                onChange={(e) => setNewLandlordPhone(e.target.value)}
                inputMode="tel"
                placeholder="Optional"
              />
            </div>
          </div>
        )}

        <div className={FIELD}>
          <Label htmlFor="lease-rent">Rent you pay each period (GHS)</Label>
          <Input
            id="lease-rent"
            value={rent}
            onChange={(e) => setRent(e.target.value)}
            inputMode="decimal"
            placeholder="e.g. 12000"
            required
          />
          <span className="text-xs font-normal text-mu">The amount for one rent period, not the whole lease.</span>
        </div>

        <div className={FIELD}>
          <Label htmlFor="lease-period">Rent period (months)</Label>
          <Input
            id="lease-period"
            type="number"
            min={1}
            max={120}
            value={period}
            onChange={(e) => setPeriod(e.target.value)}
            required
          />
          <QuickPick options={[1, 2, 3, 6, 12]} value={period} onPick={setPeriod} unit="mo" />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className={FIELD}>
            <Label htmlFor="lease-start">Lease starts</Label>
            <Input id="lease-start" type="date" value={startDate} onChange={(e) => changeStart(e.target.value)} required />
          </div>
          <div className={FIELD}>
            <Label htmlFor="lease-end">Lease ends</Label>
            <Input
              id="lease-end"
              type="date"
              value={endDate}
              onChange={(e) => {
                setEndTouched(true);
                setEndDate(e.target.value);
              }}
              required
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className={FIELD}>
            <Label htmlFor="lease-advance">Advance paid (GHS)</Label>
            <Input
              id="lease-advance"
              value={advance}
              onChange={(e) => setAdvance(e.target.value)}
              inputMode="decimal"
              placeholder="0"
            />
            <span className="text-xs font-normal text-mu">Rent paid upfront.</span>
          </div>
          <div className={FIELD}>
            <Label htmlFor="lease-deposit">Deposit paid (GHS)</Label>
            <Input
              id="lease-deposit"
              value={deposit}
              onChange={(e) => setDeposit(e.target.value)}
              inputMode="decimal"
              placeholder="0"
            />
          </div>
        </div>

        <div className={FIELD}>
          <Label htmlFor="lease-notes">Notes</Label>
          <Input id="lease-notes" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Optional" />
        </div>

        {schedule && schedule.length > 0 && (
          <div className="flex flex-wrap gap-3">
            <div className="text-[13px]">
              <strong>
                You will owe {schedule.length === 1 ? '1 payment' : `${schedule.length} payments`}
              </strong>{' '}
              ({periodLabel(Number(period))} each):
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
        <div className="mt-auto flex flex-col gap-2.5 min-[901px]:flex-row min-[901px]:justify-end">
          {onCancel && (
            <Button
              type="button"
              variant="outline"
              className="min-h-14 min-[901px]:min-h-12 min-[901px]:min-w-[130px]"
              onClick={onCancel}
            >
              Cancel
            </Button>
          )}
          <Button
            type="submit"
            variant="gold"
            className="min-h-14 min-[901px]:min-h-12 min-[901px]:min-w-[130px]"
            disabled={busy}
          >
            {lease ? 'Save lease' : 'Add lease'}
          </Button>
        </div>
      </form>
  );
}

export function LeaseDialog({ siteId, lease, onClose }: { siteId: string; lease?: Lease; onClose: () => void }) {
  const sites = useSites();
  const site = sites?.find((s) => s.id === siteId);
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent tone="dark">
        <div className="flex items-start justify-between gap-3">
          <div>
            <DialogTitle>{lease ? 'Edit lease' : 'New lease'}</DialogTitle>
            <DialogDescription className="text-mu">{site?.name ?? 'Site'}</DialogDescription>
          </div>
          <DialogClose
            aria-label="Close"
            className="border-ln bg-transparent text-tx hover:border-[#4b473d] hover:bg-s2"
          />
        </div>
        <LeaseFormBody siteId={siteId} lease={lease} onCancel={onClose} />
      </DialogContent>
    </Dialog>
  );
}

export function NewLease() {
  const { siteId } = useParams({ strict: false }) as { siteId: string };
  const sites = useSites();
  if (!sites) return <p className="p-4 text-sm text-mu">Loading…</p>;
  const site = sites.find((s) => s.id === siteId);
  return (
    <div className="flex flex-col gap-11 font-sans text-tx max-[900px]:gap-[26px]">
      <PageHeader back={<BackLink to="/sites/$siteId" params={{ siteId }}>{site?.name ?? 'Site'}</BackLink>} title="New lease" subtitle={site?.name} />
      {site ? <Card className="p-6"><LeaseFormBody siteId={siteId} /></Card> : <p className="text-mu">This site no longer exists.</p>}
    </div>
  );
}

export function EditLease() {
  const { leaseId } = useParams({ strict: false }) as { leaseId: string };
  const leases = useLeases();
  if (!leases) return <p className="p-4 text-sm text-mu">Loading…</p>;
  const lease = leases.find((l) => l.id === leaseId);
  return (
    <div className="flex flex-col gap-11 font-sans text-tx max-[900px]:gap-[26px]">
      <PageHeader back={<BackLink to="/leases/$leaseId" params={{ leaseId }}>Lease</BackLink>} title="Edit lease" />
      {lease ? <Card className="p-6"><LeaseFormBody siteId={lease.siteId} lease={lease} /></Card> : <p className="text-mu">This lease no longer exists.</p>}
    </div>
  );
}
