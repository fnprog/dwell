import { Link } from '@tanstack/react-router';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Building2, ChevronRight, Map as MapIcon, Plus, Search, Upload } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { cn } from '@/lib/utils';
import { FormError, PageHeader, useAction } from '../components/ui';
import { BuildingArt } from '../components/Icon';
import { SiteCoordinates } from '../components/SiteCoordinates';
import { useOverlay } from '../components/overlays';
import { cedi, fmtDate, fmtDayMonth, plural } from '../data/format';
import { fileUrl, uploadPhoto } from '../data/files';
import { useDwellData } from '../data/derive';
import { useSites } from '../data/hooks';
import { isUnsynced, type Site } from '../data/types';
import { actions } from '../sync';

export const SITE_TYPES = [
  { value: 'house', label: 'House' },
  { value: 'hostel', label: 'Hostel' },
  { value: 'block', label: 'Apartment block' },
] as const;

const FIELD = 'flex flex-col gap-2.5 text-[13px] font-bold';
const LIGHT_INPUT =
  'h-[52px] rounded-2xl border-ln bg-s2 px-4 text-[17px] text-tx placeholder:text-[#7d786b] focus-visible:border-gold';
const LIGHT_SELECT =
  'h-[52px] rounded-2xl border-ln bg-s2 px-4 text-[17px] text-tx hover:border-[#4b473d] focus-visible:border-gold';

export function SiteDialog({ site, onClose }: { site?: Site; onClose: () => void }) {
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
            <DialogTitle>{site ? 'Edit site' : 'Add a site'}</DialogTitle>
            <DialogDescription>
              {site ? 'Update the details or location.' : 'A house, hostel, or block you hold.'}
            </DialogDescription>
          </div>
          <DialogClose aria-label="Close" />
        </div>
        <SiteForm site={site} onDone={onClose} onCancel={onClose} />
      </DialogContent>
    </Dialog>
  );
}

function SiteForm(props: { site?: Site; onDone?: () => void; onCancel?: () => void }) {
  const { site } = props;
  const [name, setName] = useState(site?.name ?? '');
  const [type, setType] = useState<Site['type']>(site?.type ?? 'house');
  const [address, setAddress] = useState(site?.address ?? '');
  const [lat, setLat] = useState(site?.lat != null ? String(site.lat) : '');
  const [lng, setLng] = useState(site?.lng != null ? String(site.lng) : '');
  const [notes, setNotes] = useState(site?.notes ?? '');
  const [photo, setPhoto] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [existingKey, setExistingKey] = useState<string | null>(site?.photoFileKey ?? null);
  const [existingUrl, setExistingUrl] = useState<string | null>(null);
  const { error, busy, run } = useAction();

  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview);
    };
  }, [preview]);

  useEffect(() => {
    if (!existingKey) {
      setExistingUrl(null);
      return;
    }
    let alive = true;
    fileUrl(existingKey)
      .then((url) => {
        if (alive) setExistingUrl(url);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [existingKey]);

  function pickPhoto(file: File | null) {
    if (preview) URL.revokeObjectURL(preview);
    setPhoto(file);
    setPreview(file ? URL.createObjectURL(file) : null);
    if (!file) setExistingKey(null);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const saved = await run(async () => {
      const photoFileKey = photo ? await uploadPhoto(photo) : existingKey;
      return actions.saveSite({ name, type, address, lat, lng, notes, photoFileKey }, site?.id);
    });
    if (saved && !site) {
      setName('');
      setAddress('');
      setLat('');
      setLng('');
      setNotes('');
      if (preview) URL.revokeObjectURL(preview);
      setPhoto(null);
      setPreview(null);
      setExistingKey(null);
    }
    if (saved) props.onDone?.();
  }

  const typeItems = SITE_TYPES.map((option) => ({ label: option.label, value: option.value }));
  const shownPhoto = preview ?? (existingKey ? existingUrl : null);

  return (
    <form className="flex flex-1 flex-col gap-4" onSubmit={submit}>
      <div className={FIELD}>
        <Label htmlFor="site-name">Name</Label>
        <Input
          id="site-name"
          className={LIGHT_INPUT}
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Osu hostel"
          required
        />
      </div>
      <div className={FIELD}>
        <Label htmlFor="site-type">Type</Label>
        <Select value={type} onValueChange={(value) => { if (value) setType(value as Site['type']); }} items={typeItems}>
          <SelectTrigger id="site-type" className={LIGHT_SELECT}><SelectValue /></SelectTrigger>
          <SelectContent>
            {SITE_TYPES.map((option) => (
              <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <SiteCoordinates
        address={address}
        onAddressChange={setAddress}
        lat={lat}
        lng={lng}
        onLatChange={setLat}
        onLngChange={setLng}
      />
      <div className={FIELD}>
        <Label htmlFor="site-notes">Notes</Label>
        <Input
          id="site-notes"
          className={LIGHT_INPUT}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Gate code, caretaker, landmarks…"
        />
      </div>
      <div className={FIELD}>
        <Label htmlFor="site-photo">Cover picture</Label>
        {shownPhoto && (
          <img
            src={shownPhoto}
            alt="Site cover preview"
            className="max-h-[200px] w-full rounded-[18px] border border-ln bg-s2 object-cover"
          />
        )}
        <div className="flex flex-wrap gap-2">
          <Label
            htmlFor="site-photo"
            className={cn(
              buttonVariants({ variant: 'outline', size: 'sm' }),
              'cursor-pointer focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-gold',
            )}
          >
            <Upload className="size-[15px]" strokeWidth={1.8} />
            {photo || existingKey ? 'Change cover' : 'Add cover picture'}
            <input
              id="site-photo"
              type="file"
              accept="image/jpeg,image/png,image/webp,image/heic"
              className="sr-only"
              onChange={(event) => pickPhoto(event.target.files?.[0] ?? null)}
            />
          </Label>
          {(photo || existingKey) && (
            <Button type="button" variant="outline" size="sm" onClick={() => pickPhoto(null)}>
              Remove
            </Button>
          )}
        </div>
      </div>
      <FormError message={error} />
      <div className="mt-auto flex flex-col gap-2.5 min-[901px]:flex-row min-[901px]:justify-end">
        {props.onCancel && (
          <Button type="button" variant="outline" className="min-h-14 min-[901px]:min-h-12 min-[901px]:min-w-[130px]" onClick={props.onCancel}>
            Cancel
          </Button>
        )}
        <Button type="submit" variant="gold" className="min-h-14 min-[901px]:min-h-12 min-[901px]:min-w-[130px]" disabled={busy}>
          {site ? 'Save changes' : 'Add site'}
        </Button>
      </div>
    </form>
  );
}

export function SitesPage() {
  const data = useDwellData();
  const sites = useSites();
  const [adding, setAdding] = useState(false);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'empty' | 'ending' | 'losing'>('all');
  const { openAdd } = useOverlay();

  const filtered = useMemo(() => {
    if (!data) return [];
    const needle = query.trim().toLowerCase();
    return data.siteInfos.filter((info) => {
      if (needle && !`${info.site.name} ${info.site.address ?? ''}`.toLowerCase().includes(needle)) return false;
      if (filter === 'empty') return info.vacant > 0;
      if (filter === 'ending') {
        return info.leases.some((lease) => lease.endDate >= data.today && lease.endDate <= '2027-02-01');
      }
      if (filter === 'losing') return info.net < 0;
      return true;
    });
  }, [data, filter, query]);

  if (!data || !sites) return <p className="p-4 text-sm text-mu">Loading…</p>;

  const next = data.events[0];
  const net = data.netMonthly;
  const filterChip = (active: boolean) =>
    cn(
      'min-h-10 px-4 text-[13px] font-semibold',
      active ? 'border-[#4b473d] bg-s3 text-tx' : 'text-mu hover:border-[#4b473d] hover:text-tx',
    );

  return (
    <div className="flex flex-col gap-11 font-sans text-tx max-[900px]:gap-[26px]">
      <h1 className="sr-only">Sites</h1>
      <PageHeader
        title="Portfolio"
        subtitle="Every house, hostel, and block you hold."
        action={
          <>
            <Link to="/map" className={buttonVariants()}>
              <MapIcon className="size-[18px]" strokeWidth={1.8} />
              See on map
            </Link>
            <Button
              variant="gold"
              aria-label={adding ? 'Close add site' : 'Add site'}
              onClick={() => setAdding((open) => !open)}
            >
              <Plus className="size-[18px]" strokeWidth={2.4} />
              {adding ? 'Close' : 'Add a site'}
            </Button>
          </>
        }
      />

      {adding && <SiteDialog onClose={() => setAdding(false)} />}

      <section
        className="grid grid-cols-4 rounded-[28px] border border-ln bg-s1 px-2 py-6 max-[900px]:grid-cols-2 max-[900px]:gap-x-0 max-[900px]:gap-y-[18px] max-[900px]:px-1 max-[900px]:py-4"
        aria-label="Summary"
      >
        <Metric label="Sites" value={String(data.sites.length)} first />
        <Metric label="Rooms let" value={`${data.summary.occupancy.occupied} of ${data.summary.occupancy.occupied + data.summary.occupancy.vacant}`} />
        <Metric label="Net each month" value={cedi(net)} tone={net >= 0 ? 'mint' : 'coral'} noLeftOnMobile />
        <Metric label="Next date" value={next ? fmtDayMonth(next.date) : '—'} />
      </section>

      <div className="flex flex-wrap items-center justify-between gap-3.5 max-[900px]:flex-col max-[900px]:items-stretch">
        <div className="relative w-[min(360px,100%)] max-[900px]:w-full">
          <Search className="pointer-events-none absolute top-1/2 left-4 size-[17px] -translate-y-1/2 text-mu" strokeWidth={1.8} />
          <Input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search by name or place"
            aria-label="Search sites"
            className="h-[46px] rounded-full border-ln bg-s2 pr-4 pl-11 text-sm font-medium text-tx placeholder:text-mu focus-visible:border-gold"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button className={filterChip(filter === 'all')} onClick={() => setFilter('all')}>All</Button>
          <Button className={filterChip(filter === 'empty')} onClick={() => setFilter('empty')}>Has empty rooms</Button>
          <Button className={filterChip(filter === 'ending')} onClick={() => setFilter('ending')}>Ending soon</Button>
          <Button className={filterChip(filter === 'losing')} onClick={() => setFilter('losing')}>Losing money</Button>
        </div>
      </div>

      {data.siteInfos.length === 0 ? (
        <button
          type="button"
          className="flex min-h-[300px] cursor-pointer flex-col items-start justify-center gap-2.5 rounded-[28px] border-[1.5px] border-dashed border-ln bg-transparent p-6 text-left text-tx transition-colors hover:border-gold hover:bg-s2"
          onClick={() => openAdd('site')}
        >
          <span className="flex size-[52px] items-center justify-center rounded-[18px] bg-gold text-ink">
            <Building2 className="size-7" strokeWidth={1.8} />
          </span>
          <span className="font-display text-[30px] font-extrabold">Start with your first site</span>
          <span className="max-w-[420px] text-mu">
            A house, a hostel, or a block. Add the lease you hold and the rooms inside.
          </span>
          <span className={buttonVariants({ variant: 'gold', className: 'mt-2' })}>
            <Plus className="size-[18px]" strokeWidth={2.4} />
            Add a site
          </span>
        </button>
      ) : (
        <section
          className="grid grid-cols-[repeat(auto-fill,minmax(310px,1fr))] gap-5 max-[900px]:grid-cols-1"
          aria-label="Sites"
        >
          {filtered.map((info) => (
            <SiteCard key={info.site.id} info={info} />
          ))}
          <button
            type="button"
            className="flex min-h-[330px] cursor-pointer flex-col items-center justify-center gap-2.5 rounded-[28px] border-[1.5px] border-dashed border-ln bg-transparent p-6 text-center text-tx transition-colors hover:border-gold hover:bg-s2"
            onClick={() => openAdd('site')}
          >
            <span className="flex size-[52px] items-center justify-center rounded-[18px] bg-s2 text-tx">
              <Plus className="size-[26px]" strokeWidth={1.8} />
            </span>
            <span className="font-display text-[26px] font-extrabold">Add a site</span>
            <span className="text-mu">Another house, hostel, or block.</span>
          </button>
        </section>
      )}

      {filtered.length === 0 && data.siteInfos.length > 0 && (
        <div className="flex flex-col items-center gap-3 rounded-[28px] border-[1.5px] border-dashed border-ln px-6 py-11 text-center text-mu">
          <Search className="size-7" strokeWidth={1.8} />
          <b>No sites match that.</b>
          <span>Try a different search or filter.</span>
        </div>
      )}
    </div>
  );
}

function Metric({
  label,
  value,
  tone,
  first,
  noLeftOnMobile,
}: {
  label: string;
  value: string;
  tone?: 'mint' | 'coral';
  first?: boolean;
  noLeftOnMobile?: boolean;
}) {
  return (
    <div
      className={cn(
        'flex flex-col gap-1 border-l border-ln px-6 py-1 max-[900px]:border-l-0 max-[900px]:px-[18px] max-[900px]:py-0.5',
        first && 'border-l-0',
        noLeftOnMobile && 'max-[900px]:border-l-0',
      )}
    >
      <span className="text-mu">{label}</span>
      <span
        className="font-display text-[clamp(28px,3vw,42px)] leading-[1.1] font-extrabold tracking-[-0.035em] tabular-nums max-[430px]:text-[26px]"
        style={{ color: tone ? `var(--${tone})` : undefined }}
      >
        {value}
      </span>
    </div>
  );
}

export function SiteCoverPhoto({
  fileKey,
  className = 'absolute inset-0 size-full object-cover',
}: {
  fileKey: string;
  className?: string;
}) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    setUrl(null);
    fileUrl(fileKey)
      .then((next) => {
        if (alive) setUrl(next);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [fileKey]);
  if (!url) return null;
  return <img src={url} alt="" loading="lazy" className={className} onError={() => setUrl(null)} />;
}

function SiteCard({ info }: { info: NonNullable<ReturnType<typeof useDwellData>>['siteInfos'][number] }) {
  const type = SITE_TYPES.find((t) => t.value === info.site.type)?.label ?? 'Site';
  const address = info.site.address ? `${type} · ${info.site.address}` : type;
  const shownLeases = info.activeLeases.length > 0 ? info.activeLeases : info.lease ? [info.lease] : [];
  const nextLease = [...shownLeases].sort((a, b) => a.endDate.localeCompare(b.endDate))[0];
  return (
    <Link
      to="/sites/$siteId"
      params={{ siteId: info.site.id }}
      className="flex flex-col overflow-hidden rounded-[28px] border border-ln bg-s1 transition-[transform,border-color,box-shadow] duration-300 ease-[var(--ease)] hover:-translate-y-[5px] hover:border-[#4b473d] hover:shadow-[0_22px_40px_rgba(0,0,0,0.35)]"
      aria-label={`${info.site.name}, ${address}, ${info.occupied} of ${info.total} rooms let`}
    >
      <span className="relative grid h-[164px] place-items-center border-b border-ln bg-s2 text-mu after:absolute after:inset-x-0 after:bottom-0 after:h-[3px] after:bg-[linear-gradient(90deg,transparent,#3b382f,transparent)]">
        <BuildingArt width={110} height={90} />
        {info.site.photoFileKey && (
          <>
            <SiteCoverPhoto fileKey={info.site.photoFileKey} />
            <span className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgba(14,13,11,0.38)_0%,transparent_36%,transparent_54%,rgba(14,13,11,0.78)_100%)]" />
          </>
        )}
        <Badge className="absolute top-3 left-3">{type}</Badge>
        {info.vacant > 0 && (
          <Badge tone="warn" className="absolute top-3 right-3">
            {plural(info.vacant, 'empty room')}
          </Badge>
        )}
        <span
          className="absolute right-4 bottom-3.5 font-display text-[20px] font-extrabold tracking-[-0.03em]"
          style={{ color: info.net >= 0 ? 'var(--mint)' : 'var(--coral)' }}
        >
          {info.net >= 0 ? '+' : ''}{cedi(info.net)}
        </span>
      </span>
      <span className="flex flex-col gap-2 px-5 pt-[18px] pb-5">
        <span className="flex items-center justify-between gap-3.5">
          <span className="font-display text-[28px] leading-[1.05] font-bold">{info.site.name}</span>
          <ChevronRight className="size-5 text-mu" strokeWidth={1.8} />
        </span>
        <span className="text-[13px] text-mu">{address}</span>
        <span className="flex flex-wrap items-center gap-3 text-xs font-medium text-mu [&_b]:font-bold [&_b]:text-tx">
          <span><b>{info.occupied}/{info.total}</b> let</span>
          {shownLeases.length === 0 ? (
            <span><b>No lease</b></span>
          ) : shownLeases.length === 1 && nextLease ? (
            <span><b>{fmtDate(nextLease.endDate)}</b> lease ends</span>
          ) : (
            <span><b>{shownLeases.length} leases</b> nearest ends {nextLease ? fmtDate(nextLease.endDate) : '—'}</span>
          )}
          {isUnsynced(info.site) && <Badge tone="warn">Not synced</Badge>}
        </span>
        <span className="flex h-2.5 overflow-hidden rounded-full bg-s3">
          <i
            className="block h-full rounded-full transition-[width] duration-500 ease-[cubic-bezier(0.2,0.9,0.2,1)]"
            style={{ width: `${info.total ? (info.occupied / info.total) * 100 : 0}%`, background: info.vacant > 0 ? 'var(--gold)' : 'var(--mint)' }}
          />
        </span>
      </span>
    </Link>
  );
}
