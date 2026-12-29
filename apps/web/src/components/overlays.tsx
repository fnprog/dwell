import { createContext, useCallback, useContext, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { todayLocal } from '@subrent/shared';
import { Building2, ChevronLeft, CreditCard, DoorOpen, FileText, UserPlus, Wrench } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button, buttonVariants } from '@/components/ui/button';
import { DatePicker } from '@/components/ui/date-picker';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectGroup, SelectGroupLabel, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { cedi, fmtDate, leaseLabel, parseMoneyField, periodLabel, toMoneyField } from '../data/format';
import { useDwellData } from '../data/derive';
import { actions } from '../sync';
import { FormError, useAction } from './ui';
import { SiteCoordinates } from './SiteCoordinates';

export type AddKind = 'menu' | 'payment' | 'expense' | 'tenant' | 'site' | 'room' | 'issue' | null;

export interface OverlayApi {
  add: AddKind;
  openAdd: (kind?: AddKind) => void;
  closeAdd: () => void;
  toast: string | null;
  showToast: (message: string) => void;
}

const OverlayContext = createContext<OverlayApi | null>(null);

export function useOverlay(): OverlayApi {
  const value = useContext(OverlayContext);
  if (!value) throw new Error('useOverlay must be used inside OverlayProvider');
  return value;
}

export function OverlayProvider({ children }: { children: ReactNode }) {
  const [add, setAdd] = useState<AddKind>(null);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => setToast((current) => (current === message ? null : current)), 4200);
  }, []);

  const api = useMemo<OverlayApi>(
    () => ({
      add,
      openAdd: (kind = 'menu' as AddKind) => setAdd(kind),
      closeAdd: () => setAdd(null),
      toast,
      showToast,
    }),
    [add, toast, showToast],
  );

  return (
    <OverlayContext.Provider value={api}>
      {children}
      <AddLayer />
      {toast && (
        <div
          className="fixed bottom-8 left-1/2 z-[95] flex -translate-x-1/2 animate-inv-fade items-center gap-3 rounded-full bg-mint px-[22px] py-3.5 font-bold text-[#0e2a1f] shadow-[0_18px_40px_rgba(0,0,0,0.5)]"
          role="status"
        >
          <span>{toast}</span>
          <a href="/money" className="underline">See it</a>
        </div>
      )}
    </OverlayContext.Provider>
  );
}

const FIELD = 'flex flex-col gap-2.5 text-[13px] font-bold';
const LIGHT_INPUT =
  'h-[52px] rounded-2xl border-ln bg-s2 px-4 text-[17px] text-tx placeholder:text-[#7d786b] focus-visible:border-gold';
const LIGHT_SELECT =
  'h-[52px] rounded-2xl border-ln bg-s2 px-4 text-[17px] text-tx hover:border-[#4b473d] focus-visible:border-gold';
const ACTIONS = 'mt-auto flex flex-col gap-2.5 min-[901px]:flex-row min-[901px]:justify-end';
const ACTION_BTN = 'min-h-14 min-[901px]:min-h-12 min-[901px]:min-w-[130px]';

function choiceClass(active: boolean): string {
  return cn(
    'min-h-11 rounded-full border border-ln bg-transparent px-4 text-sm font-semibold text-mu transition-colors hover:border-[#4b473d] hover:text-tx',
    active && 'border-[#4b473d] bg-s3 text-tx hover:text-tx',
  );
}

function AddLayer() {
  const { add, closeAdd, openAdd, showToast } = useOverlay();
  if (!add) return null;

  const done = (message: string) => {
    showToast(message);
    closeAdd();
  };
  const titles: Record<Exclude<AddKind, null>, string> = {
    menu: 'Add something',
    payment: 'Log a payment',
    expense: 'Add an expense',
    tenant: 'Add a tenant',
    site: 'Add a site',
    room: 'Add a room',
    issue: 'Report an issue',
  };

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) closeAdd();
      }}
    >
      <DialogContent>
        <div className={cn('flex items-start justify-between gap-3', add !== 'menu' && 'max-[900px]:hidden')}>
          {add !== 'menu' ? (
            <Button
              variant="outline"
              size="sm"
              onClick={() => openAdd('menu')}
              className="min-h-10"
            >
              <ChevronLeft className="size-4" strokeWidth={1.8} />
              Back
            </Button>
          ) : (
            <div>
              <DialogTitle>Add something</DialogTitle>
              <DialogDescription>What changed?</DialogDescription>
            </div>
          )}
          <DialogClose aria-label="Close" />
        </div>
        {add !== 'menu' && <DialogTitle className="sr-only">{titles[add]}</DialogTitle>}

        {add === 'menu' && <AddMenu onPick={openAdd} />}
        {add === 'payment' && <PaymentSheet onDone={done} />}
        {add === 'expense' && <ExpenseSheet onDone={done} />}
        {add === 'tenant' && <TenantSheet onDone={done} />}
        {add === 'site' && <SiteSheet onDone={done} />}
        {add === 'room' && <RoomSheet onDone={done} />}
        {add === 'issue' && <IssueSheet onDone={done} />}
      </DialogContent>
    </Dialog>
  );
}

function AddMenu({ onPick }: { onPick: (kind: AddKind) => void }) {
  const options: {
    kind: Exclude<AddKind, null | 'menu'>;
    label: string;
    sub: string;
    icon: typeof CreditCard;
    tone: string;
  }[] = [
    { kind: 'payment', label: 'Log a payment', sub: 'Rent in, deposit, or a refund', icon: CreditCard, tone: 'bg-gold' },
    { kind: 'expense', label: 'Add an expense', sub: 'Repairs, furniture, utilities', icon: FileText, tone: 'bg-coral' },
    { kind: 'tenant', label: 'Add a tenant', sub: 'Someone new to put in a room', icon: UserPlus, tone: 'bg-mint' },
    { kind: 'room', label: 'Add a room', sub: 'A room you sublet', icon: DoorOpen, tone: 'bg-sky' },
    { kind: 'site', label: 'Add a site', sub: 'A house, hostel, or block', icon: Building2, tone: 'bg-gold' },
    { kind: 'issue', label: 'Report an issue', sub: 'Something broken or worn', icon: Wrench, tone: 'bg-coral' },
  ];
  return (
    <>
      <div className="flex flex-col gap-2.5">
        {options.map((option) => {
          const OptionIcon = option.icon;
          return (
            <button
              key={option.kind}
              type="button"
              className="flex min-h-[72px] w-full cursor-pointer items-center gap-3.5 rounded-[24px] border border-ln bg-s2 px-4 py-3 text-left text-tx transition-[transform,background-color] hover:bg-s3 active:scale-[0.985]"
              onClick={() => onPick(option.kind)}
            >
              <span className={cn('flex size-[52px] shrink-0 items-center justify-center rounded-[18px] text-ink', option.tone)}>
                <OptionIcon className="size-6" strokeWidth={1.8} />
              </span>
              <span className="flex flex-1 flex-col">
                <b className="font-bold">{option.label}</b>
                <span className="text-[13px] text-mu">{option.sub}</span>
              </span>
              <ChevronLeft className="size-[18px] rotate-180 text-mu" strokeWidth={1.8} />
            </button>
          );
        })}
      </div>
      <div className={ACTIONS}>
        <Button variant="outline" className={cn(ACTION_BTN, 'min-[901px]:mr-auto')} onClick={() => onPick(null)}>
          Cancel
        </Button>
      </div>
    </>
  );
}

function PaymentSheet({ onDone }: { onDone: (message: string) => void }) {
  const data = useDwellData();
  const { error, busy, run } = useAction();
  const occupied = data?.rooms.filter((room) => room.current) ?? [];
  const [roomId, setRoomId] = useState(occupied[0]?.unit.id ?? '');
  const room = occupied.find((r) => r.unit.id === roomId) ?? occupied[0];
  const nextEntry = data?.entries
    .filter((entry) => entry.tenancyId === room?.current?.id && entry.dueDate <= (data?.today ?? todayLocal()))
    .sort((a, b) => b.dueDate.localeCompare(a.dueDate))[0];
  const [amount, setAmount] = useState(toMoneyField(nextEntry?.amountDue ?? room?.current?.rentAmount ?? 0));
  const [method, setMethod] = useState<'momo' | 'cash' | 'bank'>('momo');
  const [paidOn, setPaidOn] = useState(todayLocal());
  const [note, setNote] = useState('');

  async function submit(event: FormEvent) {
    event.preventDefault();
    const saved = await run(() =>
      actions.logPayment({
        amount: parseMoneyField(amount) ?? 0,
        paidOn,
        method,
        scheduleEntryId: nextEntry?.id ?? null,
        note,
      }),
    );
    if (saved) onDone(`${cedi(saved.amount)} logged`);
  }

  if (!data) {
    return <p className="text-mu">Loading your rooms…</p>;
  }
  if (occupied.length === 0) {
    return (
      <>
        <p className="text-mu">No tenant is in a room yet. Add a tenant and start a tenancy first.</p>
        <div className={ACTIONS}>
          <Button variant="outline" className={ACTION_BTN} onClick={() => onDone('Nothing logged')}>Close</Button>
        </div>
      </>
    );
  }

  const roomItems = occupied.map((r) => ({ label: `${r.tenantName} · ${r.unit.name} · ${r.site.name}`, value: r.unit.id }));

  return (
    <form className="flex flex-1 flex-col gap-4" onSubmit={submit}>
      <div className="flex items-center gap-3 rounded-[20px] border border-ln bg-s2 px-3.5 py-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-gold font-display font-extrabold text-ink">
          {room?.tenantName.slice(0, 1)}
        </span>
        <span className="flex flex-1 flex-col">
          <b>{room?.tenantName}</b>
          <span className="text-[13px] text-mu">
            {room?.unit.name} · {room?.site.name}
            {nextEntry ? ` · due ${nextEntry.dueDate}` : ''}
          </span>
        </span>
      </div>
      {occupied.length > 1 && (
        <div className={FIELD}>
          <Label htmlFor="payment-room">Who paid?</Label>
          <Select
            value={roomId}
            onValueChange={(value) => {
              if (!value) return;
              const next = occupied.find((r) => r.unit.id === value);
              setRoomId(value);
              setAmount(toMoneyField(next?.current?.rentAmount ?? 0));
            }}
            items={roomItems}
          >
            <SelectTrigger id="payment-room" className={LIGHT_SELECT}><SelectValue /></SelectTrigger>
            <SelectContent>
              {roomItems.map((option) => (
                <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}
      <div className={FIELD}>
        <Label htmlFor="payment-amount">Amount (GHS)</Label>
        <Input
          id="payment-amount"
          className={LIGHT_INPUT}
          value={amount}
          onChange={(event) => setAmount(event.target.value)}
          inputMode="decimal"
          required
        />
      </div>
      <div className="flex flex-col gap-2 font-bold">
        <span>How did it come in?</span>
        <div className="flex flex-wrap gap-2">
          {(['momo', 'cash', 'bank'] as const).map((option) => (
            <button
              type="button"
              key={option}
              className={choiceClass(method === option)}
              onClick={() => setMethod(option)}
            >
              {option === 'momo' ? 'MoMo' : option === 'cash' ? 'Cash' : 'Bank'}
            </button>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className={FIELD}>
          <Label htmlFor="payment-date">Date</Label>
          <DatePicker id="payment-date" value={paidOn} onChange={setPaidOn} />
        </div>
        <div className={FIELD}>
          <Label htmlFor="payment-note">Note</Label>
          <Input
            id="payment-note"
            className={LIGHT_INPUT}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder="Optional"
          />
        </div>
      </div>
      <FormError message={error} />
      <div className={ACTIONS}>
        <Button type="submit" variant="gold" className={ACTION_BTN} disabled={busy}>
          {busy ? 'Saving…' : 'Log payment'}
        </Button>
      </div>
    </form>
  );
}

function ExpenseSheet({ onDone }: { onDone: (message: string) => void }) {
  const data = useDwellData();
  const { error, busy, run } = useAction();
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState<'maintenance' | 'repair' | 'cleaning' | 'furnishing' | 'other'>('repair');
  const [siteId, setSiteId] = useState(data?.sites[0]?.id ?? '');
  const [unitId, setUnitId] = useState('');
  const [vendor, setVendor] = useState('');
  const [spentOn, setSpentOn] = useState(todayLocal());
  const [note, setNote] = useState('');

  async function submit(event: FormEvent) {
    event.preventDefault();
    const saved = await run(() =>
      actions.addExpense({
        amount: parseMoneyField(amount) ?? 0,
        spentOn,
        category,
        siteId: unitId ? null : siteId || null,
        unitId: unitId || null,
        vendor,
        note,
      }),
    );
    if (saved) onDone(`${cedi(saved.amount)} expense saved`);
  }

  if (!data) return <p className="text-mu">Loading…</p>;

  const whereValue = unitId ? `room:${unitId}` : siteId ? `site:${siteId}` : '';
  const multiLeaseSites = new Set(
    (data.siteInfos ?? []).filter((info) => info.activeLeases.length > 1).map((info) => info.site.id),
  );
  const roomTag = (room: (typeof data.rooms)[number]) => {
    if (!room.lease || !multiLeaseSites.has(room.site.id)) return '';
    return ` · ${leaseLabel(room.lease, data.landlords.find((l) => l.id === room.lease.landlordId))}`;
  };
  const whereLabels: Record<string, string> = {};
  for (const site of data.sites) whereLabels[`site:${site.id}`] = `${site.name} · shared`;
  for (const room of data.rooms) whereLabels[`room:${room.unit.id}`] = `${room.unit.name} · ${room.site.name}${roomTag(room)}`;

  return (
    <form className="flex flex-1 flex-col gap-4" onSubmit={submit}>
      <div className={FIELD}>
        <Label htmlFor="expense-amount">Amount (GHS)</Label>
        <Input
          id="expense-amount"
          className={LIGHT_INPUT}
          value={amount}
          onChange={(event) => setAmount(event.target.value)}
          inputMode="decimal"
          placeholder="0"
          required
        />
      </div>
      <div className="flex flex-col gap-2 font-bold">
        <span>What was it?</span>
        <div className="flex flex-wrap gap-2">
          {([
            ['repair', 'Repairs'],
            ['furnishing', 'Furniture'],
            ['other', 'Utilities'],
            ['cleaning', 'Cleaning'],
          ] as const).map(([value, label]) => (
            <button
              type="button"
              key={value}
              className={choiceClass(category === value)}
              onClick={() => setCategory(value)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <div className={FIELD}>
        <Label htmlFor="expense-where">Where?</Label>
        <Select
          value={whereValue || null}
          onValueChange={(value) => {
            if (!value) return;
            if (value.startsWith('room:')) {
              const nextUnitId = value.slice(5);
              const room = data.rooms.find((r) => r.unit.id === nextUnitId);
              setUnitId(nextUnitId);
              if (room) setSiteId(room.site.id);
            } else {
              setUnitId('');
              setSiteId(value.slice(5));
            }
          }}
        >
          <SelectTrigger id="expense-where" className={LIGHT_SELECT}>
            <SelectValue placeholder="Choose a site or room">
              {(value) => (typeof value === 'string' && value ? (whereLabels[value] ?? value) : 'Choose a site or room')}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            {data.sites.map((site) => (
              <SelectGroup key={site.id}>
                <SelectGroupLabel>{site.name}</SelectGroupLabel>
                <SelectItem value={`site:${site.id}`}>Whole site · shared</SelectItem>
                {data.rooms
                  .filter((room) => room.site.id === site.id)
                  .map((room) => (
                    <SelectItem key={room.unit.id} value={`room:${room.unit.id}`}>
                      {room.unit.name}{roomTag(room)}
                    </SelectItem>
                  ))}
              </SelectGroup>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className={FIELD}>
          <Label htmlFor="expense-date">Date</Label>
          <DatePicker id="expense-date" value={spentOn} onChange={setSpentOn} />
        </div>
        <div className={FIELD}>
          <Label htmlFor="expense-vendor">Paid to</Label>
          <Input
            id="expense-vendor"
            className={LIGHT_INPUT}
            value={vendor}
            onChange={(event) => setVendor(event.target.value)}
            placeholder="Optional"
          />
        </div>
      </div>
      <div className={FIELD}>
        <Label htmlFor="expense-note">Note</Label>
        <Input
          id="expense-note"
          className={LIGHT_INPUT}
          value={note}
          onChange={(event) => setNote(event.target.value)}
          placeholder="What was bought or fixed?"
        />
      </div>
      <FormError message={error} />
      <div className={ACTIONS}>
        <Button type="submit" variant="gold" className={ACTION_BTN} disabled={busy}>
          {busy ? 'Saving…' : 'Add expense'}
        </Button>
      </div>
    </form>
  );
}

function TenantSheet({ onDone }: { onDone: (message: string) => void }) {
  const { error, busy, run } = useAction();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [idDetails, setIdDetails] = useState('');
  const [guarantor, setGuarantor] = useState('');

  return (
    <form
      className="flex flex-1 flex-col gap-4"
      onSubmit={async (event) => {
        event.preventDefault();
        const saved = await run(() => actions.saveTenant({ name, phone, idDetails, guarantor }));
        if (saved) onDone(`${saved.name} added`);
      }}
    >
      <div className={FIELD}>
        <Label htmlFor="tenant-name">Full name</Label>
        <Input
          id="tenant-name"
          className={LIGHT_INPUT}
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="e.g. Ama Mensah"
          required
        />
      </div>
      <div className={FIELD}>
        <Label htmlFor="tenant-phone">Phone</Label>
        <Input
          id="tenant-phone"
          className={LIGHT_INPUT}
          value={phone}
          onChange={(event) => setPhone(event.target.value)}
          inputMode="tel"
          placeholder="024 000 0000"
        />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className={FIELD}>
          <Label htmlFor="tenant-id">ID details</Label>
          <Input
            id="tenant-id"
            className={LIGHT_INPUT}
            value={idDetails}
            onChange={(event) => setIdDetails(event.target.value)}
            placeholder="Ghana Card"
          />
        </div>
        <div className={FIELD}>
          <Label htmlFor="tenant-guarantor">Guarantor</Label>
          <Input
            id="tenant-guarantor"
            className={LIGHT_INPUT}
            value={guarantor}
            onChange={(event) => setGuarantor(event.target.value)}
            placeholder="Optional"
          />
        </div>
      </div>
      <FormError message={error} />
      <div className={ACTIONS}>
        <Button type="submit" variant="gold" className={ACTION_BTN} disabled={busy}>
          {busy ? 'Saving…' : 'Add tenant'}
        </Button>
      </div>
    </form>
  );
}

function SiteSheet({ onDone }: { onDone: (message: string) => void }) {
  const { error, busy, run } = useAction();
  const [name, setName] = useState('');
  const [type, setType] = useState<'house' | 'hostel' | 'block'>('house');
  const [address, setAddress] = useState('');
  const [lat, setLat] = useState('');
  const [lng, setLng] = useState('');
  const typeItems = [
    { label: 'House', value: 'house' },
    { label: 'Hostel', value: 'hostel' },
    { label: 'Apartment block', value: 'block' },
  ];

  return (
    <form
      className="flex flex-1 flex-col gap-4"
      onSubmit={async (event) => {
        event.preventDefault();
        const saved = await run(() => actions.saveSite({ name, type, address, lat, lng }));
        if (saved) onDone(`${saved.name} added`);
      }}
    >
      <div className={FIELD}>
        <Label htmlFor="sheet-site-name">Name</Label>
        <Input
          id="sheet-site-name"
          className={LIGHT_INPUT}
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="e.g. Osu hostel"
          required
        />
      </div>
      <div className={FIELD}>
        <Label htmlFor="sheet-site-type">Type</Label>
        <Select
          value={type}
          onValueChange={(value) => { if (value) setType(value as typeof type); }}
          items={typeItems}
        >
          <SelectTrigger id="sheet-site-type" className={LIGHT_SELECT}><SelectValue /></SelectTrigger>
          <SelectContent>
            {typeItems.map((option) => (
              <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className={FIELD}>
        <Label htmlFor="sheet-site-address">Address</Label>
        <Input
          id="sheet-site-address"
          className={LIGHT_INPUT}
          value={address}
          onChange={(event) => setAddress(event.target.value)}
          placeholder="e.g. 12 Palm Avenue, Osu, Accra"
        />
      </div>
      <SiteCoordinates address={address} lat={lat} lng={lng} onLatChange={setLat} onLngChange={setLng} compact />
      <FormError message={error} />
      <div className={ACTIONS}>
        <Button type="submit" variant="gold" className={ACTION_BTN} disabled={busy}>
          {busy ? 'Saving…' : 'Add site'}
        </Button>
      </div>
    </form>
  );
}

function RoomSheet({ onDone }: { onDone: (message: string) => void }) {
  const data = useDwellData();
  const { error, busy, run } = useAction();
  const [leaseId, setLeaseId] = useState(data?.leases[0]?.id ?? '');
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [weight, setWeight] = useState('1');

  async function submit(event: FormEvent) {
    event.preventDefault();
    const saved = await run(() =>
      actions.saveUnit(leaseId, {
        name,
        targetPrice: parseMoneyField(price),
        unfurnishedBaseline: null,
        allocationWeight: Number(weight),
      }),
    );
    if (saved) onDone(`${saved.name} added`);
  }

  if (!data) return <p className="text-mu">Loading…</p>;
  if (data.leases.length === 0) {
    return (
      <>
        <p className="text-mu">Add a site and lease before adding rooms.</p>
        <div className={ACTIONS}>
          <Button variant="outline" className={ACTION_BTN} onClick={() => onDone('Nothing added')}>Close</Button>
        </div>
      </>
    );
  }

  return (
    <form className="flex flex-1 flex-col gap-4" onSubmit={submit}>
      <div className={FIELD}>
        <span id="room-lease-label">Under which lease?</span>
        <div
          role="radiogroup"
          aria-labelledby="room-lease-label"
          className="flex max-h-[260px] flex-col gap-2 overflow-y-auto pr-0.5"
        >
          {data.leases.map((lease) => {
            const site = data.sites.find((s) => s.id === lease.siteId);
            const landlord = data.landlords.find((l) => l.id === lease.landlordId);
            const selected = leaseId === lease.id;
            return (
              <button
                key={lease.id}
                type="button"
                role="radio"
                aria-checked={selected}
                id={selected ? 'room-lease' : undefined}
                onClick={() => setLeaseId(lease.id)}
                className={cn(
                  'flex w-full cursor-pointer items-start justify-between gap-3 rounded-2xl border px-4 py-3 text-left transition-colors',
                  selected
                    ? 'border-[#4b473d] bg-s3 text-tx'
                    : 'border-ln bg-s2 text-tx hover:bg-s3',
                )}
              >
                <span className="flex min-w-0 flex-col gap-0.5">
                  <b className="text-[15px]">{site?.name ?? 'Site'}</b>
                  <span className={cn('text-[13px]', selected ? 'text-bone/70' : 'text-mu')}>
                    {leaseLabel(lease, landlord)} · ends {fmtDate(lease.endDate)}
                  </span>
                </span>
                <span className={cn('shrink-0 text-right text-[13px] font-semibold whitespace-nowrap', selected ? 'text-bone/80' : 'text-mu')}>
                  {cedi(lease.rentAmount)}
                  <span className="block font-normal">{periodLabel(lease.periodMonths)}</span>
                </span>
              </button>
            );
          })}
        </div>
      </div>
      <div className={FIELD}>
        <Label htmlFor="room-name">Room name</Label>
        <Input
          id="room-name"
          className={LIGHT_INPUT}
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="e.g. Room 35"
          required
        />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className={FIELD}>
          <Label htmlFor="room-price">Asking rent (GHS)</Label>
          <Input
            id="room-price"
            className={LIGHT_INPUT}
            value={price}
            onChange={(event) => setPrice(event.target.value)}
            inputMode="decimal"
            placeholder="Optional"
          />
        </div>
        <div className={FIELD}>
          <Label htmlFor="room-weight">Rent share</Label>
          <Input
            id="room-weight"
            type="number"
            min={1}
            className={LIGHT_INPUT}
            value={weight}
            onChange={(event) => setWeight(event.target.value)}
          />
        </div>
      </div>
      <FormError message={error} />
      <div className={ACTIONS}>
        <Button type="submit" variant="gold" className={ACTION_BTN} disabled={busy}>
          {busy ? 'Saving…' : 'Add room'}
        </Button>
      </div>
    </form>
  );
}

function IssueSheet({ onDone }: { onDone: (message: string) => void }) {
  const data = useDwellData();
  const { error, busy, run } = useAction();
  const [itemId, setItemId] = useState(data?.items[0]?.id ?? '');
  const [description, setDescription] = useState('');
  const [cost, setCost] = useState('0');
  const [fixedBy, setFixedBy] = useState('');

  async function submit(event: FormEvent) {
    event.preventDefault();
    const saved = await run(() =>
      actions.addRepair({
        itemId,
        repairedOn: todayLocal(),
        cost: parseMoneyField(cost) ?? 0,
        description,
        fixedBy,
      }),
    );
    if (saved) onDone('Issue logged');
  }

  if (!data) return <p className="text-mu">Loading…</p>;
  if (data.items.length === 0) {
    return (
      <>
        <p className="text-mu">
          Issues are logged against a piece of inventory. Add an item to a room first, then report what went wrong.
        </p>
        <div className={ACTIONS}>
          <a className={cn(buttonVariants({ variant: 'gold' }), 'min-h-14 min-[901px]:min-h-12 min-[901px]:min-w-[130px]')} href="/inventory">
            Open inventory
          </a>
          <Button variant="outline" className={ACTION_BTN} onClick={() => onDone('Nothing logged')}>Close</Button>
        </div>
      </>
    );
  }

  const itemItems = data.items.map((item) => {
    const room = data.rooms.find((r) => r.unit.id === item.unitId);
    return { label: `${item.name} · ${room?.unit.name ?? 'Room'}`, value: item.id };
  });

  return (
    <form className="flex flex-1 flex-col gap-4" onSubmit={submit}>
      <div className={FIELD}>
        <Label htmlFor="issue-item">What is it?</Label>
        <Select value={itemId} onValueChange={(value) => { if (value) setItemId(value); }} items={itemItems}>
          <SelectTrigger id="issue-item" className={LIGHT_SELECT}><SelectValue /></SelectTrigger>
          <SelectContent>
            {itemItems.map((option) => (
              <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className={FIELD}>
        <Label htmlFor="issue-description">What happened?</Label>
        <Textarea
          id="issue-description"
          className="min-h-[110px] rounded-2xl border-ln bg-s2 px-4 py-3 text-[15px] text-tx placeholder:text-[#7d786b] focus-visible:border-gold"
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          placeholder="e.g. The shower head is leaking"
        />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className={FIELD}>
          <Label htmlFor="issue-cost">Cost (GHS)</Label>
          <Input
            id="issue-cost"
            className={LIGHT_INPUT}
            value={cost}
            onChange={(event) => setCost(event.target.value)}
            inputMode="decimal"
          />
        </div>
        <div className={FIELD}>
          <Label htmlFor="issue-fixed-by">Fixed by</Label>
          <Input
            id="issue-fixed-by"
            className={LIGHT_INPUT}
            value={fixedBy}
            onChange={(event) => setFixedBy(event.target.value)}
            placeholder="Optional"
          />
        </div>
      </div>
      <FormError message={error} />
      <div className={ACTIONS}>
        <Button type="submit" variant="gold" className={ACTION_BTN} disabled={busy}>
          {busy ? 'Saving…' : 'Log issue'}
        </Button>
      </div>
    </form>
  );
}
