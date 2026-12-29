import { Link, useNavigate, useParams } from '@tanstack/react-router';
import { useState } from 'react';
import { ArrowRight, Building2, DoorOpen, Pencil, Plus } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import { BackLink, Empty, FormError, PageHeader, confirmDelete, useAction } from '../components/ui';
import { UnitForm } from '../components/UnitForm';
import { OsmMap } from '../components/MapArt';
import { useSites } from '../data/hooks';
import { cedi, fmtDate, leaseLabel, monthly, periodLabel, plural, relativeDays } from '../data/format';
import { useDwellData, type RoomInfo } from '../data/derive';
import { actions } from '../sync';
import type { Landlord, Lease } from '../data/types';
import { SITE_TYPES, SiteCoverPhoto, SiteDialog } from './Sites';
import { LeaseDialog } from './LeaseForm';

const SITE_GRID = 'grid grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)] gap-6 max-[900px]:grid-cols-1';
const ROOM_GRID = 'grid grid-cols-[repeat(auto-fill,minmax(270px,1fr))] gap-4 max-[900px]:grid-cols-1';
const MONEY_ROW = 'grid grid-cols-[repeat(auto-fit,minmax(110px,1fr))] gap-4 max-[900px]:gap-3';
const SECTION_HEAD = 'mb-4 flex items-baseline justify-between gap-3';
const SECTION_TITLE = 'font-display text-[30px] font-bold tracking-[-0.025em] max-[900px]:text-[25px]';

export function SiteDetail() {
  const { siteId } = useParams({ strict: false }) as { siteId: string };
  const navigate = useNavigate();
  const data = useDwellData();
  const sites = useSites();
  const [editing, setEditing] = useState(false);
  const [addingLease, setAddingLease] = useState(false);
  const [addingRoom, setAddingRoom] = useState<{ leaseId?: string } | null>(null);
  const { error, run } = useAction();

  if (!data || !sites) return <p className="p-4 text-sm text-mu">Loading…</p>;
  const info = data.siteInfos.find((s) => s.site.id === siteId);
  const site = sites.find((s) => s.id === siteId);
  if (!site || !info) {
    return (
      <>
        <BackLink to="/sites">Sites</BackLink>
        <Empty>This site no longer exists.</Empty>
      </>
    );
  }

  const type = SITE_TYPES.find((t) => t.value === site.type)?.label ?? 'Site';
  const displayLeases = info.activeLeases.length > 0 ? info.activeLeases : info.lease ? [info.lease] : [];
  const historyLeases = info.leases.filter((item) => !displayLeases.some((shown) => shown.id === item.id));
  const primaryLease = displayLeases[0] ?? null;
  const landlord = primaryLease ? data.landlords.find((l) => l.id === primaryLease.landlordId) : undefined;
  const multipleLeases = displayLeases.length > 1;
  const nextLease = [...displayLeases].sort((a, b) => a.endDate.localeCompare(b.endDate))[0];
  const full = info.vacant === 0 && info.total > 0;

  const header = (
    <PageHeader
      back={<BackLink to="/sites">Sites</BackLink>}
      title={site.name}
      subtitle={`${type}${site.address ? ` · ${site.address}` : ''}`}
      action={
        <>
          <Button onClick={() => setEditing((open) => !open)}>
            <Pencil className="size-[17px]" strokeWidth={1.8} />
            {editing ? 'Close' : 'Edit'}
          </Button>
          <Button
            variant={displayLeases.length > 0 ? 'outline' : 'gold'}
            aria-label={addingLease ? 'Close add lease' : 'Add lease'}
            onClick={() => setAddingLease((open) => !open)}
          >
            <Plus className="size-[18px]" strokeWidth={2.4} /> Add lease
          </Button>
        </>
      }
    />
  );

  return (
    <div className="flex flex-col gap-11 font-sans text-tx max-[900px]:gap-[26px]">
      {site.photoFileKey ? (
        <header className="relative isolate flex min-h-[280px] flex-col justify-end overflow-hidden rounded-[32px] border border-ln bg-s1 px-8 pt-24 pb-7 max-[900px]:min-h-[230px] max-[900px]:rounded-[26px] max-[900px]:px-5 max-[900px]:pt-20 max-[900px]:pb-6">
          <SiteCoverPhoto fileKey={site.photoFileKey} className="absolute inset-0 -z-20 size-full object-cover" />
          <div className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,rgba(14,13,11,0.12)_0%,rgba(14,13,11,0.48)_48%,rgba(14,13,11,0.94)_100%)]" />
          {header}
        </header>
      ) : (
        header
      )}

      {editing && <SiteDialog site={site} onClose={() => setEditing(false)} />}
      {addingLease && <LeaseDialog siteId={siteId} onClose={() => setAddingLease(false)} />}
      {addingRoom && (
        <AddRoomDialog
          leases={displayLeases}
          landlords={data.landlords}
          siteName={site.name}
          initialLeaseId={addingRoom.leaseId}
          onClose={() => setAddingRoom(null)}
        />
      )}
      {site.notes && !editing && <p className="text-mu">{site.notes}</p>}

      <section className={multipleLeases ? 'grid grid-cols-1 gap-6' : SITE_GRID}>
        <Card className="flex flex-col gap-[18px] px-8 py-[30px]">
          <div className="flex items-center justify-between gap-3.5">
            <span className="text-xs font-semibold tracking-[0.01em] text-mu">Net each month</span>
            <Badge tone={info.net >= 0 ? 'ok' : 'bad'}>
              {full ? 'Full house' : `${plural(info.vacant, 'room')} empty`}
            </Badge>
          </div>
          <span
            className="font-display text-[clamp(52px,5vw,78px)] leading-none font-extrabold tracking-[-0.045em] tabular-nums max-[900px]:text-[48px] max-[430px]:text-[42px]"
            style={{ color: info.net >= 0 ? 'var(--mint)' : 'var(--coral)' }}
          >
            {info.net >= 0 ? '+' : '−'}{cedi(Math.abs(info.net))}
          </span>
          <div className="flex h-[18px] overflow-hidden rounded-full bg-s3">
            <i
              className="block h-full rounded-full transition-[width] duration-500 ease-[cubic-bezier(0.2,0.9,0.2,1)]"
              style={{ width: `${info.monthlyCost > 0 ? Math.min(100, (info.monthlyRent / info.monthlyCost) * 100) : 0}%`, background: 'var(--mint)' }}
            />
          </div>
          <div className={MONEY_ROW}>
            <span className="flex min-w-0 flex-col gap-0.5">
              <span className="text-mu">Rent in</span>
              <b className="font-display text-[21px] leading-[1.15] font-extrabold tabular-nums" style={{ color: 'var(--mint)' }}>{cedi(info.monthlyRent)}</b>
            </span>
            <span className="flex min-w-0 flex-col gap-0.5">
              <span className="text-mu">Lease cost</span>
              <b className="font-display text-[21px] leading-[1.15] font-extrabold tabular-nums">{cedi(info.monthlyCost)}</b>
            </span>
            <span className="flex min-w-0 flex-col gap-0.5">
              <span className="text-mu">Rooms let</span>
              <b className="font-display text-[21px] leading-[1.15] font-extrabold tabular-nums">{info.occupied} of {info.total}</b>
            </span>
          </div>
        </Card>

        {!multipleLeases && (displayLeases.length === 0 ? (
          <div className="flex flex-col gap-2 rounded-[28px] bg-bone p-6 text-bink max-[640px]:rounded-[26px] max-[640px]:p-5">
            <span className="text-xs font-semibold tracking-[0.01em] text-bmu">No lease yet</span>
            <span className="font-display text-[28px] font-extrabold">Add your landlord agreement</span>
            <p className="text-bmu">Add the lease you hold for this site, then add its rooms.</p>
          </div>
        ) : primaryLease && (
          <Link
            to="/leases/$leaseId"
            params={{ leaseId: primaryLease.id }}
            className="flex flex-col gap-3 rounded-[28px] bg-bone p-6 text-bink transition-transform duration-250 ease-[var(--ease)] hover:-translate-y-1 hover:-rotate-[0.4deg] max-[640px]:rounded-[26px] max-[640px]:p-5"
            aria-label={leaseLabel(primaryLease, landlord)}
          >
            <div className="flex items-center justify-between gap-3.5">
              <span className="text-xs font-semibold tracking-[0.01em] text-bmu">Your lease</span>
              <ArrowRight className="size-[18px] text-bmu" strokeWidth={1.8} />
            </div>
            <span className="font-display text-[34px] leading-[1.05] font-extrabold">{leaseLabel(primaryLease, landlord)}</span>
            <span className="text-bmu">{cedi(primaryLease.rentAmount)} every {primaryLease.periodMonths} months</span>
            <span className="mt-1.5 flex flex-col gap-1.5">
              <span className="flex h-3.5 overflow-hidden rounded-full bg-[#d9d2c0]">
                <i className="block h-full rounded-full bg-bink" style={{ width: '62%' }} />
              </span>
              <span className="text-xs font-semibold text-bmu">{relativeDays(primaryLease.endDate, data.today)}</span>
            </span>
            <span className="text-[13px] text-bmu">Ends {fmtDate(primaryLease.endDate)}</span>
          </Link>
        ))}
      </section>

      {multipleLeases && (
        <section>
          <div className={SECTION_HEAD}>
            <h2 className={SECTION_TITLE}>Leases</h2>
            <Badge tone="ok">{displayLeases.length} active</Badge>
          </div>
          <div className="flex flex-col gap-2.5">
            {displayLeases.map((item) => {
              const leaseLandlord = data.landlords.find((l) => l.id === item.landlordId);
              const leaseRooms = info.rooms.filter((room) => room.lease.id === item.id);
              const letCount = leaseRooms.filter((room) => room.state === 'occupied').length;
              const net = leaseRooms.reduce((sum, room) => sum + room.monthlyRent, 0) - monthly(item.rentAmount, item.periodMonths);
              return (
                <article
                  key={item.id}
                  className="flex flex-col gap-4 rounded-[24px] border border-ln bg-s1 p-5 min-[701px]:flex-row min-[701px]:items-center"
                >
                  <Link
                    to="/leases/$leaseId"
                    params={{ leaseId: item.id }}
                    className="flex min-w-0 flex-1 flex-col gap-1.5"
                    aria-label={leaseLabel(item, leaseLandlord)}
                  >
                    <span className="flex items-center gap-2.5">
                      <b className="truncate font-display text-[24px] leading-tight font-extrabold">{leaseLabel(item, leaseLandlord)}</b>
                      <ArrowRight className="size-[18px] shrink-0 text-mu" strokeWidth={1.8} />
                    </span>
                    <span className="text-[13px] text-mu">
                      {cedi(item.rentAmount)} every {periodLabel(item.periodMonths)} · {letCount} of {leaseRooms.length} rooms let
                    </span>
                    <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-mu">
                      <span>Ends {fmtDate(item.endDate)} · {relativeDays(item.endDate, data.today)}</span>
                      <b style={{ color: net >= 0 ? 'var(--mint)' : 'var(--coral)' }}>
                        {net >= 0 ? '+' : '−'}{cedi(Math.abs(net))} net/mo
                      </b>
                    </span>
                  </Link>
                  <Button
                    size="sm"
                    variant="outline"
                    className="self-start min-[701px]:self-center"
                    aria-label={`Add room to ${leaseLabel(item, leaseLandlord)}`}
                    onClick={() => setAddingRoom({ leaseId: item.id })}
                  >
                    <Plus className="size-[15px]" strokeWidth={2} /> Add room
                  </Button>
                </article>
              );
            })}
          </div>
        </section>
      )}

      <section>
        <div className={SECTION_HEAD}>
          <h2 className={SECTION_TITLE}>Rooms</h2>
          {displayLeases.length > 0 && (
            <Button size="sm" aria-label="Add room" onClick={() => setAddingRoom({})}>
              <Plus className="size-[15px]" strokeWidth={2} /> Add room
            </Button>
          )}
        </div>
        {info.rooms.length === 0 ? (
          <div className="flex flex-col items-center gap-3 rounded-[28px] border-[1.5px] border-dashed border-ln px-6 py-11 text-center text-mu">
            <span className="flex size-[52px] items-center justify-center rounded-[18px] bg-s2 text-tx">
              <DoorOpen className="size-[26px]" strokeWidth={1.8} />
            </span>
            <b className="font-display text-[24px] text-tx">No rooms yet</b>
            <span>Open the lease and add the rooms you sublet. A whole house can be one room.</span>
            {displayLeases.length > 0 && (
              <Button variant="gold" aria-label="Add room" onClick={() => setAddingRoom({})}>
                Add the first room
              </Button>
            )}
          </div>
        ) : multipleLeases ? (
          <div className="flex flex-col gap-8">
            {displayLeases.map((item) => {
              const leaseRooms = info.rooms.filter((room) => room.lease.id === item.id);
              if (leaseRooms.length === 0) return null;
              const leaseLandlord = data.landlords.find((l) => l.id === item.landlordId);
              return (
                <div key={item.id}>
                  <div className="mb-3 flex flex-col gap-0.5">
                    <h3 className="font-display text-[21px] font-bold">{leaseLabel(item, leaseLandlord)}</h3>
                    <span className="text-xs text-mu">
                      {plural(leaseRooms.length, 'room')} · {cedi(item.rentAmount)} every {periodLabel(item.periodMonths)}
                    </span>
                  </div>
                  <div className={ROOM_GRID}>
                    {leaseRooms.map((room) => (
                      <RoomCard key={room.unit.id} room={room} landlords={data.landlords} today={data.today} showLease={false} />
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className={ROOM_GRID}>
            {info.rooms.map((room) => (
              <RoomCard key={room.unit.id} room={room} landlords={data.landlords} today={data.today} showLease />
            ))}
          </div>
        )}
      </section>

      {historyLeases.length > 0 && (
        <section>
          <div className={SECTION_HEAD}>
            <h2 className={SECTION_TITLE}>Lease history</h2>
          </div>
          <div className="flex flex-col gap-2.5">
            {historyLeases.map((item) => (
              <Link
                key={item.id}
                to="/leases/$leaseId"
                params={{ leaseId: item.id }}
                className="flex items-center justify-between gap-3.5 rounded-[28px] border border-ln bg-s1 p-5"
              >
                <span className="flex flex-col">
                  <b>{leaseLabel(item, data.landlords.find((l) => l.id === item.landlordId))}</b>
                  <span className="text-[13px] text-mu">{fmtDate(item.startDate)} to {fmtDate(item.endDate)}</span>
                </span>
                <Badge>{cedi(monthly(item.rentAmount, item.periodMonths))}/mo</Badge>
              </Link>
            ))}
          </div>
        </section>
      )}

      <section className="grid grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] items-stretch gap-6 max-[900px]:grid-cols-1">
        <div className="relative min-h-[360px] overflow-hidden rounded-[28px] border border-ln bg-[#13120f] max-[900px]:min-h-[300px]">
          <OsmMap sites={[info]} selectedId={site.id} onSelect={() => {}} />
          <Link
            to="/map"
            className={buttonVariants({ variant: 'gold', size: 'sm', className: 'absolute bottom-4 left-4 z-[1000] shadow-[0_8px_24px_rgba(0,0,0,0.4)]' })}
          >
            Open map
          </Link>
        </div>
        <Card className="flex flex-col gap-[18px] p-8">
          <h2 className="font-display text-[28px] font-bold">At a glance</h2>
          <div className="flex items-center justify-between gap-3"><span className="text-mu">Type</span><b>{type}</b></div>
          <div className="flex items-center justify-between gap-3"><span className="text-mu">Address</span><b className="text-right">{site.address ?? 'Not set'}</b></div>
          <div className="flex items-center justify-between gap-3">
            <span className="text-mu">Leases</span>
            <b>
              {displayLeases.length === 0
                ? 'No lease'
                : displayLeases.length === 1 && primaryLease
                  ? `Ends ${fmtDate(primaryLease.endDate)}`
                  : `${displayLeases.length} active · nearest ${nextLease ? fmtDate(nextLease.endDate) : '—'}`}
            </b>
          </div>
          <div className="flex items-center justify-between gap-3"><span className="text-mu">Rooms</span><b>{info.total}</b></div>
          <div className="flex items-center justify-between gap-3"><span className="text-mu">Vacant</span><b>{info.vacant}</b></div>
          {info.offMarket > 0 && <div className="flex items-center justify-between gap-3"><span className="text-mu">Off market</span><b>{info.offMarket}</b></div>}
          <div className="mt-auto flex flex-wrap gap-3.5">
            <Link to="/inbox" className={buttonVariants()}>Open inbox</Link>
            <Link to="/calendar" className={buttonVariants()}>Calendar</Link>
          </div>
        </Card>
      </section>

      <FormError message={error} />
      <Button
        variant="danger"
        className="self-start"
        onClick={async () => {
          if (!confirmDelete(`${site.name}`)) return;
          const done = await run(async () => {
            await actions.removeSite(site.id);
            return true;
          });
          if (done) void navigate({ to: '/sites' });
        }}
      >
        Delete site
      </Button>
    </div>
  );
}

function AddRoomDialog({
  leases,
  landlords,
  siteName,
  initialLeaseId,
  onClose,
}: {
  leases: Lease[];
  landlords: Landlord[];
  siteName: string;
  initialLeaseId?: string;
  onClose: () => void;
}) {
  const [leaseId, setLeaseId] = useState(
    initialLeaseId && leases.some((lease) => lease.id === initialLeaseId) ? initialLeaseId : (leases[0]?.id ?? ''),
  );
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent>
        <div className="flex items-start justify-between gap-3">
          <div>
            <DialogTitle>Add a room</DialogTitle>
            <DialogDescription>{siteName}</DialogDescription>
          </div>
          <DialogClose aria-label="Close" />
        </div>
        {leases.length > 1 && (
          <div className="flex flex-col gap-2.5">
            <span className="text-[13px] font-bold">Under which lease?</span>
            <div role="radiogroup" aria-label="Under which lease?" className="flex max-h-[220px] flex-col gap-2 overflow-y-auto pr-0.5">
              {leases.map((item) => {
                const landlord = landlords.find((l) => l.id === item.landlordId);
                const selected = leaseId === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => setLeaseId(item.id)}
                    className={cn(
                      'flex w-full cursor-pointer items-start justify-between gap-3 rounded-2xl border px-4 py-3 text-left transition-colors',
                      selected ? 'border-gold bg-s3 text-tx' : 'border-ln bg-s2 text-tx hover:bg-s3',
                    )}
                  >
                    <span className="flex min-w-0 flex-col gap-0.5">
                      <b className="truncate text-[15px]">{leaseLabel(item, landlord)}</b>
                      <span className="text-[13px] text-mu">Ends {fmtDate(item.endDate)}</span>
                    </span>
                    <span className="shrink-0 text-right text-[13px] font-semibold whitespace-nowrap text-mu">
                      {cedi(item.rentAmount)}
                      <span className="block font-normal">{item.periodMonths} mo</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
        <UnitForm key={leaseId} leaseId={leaseId} embedded onDone={onClose} />
      </DialogContent>
    </Dialog>
  );
}


function RoomCard({
  room,
  landlords,
  today,
  showLease,
}: {
  room: RoomInfo;
  landlords: Landlord[];
  today: string;
  showLease: boolean;
}) {
  const roomLandlord = landlords.find((l) => l.id === room.lease.landlordId);
  return (
    <Link
      to="/units/$unitId"
      params={{ unitId: room.unit.id }}
      className={cn(
        'flex min-h-[188px] flex-col gap-2.5 rounded-[24px] border border-ln p-[22px] transition-[transform,border-color] duration-250 ease-[var(--ease)] hover:-translate-y-[3px] hover:border-[#4b473d]',
        room.state === 'occupied'
          ? 'bg-[linear-gradient(150deg,#1d1b16,#171612)]'
          : 'bg-s1',
      )}
    >
      <span className="flex items-center justify-between gap-3.5">
        <span className="font-display text-[28px] leading-none font-extrabold">{room.unit.name}</span>
        <Badge tone={room.state === 'occupied' ? 'ok' : room.state === 'vacant' ? 'warn' : 'default'}>
          {room.state === 'occupied' ? 'Let' : room.state === 'vacant' ? 'Empty' : room.state === 'off_market' ? 'Off' : 'Soon'}
        </Badge>
      </span>
      <span className="text-[13px] text-mu">
        {room.state === 'occupied' ? room.tenantName : room.state === 'vacant' ? `${plural(room.vacantDays, 'day')} empty` : 'Not lettable'}
      </span>
      {showLease && (
        <span className="text-xs text-mu">
          Lease · {leaseLabel(room.lease, roomLandlord)} · ends {fmtDate(room.lease.endDate)}
        </span>
      )}
      <span className="mt-auto flex flex-wrap gap-4">
        <span className="flex flex-col gap-px">
          <span className="text-mu">Rent</span>
          <b className="text-base font-bold tabular-nums">{cedi(room.monthlyRent)}</b>
        </span>
        <span className="flex flex-col gap-px">
          <span className="text-mu">Cost</span>
          <b className="text-base font-bold tabular-nums">{cedi(room.monthlyCost)}</b>
        </span>
        <span className="flex flex-col gap-px">
          <span className="text-mu">Net</span>
          <b
            className="text-base font-bold tabular-nums"
            style={{ color: room.net >= 0 ? 'var(--mint)' : 'var(--coral)' }}
          >
            {room.net >= 0 ? '+' : ''}{cedi(room.net)}
          </b>
        </span>
      </span>
      {room.current?.endDate && (
        <span className="border-t border-ln pt-2.5 text-xs text-mu">
          {fmtDate(room.current.endDate)} · {relativeDays(room.current.endDate, today)}
        </span>
      )}
    </Link>
  );
}
