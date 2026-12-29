import { Link } from '@tanstack/react-router';
import { useState } from 'react';
import { Map as MapIcon, X } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';
import { OsmMap } from '../components/MapArt';
import { cedi, fmtDate, leaseLabel } from '../data/format';
import { useDwellData } from '../data/derive';

export function MapPage() {
  const data = useDwellData();
  const [selected, setSelected] = useState<string | null>(null);

  if (!data) return <p className="p-4 text-sm text-mu">Loading…</p>;
  const located = data.siteInfos.filter((site) => site.site.lat != null && site.site.lng != null);
  const chosen = selected ? data.siteInfos.find((site) => site.site.id === selected) : undefined;
  const chosenLeases = chosen
    ? chosen.activeLeases.length > 0
      ? chosen.activeLeases
      : chosen.lease
        ? [chosen.lease]
        : []
    : [];
  const chosenNext = [...chosenLeases].sort((a, b) => a.endDate.localeCompare(b.endDate))[0];
  const chosenLandlord = chosenLeases[0] ? data.landlords.find((l) => l.id === chosenLeases[0]!.landlordId) : undefined;

  return (
    <div className="relative h-dvh w-full overflow-hidden bg-[#13120f] font-sans text-tx">
      <OsmMap sites={data.siteInfos} selectedId={chosen?.site.id ?? null} onSelect={setSelected} />

      {data.siteInfos.length === 0 && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center text-mu">
          <span className="flex size-[52px] items-center justify-center rounded-[18px] bg-gold text-ink">
            <MapIcon className="size-7" strokeWidth={1.8} />
          </span>
          <b className="font-display text-[28px] font-extrabold text-tx">No pins yet</b>
          <span>Add your first site to see it here.</span>
          <Link to="/sites" className={buttonVariants({ variant: 'gold' })}>
            Add a site
          </Link>
        </div>
      )}
      {data.siteInfos.length > 0 && located.length === 0 && (
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-2.5 p-6 text-center text-mu">
          <span className="flex size-[52px] items-center justify-center rounded-[18px] bg-s3 text-tx">
            <MapIcon className="size-7" strokeWidth={1.8} />
          </span>
          <b className="font-display text-[28px] font-extrabold text-tx">No pins yet</b>
          <span>Edit a site, add its address, and use “Find pin from address”.</span>
        </div>
      )}
      <div className="pointer-events-none absolute bottom-[18px] left-[18px] z-[1000] flex gap-3.5 rounded-full border border-ln bg-[rgba(14,13,11,0.82)] px-4 py-2.5 text-xs font-semibold text-mu max-[900px]:bottom-[100px]">
        <span className="flex items-center gap-[7px]">
          <span className="size-2 rounded-full bg-mint" /> Full
        </span>
        <span className="flex items-center gap-[7px]">
          <span className="size-2 rounded-full bg-gold" /> Empty room
        </span>
      </div>

      {chosen && (
        <aside className="absolute top-4 right-4 z-[1000] flex w-[min(340px,calc(100vw-32px))] flex-col gap-2 rounded-[28px] bg-bone p-[26px] text-bink shadow-[0_24px_60px_rgba(0,0,0,0.45)] max-[900px]:right-4 max-[900px]:left-4 max-[900px]:w-auto">
          <button
            type="button"
            aria-label="Close selected site"
            className="absolute top-4 right-4 flex size-8 cursor-pointer items-center justify-center rounded-full border-0 bg-[rgba(26,24,19,0.08)] text-bink transition-colors hover:bg-[rgba(26,24,19,0.16)]"
            onClick={() => setSelected(null)}
          >
            <X className="size-4" strokeWidth={2.2} />
          </button>
          <span className="pr-9 text-xs font-semibold tracking-[0.01em] text-bmu">Selected site</span>
          <span className="pr-9 font-display text-[32px] leading-[1.05] font-extrabold">{chosen.site.name}</span>
          <span className="text-bmu">{chosen.site.address ?? 'No address yet'}</span>
          <span className="text-[13px] text-bmu">
            {chosenLeases.length === 0
              ? 'No lease'
              : chosenLeases.length === 1 && chosenNext
                ? `${leaseLabel(chosenLeases[0]!, chosenLandlord)} · ends ${fmtDate(chosenNext.endDate)}`
                : `${chosenLeases.length} leases · nearest ends ${chosenNext ? fmtDate(chosenNext.endDate) : '—'}`}
          </span>
          <span className="text-[13px] text-bmu">
            {chosen.site.lat != null && chosen.site.lng != null
              ? `${chosen.site.lat.toFixed(6)}, ${chosen.site.lng.toFixed(6)}`
              : 'No pin yet'}
          </span>
          <div className="mt-2.5 flex items-center justify-between gap-3.5">
            <span className="text-bmu">{chosen.occupied} of {chosen.total} rooms let</span>
            <Badge className="bg-[rgba(26,24,19,0.1)] text-bink">
              {chosen.net >= 0 ? '+' : ''}{cedi(chosen.net)}/mo
            </Badge>
          </div>
          <Link
            to="/sites/$siteId"
            params={{ siteId: chosen.site.id }}
            className={buttonVariants({ variant: 'dark', className: 'mt-3' })}
          >
            Open {chosen.site.name}
          </Link>
        </aside>
      )}
    </div>
  );
}
