import { Link, useNavigate, useParams } from '@tanstack/react-router';
import { useMemo, useState } from 'react';
import { ChevronRight, Phone, Plus, Search, Users } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import { BackLink, Empty, FormError, PageHeader, confirmDelete, useAction } from '../components/ui';
import { useOverlay } from '../components/overlays';
import { cedi, fmtDate, initials, leaseLabel, monthly, periodLabel, plural } from '../data/format';
import { useDwellData } from '../data/derive';
import { useTenants } from '../data/hooks';
import { isUnsynced } from '../data/types';
import { actions } from '../sync';

const FIELD = 'flex flex-col gap-1.5 text-[13px] font-bold';
const PERSON_CARD =
  'grid grid-cols-[64px_minmax(160px,1.5fr)_minmax(140px,1fr)_minmax(110px,0.7fr)_auto] items-center gap-4 border-t border-ln px-[22px] py-4 transition-colors first:border-t-0 hover:bg-s2 max-[900px]:grid-cols-[52px_minmax(0,1fr)_auto] max-[900px]:gap-3 max-[900px]:px-4 max-[900px]:py-3.5';
const SECTION_HEAD = 'mb-4 flex items-baseline justify-between gap-3';
const SECTION_TITLE = 'font-display text-[30px] font-bold tracking-[-0.025em] max-[900px]:text-[25px]';

export function TenantsPage() {
  const data = useDwellData();
  const tenants = useTenants();
  const [query, setQuery] = useState('');
  const [tab, setTab] = useState<'tenants' | 'landlords'>('tenants');
  const { openAdd } = useOverlay();

  const people = useMemo(() => {
    if (!data) return [];
    return data.tenants
      .map((tenant) => {
        const room = data.rooms.find((r) => r.current?.tenantId === tenant.id) ?? null;
        return { tenant, room };
      })
      .sort((a, b) => {
        const weight = (value: typeof a) => (value.room ? 0 : 1);
        return weight(a) - weight(b) || a.tenant.name.localeCompare(b.tenant.name);
      });
  }, [data]);

  const filtered = people.filter(({ tenant }) => {
    const needle = query.trim().toLowerCase();
    return !needle || tenant.name.toLowerCase().includes(needle) || (tenant.phone ?? '').includes(needle);
  });

  const landlords = (data?.landlords ?? []).filter((landlord) => {
    const needle = query.trim().toLowerCase();
    return !needle || landlord.name.toLowerCase().includes(needle) || (landlord.phone ?? '').includes(needle);
  });

  if (!data || !tenants) return <p className="p-4 text-sm text-mu">Loading…</p>;
  const currentCount = people.filter((p) => p.room).length;
  const tabChip = (active: boolean) =>
    cn(
      'min-h-10 px-4 text-[13px] font-semibold',
      active ? 'border-[#4b473d] bg-s3 text-tx' : 'text-mu hover:border-[#4b473d] hover:text-tx',
    );

  return (
    <div className="flex flex-col gap-11 font-sans text-tx max-[900px]:gap-[26px]">
      <PageHeader
        title="People"
        subtitle={`${currentCount} in a room · ${plural(data.tenants.length - currentCount, 'person', 'people')} between stays`}
        action={
          <Button variant="gold" onClick={() => openAdd('tenant')}>
            <Users className="size-[18px]" strokeWidth={1.8} />
            Add a person
          </Button>
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3.5 max-[900px]:flex-col max-[900px]:items-stretch">
        <div className="relative w-[min(360px,100%)] max-[900px]:w-full">
          <Search className="pointer-events-none absolute top-1/2 left-4 size-[17px] -translate-y-1/2 text-mu" strokeWidth={1.8} />
          <Input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search by name or phone"
            aria-label="Search people"
            className="h-[46px] rounded-full border-ln bg-s2 pr-4 pl-11 text-sm font-medium text-tx placeholder:text-mu focus-visible:border-gold"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button className={tabChip(tab === 'tenants')} onClick={() => setTab('tenants')}>Tenants</Button>
          <Button className={tabChip(tab === 'landlords')} onClick={() => setTab('landlords')}>Landlords</Button>
        </div>
      </div>

      {tab === 'tenants' ? (
        filtered.length === 0 ? (
          <div className="flex flex-col items-center gap-3 rounded-[28px] border-[1.5px] border-dashed border-ln px-6 py-11 text-center text-mu">
            <Users className="size-[30px]" strokeWidth={1.8} />
            <b className="font-display text-[24px] text-tx">
              {data.tenants.length === 0 ? 'No tenants yet' : 'No one matches that'}
            </b>
            <span>{data.tenants.length === 0 ? 'Add the people who rent your rooms.' : 'Try another name or number.'}</span>
            {data.tenants.length === 0 && (
              <Button variant="gold" onClick={() => openAdd('tenant')}>Add a tenant</Button>
            )}
          </div>
        ) : (
          <section
            className="flex flex-col gap-0.5 overflow-hidden rounded-[28px] border border-ln bg-s1 max-[900px]:rounded-[26px]"
            aria-label="People"
          >
            {filtered.map(({ tenant, room }) => (
              <Link
                key={tenant.id}
                to="/tenants/$tenantId"
                params={{ tenantId: tenant.id }}
                className={PERSON_CARD}
              >
                <span className="flex size-[72px] shrink-0 items-center justify-center rounded-full bg-gold font-display text-[32px] font-extrabold text-ink max-[900px]:size-12 max-[900px]:text-xl">
                  {initials(tenant.name).slice(0, 1)}
                </span>
                <span className="flex min-w-0 flex-col gap-px max-[900px]:col-start-2 max-[900px]:row-start-1">
                  <span className="font-display text-[22px] leading-[1.15] font-extrabold">{tenant.name}</span>
                  <span className="text-[13px] text-mu">{tenant.phone ?? 'No phone saved'}</span>
                </span>
                <span className="flex min-w-0 flex-col gap-px max-[900px]:col-start-2 max-[900px]:row-start-2 max-[900px]:flex-row max-[900px]:items-baseline max-[900px]:gap-1.5">
                  {room ? (
                    <>
                      <b>{room.unit.name}</b>
                      <span className="text-[13px] text-mu">{room.site.name}</span>
                    </>
                  ) : (
                    <Badge className="self-start">Between stays</Badge>
                  )}
                </span>
                <span className="flex min-w-0 flex-col gap-px text-right max-[900px]:hidden">
                  {room ? (
                    <>
                      <b className="text-[17px] font-bold tabular-nums">{cedi(room.monthlyRent)}</b>
                      <span className="text-[13px] text-mu">a month</span>
                    </>
                  ) : (
                    <span className="text-[13px] text-mu">No room</span>
                  )}
                </span>
                <span className="flex items-center gap-2.5 justify-self-end max-[900px]:col-start-3 max-[900px]:row-span-2 max-[900px]:row-start-1 max-[900px]:self-center">
                  {isUnsynced(tenant) && <Badge tone="warn">Not synced</Badge>}
                  <ChevronRight className="size-[18px] text-mu" strokeWidth={1.8} />
                </span>
              </Link>
            ))}
          </section>
        )
      ) : landlords.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-[28px] border-[1.5px] border-dashed border-ln px-6 py-11 text-center text-mu">
          <b className="font-display text-[24px] text-tx">No landlords yet</b>
          <span>They appear when you add a lease.</span>
        </div>
      ) : (
        <section
          className="flex flex-col gap-0.5 overflow-hidden rounded-[28px] border border-ln bg-s1 max-[900px]:rounded-[26px]"
          aria-label="Landlords"
        >
          {landlords.map((landlord) => {
            const leases = data.leases
              .filter((lease) => lease.landlordId === landlord.id)
              .sort((a, b) => a.endDate.localeCompare(b.endDate));
            const monthlyTotal = leases.reduce((sum, lease) => sum + monthly(lease.rentAmount, lease.periodMonths), 0);
            const firstLease = leases[0];
            return (
              <div key={landlord.id} className={cn(PERSON_CARD, 'hover:bg-s2')}>
                <span className="flex size-[72px] shrink-0 items-center justify-center rounded-full bg-sky font-display text-[32px] font-extrabold text-ink max-[900px]:size-12 max-[900px]:text-xl">
                  {initials(landlord.name).slice(0, 1)}
                </span>
                <span className="flex min-w-0 flex-col gap-px max-[900px]:col-start-2 max-[900px]:row-start-1">
                  <span className="font-display text-[22px] leading-[1.15] font-extrabold">{landlord.name}</span>
                  <span className="text-[13px] text-mu">{landlord.phone ?? 'No phone saved'}</span>
                </span>
                <span className="flex min-w-0 flex-col gap-px max-[900px]:col-start-2 max-[900px]:row-start-2 max-[900px]:flex-row max-[900px]:items-baseline max-[900px]:gap-1.5">
                  <b>{plural(leases.length, 'lease')}</b>
                  <span className="text-[13px] text-mu">
                    {firstLease
                      ? leases.length === 1
                        ? `Ends ${fmtDate(firstLease.endDate)}`
                        : `Nearest ends ${fmtDate(firstLease.endDate)}`
                      : 'No lease'}
                  </span>
                </span>
                <span className="flex min-w-0 flex-col gap-px text-right max-[900px]:hidden">
                  <b className="text-[17px] font-bold tabular-nums">
                    {leases.length === 1 && firstLease
                      ? cedi(firstLease.rentAmount)
                      : leases.length > 1
                        ? cedi(monthlyTotal)
                        : '—'}
                  </b>
                  <span className="text-[13px] text-mu">
                    {leases.length === 1 && firstLease
                      ? `every ${periodLabel(firstLease.periodMonths)}`
                      : leases.length > 1
                        ? 'a month in total'
                        : ''}
                  </span>
                </span>
                <span className="flex max-w-[170px] flex-col items-end gap-1 justify-self-end max-[900px]:col-start-3 max-[900px]:row-span-2 max-[900px]:row-start-1 max-[900px]:self-center">
                  {leases.length === 1 && firstLease && (
                    <Link to="/leases/$leaseId" params={{ leaseId: firstLease.id }} aria-label={leaseLabel(firstLease, landlord)}>
                      <Badge tone="sky">{firstLease.name || 'Lease'}</Badge>
                    </Link>
                  )}
                  {leases.length > 1 &&
                    leases.map((lease) => (
                      <Link
                        key={lease.id}
                        to="/leases/$leaseId"
                        params={{ leaseId: lease.id }}
                        aria-label={leaseLabel(lease, landlord)}
                        className="max-w-full truncate rounded-full bg-sky px-2.5 py-1 text-[11px] font-semibold text-ink transition-opacity hover:opacity-80"
                      >
                        {lease.name || `Ends ${fmtDate(lease.endDate)}`}
                      </Link>
                    ))}
                </span>
              </div>
            );
          })}
        </section>
      )}
    </div>
  );
}

export function TenantDetail() {
  const { tenantId } = useParams({ strict: false }) as { tenantId: string };
  const navigate = useNavigate();
  const data = useDwellData();
  const [editing, setEditing] = useState(false);
  const { error, run } = useAction();

  if (!data) return <p className="p-4 text-sm text-mu">Loading…</p>;
  const tenant = data.tenants.find((t) => t.id === tenantId);
  if (!tenant) {
    return (
      <>
        <BackLink to="/tenants">People</BackLink>
        <Empty>This person no longer exists.</Empty>
      </>
    );
  }

  const mine = data.tenancies.filter((t) => t.tenantId === tenant.id).sort((a, b) => b.startDate.localeCompare(a.startDate));
  const current = mine.find((t) => data.rooms.some((r) => r.current?.id === t.id));
  const room = current ? data.rooms.find((r) => r.current?.id === current.id) : undefined;
  const due = current ? data.entries.filter((entry) => entry.tenancyId === current.id && entry.dueDate <= data.today && !data.payments.some((p) => p.scheduleEntryId === entry.id)) : [];
  const dueTotal = due.reduce((sum, entry) => sum + entry.amountDue, 0);
  const landlord = room ? data.landlords.find((l) => l.id === room.lease.landlordId) : undefined;

  return (
    <div className="flex flex-col gap-11 font-sans text-tx max-[900px]:gap-[26px]">
      <PageHeader
        back={<BackLink to="/tenants">People</BackLink>}
        title={tenant.name}
        subtitle={room ? `${room.unit.name} · ${room.site.name}` : 'Between stays'}
        action={
          <>
            {tenant.phone && (
              <>
                <a className={buttonVariants()} href={`tel:${tenant.phone}`}>
                  <Phone className="size-[17px]" strokeWidth={1.8} />
                  Call
                </a>
                <a
                  className={buttonVariants()}
                  href={`https://wa.me/${tenant.phone.replace(/\D/g, '')}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  WhatsApp
                </a>
              </>
            )}
            <Button onClick={() => setEditing((open) => !open)}>{editing ? 'Close' : 'Edit'}</Button>
          </>
        }
      />

      {editing && <TenantEdit tenant={tenant} onDone={() => setEditing(false)} />}

      <section className="grid grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)] gap-6 max-[900px]:grid-cols-1">
        <Card className="flex flex-wrap items-center gap-5 p-8">
          <span className="flex size-24 shrink-0 items-center justify-center rounded-full bg-gold font-display text-[42px] font-extrabold text-ink">
            {initials(tenant.name).slice(0, 1)}
          </span>
          <div className="flex min-w-0 flex-col gap-1">
            <span className="font-display text-[32px] leading-[1.05] font-extrabold">{tenant.name}</span>
            <span className="text-mu">{tenant.phone ?? 'No phone saved'}</span>
            {room && (
              <Link
                to="/units/$unitId"
                params={{ unitId: room.unit.id }}
                className="mt-1.5 self-start"
              >
                <Badge tone="ok">{room.unit.name} · {room.site.name}</Badge>
              </Link>
            )}
          </div>
          <div className="ml-auto flex flex-col items-end">
            <span className="text-[13px] text-mu">{dueTotal > 0 ? 'Outstanding' : 'Rent'}</span>
            <span
              className="font-display text-[40px] leading-none font-extrabold tabular-nums"
              style={{ color: dueTotal > 0 ? 'var(--coral)' : 'var(--mint)' }}
            >
              {dueTotal > 0 ? cedi(dueTotal) : current ? 'Paid up' : '—'}
            </span>
            {current && (
              <span className="text-[13px] text-mu">
                {cedi(current.rentAmount)} every {periodLabel(current.periodMonths)}
              </span>
            )}
          </div>
        </Card>
        <div className="flex flex-col gap-3.5 rounded-[28px] bg-bone p-7 text-bink">
          <span className="text-xs font-semibold tracking-[0.01em] text-bmu">Contact card</span>
          <span className="font-display text-[28px] font-extrabold">{tenant.phone ?? 'No phone'}</span>
          <span className="text-bmu">ID: {tenant.idDetails ?? 'Not recorded'}</span>
          <span className="text-bmu">Guarantor: {tenant.guarantor ?? 'Not recorded'}</span>
          {tenant.notes && <p className="text-bmu">{tenant.notes}</p>}
          {tenant.phone && (
            <a
              className={buttonVariants({ variant: 'dark', className: 'mt-auto' })}
              href={`https://wa.me/${tenant.phone.replace(/\D/g, '')}`}
              target="_blank"
              rel="noreferrer"
            >
              Open WhatsApp
            </a>
          )}
        </div>
      </section>

      {current && room && (
        <section>
          <div className={SECTION_HEAD}>
            <h2 className={SECTION_TITLE}>Current stay</h2>
            <Link
              to="/units/$unitId"
              params={{ unitId: room.unit.id }}
              className={buttonVariants({ size: 'sm' })}
            >
              Open room
            </Link>
          </div>
          <Card className="p-7">
            <div className="grid grid-cols-[repeat(auto-fit,minmax(110px,1fr))] gap-4 max-[900px]:gap-3">
              <span className="flex min-w-0 flex-col gap-0.5">
                <span className="text-mu">Moved in</span>
                <b className="text-[21px] leading-[1.15] font-extrabold">{fmtDate(current.startDate)}</b>
              </span>
              <span className="flex min-w-0 flex-col gap-0.5">
                <span className="text-mu">Leaves</span>
                <b className="text-[21px] leading-[1.15] font-extrabold">{fmtDate(current.endDate)}</b>
              </span>
              <span className="flex min-w-0 flex-col gap-0.5">
                <span className="text-mu">Room</span>
                <b className="text-[21px] leading-[1.15] font-extrabold">{room.unit.name}</b>
              </span>
              <span className="flex min-w-0 flex-col gap-0.5">
                <span className="text-mu">Your landlord</span>
                <b className="text-[21px] leading-[1.15] font-extrabold">{landlord?.name ?? '—'}</b>
              </span>
            </div>
          </Card>
        </section>
      )}

      <section>
        <div className={SECTION_HEAD}>
          <h2 className={SECTION_TITLE}>History</h2>
        </div>
        {mine.length === 0 ? (
          <Empty>No tenancies yet. Start one from a room.</Empty>
        ) : (
          <Card className="p-2">
            {mine.map((tenancy, index) => {
              const historyRoom = data.rooms.find((r) => r.unit.id === tenancy.unitId);
              const active = tenancy.id === current?.id;
              return (
                <Link
                  key={tenancy.id}
                  to="/units/$unitId"
                  params={{ unitId: tenancy.unitId }}
                  className={cn('flex items-center justify-between gap-3.5 p-4', index > 0 && 'border-t border-ln')}
                >
                  <span className="flex flex-col">
                    <b>{historyRoom ? `${historyRoom.site.name} · ${historyRoom.unit.name}` : 'Room'}</b>
                    <span className="text-[13px] text-mu">
                      {fmtDate(tenancy.startDate)} to {fmtDate(tenancy.endDate)}
                    </span>
                  </span>
                  <Badge tone={active ? 'ok' : 'default'}>
                    {active ? 'Current' : tenancy.startDate > data.today ? 'Upcoming' : 'Past'}
                  </Badge>
                </Link>
              );
            })}
          </Card>
        )}
      </section>

      <FormError message={error} />
      <Button
        variant="danger"
        className="self-start"
        onClick={async () => {
          if (!confirmDelete(tenant.name)) return;
          const done = await run(async () => {
            await actions.removeTenant(tenant.id);
            return true;
          });
          if (done) void navigate({ to: '/tenants' });
        }}
      >
        Delete person
      </Button>
      {mine.length > 0 && (
        <p className="text-[13px] text-mu">
          A person with {plural(mine.length, 'tenancy', 'tenancies')} on record cannot be deleted until those are removed.
        </p>
      )}
    </div>
  );
}

function TenantEdit({ tenant, onDone }: { tenant: NonNullable<ReturnType<typeof useDwellData>>['tenants'][number]; onDone: () => void }) {
  const [name, setName] = useState(tenant.name);
  const [phone, setPhone] = useState(tenant.phone ?? '');
  const [idDetails, setIdDetails] = useState(tenant.idDetails ?? '');
  const [guarantor, setGuarantor] = useState(tenant.guarantor ?? '');
  const [notes, setNotes] = useState(tenant.notes ?? '');
  const { error, busy, run } = useAction();

  return (
    <Card className="p-6">
      <form
        className="flex flex-col gap-3.5"
        onSubmit={async (event: React.FormEvent) => {
          event.preventDefault();
          const saved = await run(() => actions.saveTenant({ name, phone, idDetails, guarantor, notes }, tenant.id));
          if (saved) onDone();
        }}
      >
        <div className="grid grid-cols-2 gap-3">
          <div className={FIELD}>
            <Label htmlFor="tenant-edit-name">Name</Label>
            <Input id="tenant-edit-name" value={name} onChange={(e) => setName(e.target.value)} required />
          </div>
          <div className={FIELD}>
            <Label htmlFor="tenant-edit-phone">Phone</Label>
            <Input id="tenant-edit-phone" value={phone} onChange={(e) => setPhone(e.target.value)} />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className={FIELD}>
            <Label htmlFor="tenant-edit-id">ID details</Label>
            <Input id="tenant-edit-id" value={idDetails} onChange={(e) => setIdDetails(e.target.value)} />
          </div>
          <div className={FIELD}>
            <Label htmlFor="tenant-edit-guarantor">Guarantor</Label>
            <Input id="tenant-edit-guarantor" value={guarantor} onChange={(e) => setGuarantor(e.target.value)} />
          </div>
        </div>
        <div className={FIELD}>
          <Label htmlFor="tenant-edit-notes">Notes</Label>
          <Textarea id="tenant-edit-notes" value={notes} onChange={(e) => setNotes(e.target.value)} />
        </div>
        <FormError message={error} />
        <Button type="submit" variant="gold" className="self-start" disabled={busy}>Save changes</Button>
      </form>
    </Card>
  );
}
