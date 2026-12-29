import { Link } from '@tanstack/react-router';
import { useState } from 'react';
import { Building2, ChevronRight, Map as MapIcon } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { PageHeader } from '../components/ui';
import { OsmMap } from '../components/MapArt';
import { cedi, fmtDate, leaseLabel, plural } from '../data/format';
import { useDwellData } from '../data/derive';

export function MapPage() {
  const data = useDwellData();
  const [selected, setSelected] = useState<string | null>(null);

  if (!data) return <p className="p-4 text-sm text-mu">Loading…</p>;
  const located = data.siteInfos.filter((site) => site.site.lat != null && site.site.lng != null);
  const chosen = data.siteInfos.find((site) => site.site.id === selected) ?? data.siteInfos[0];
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
    <div className="flex flex-col gap-11 font-sans text-tx max-[900px]:gap-[26px]">
      <PageHeader
        title="Map"
        subtitle={`OpenStreetMap pins · ${plural(located.length, 'pinned site')} of ${plural(data.sites.length, 'site')} · ${plural(data.rooms.length, 'room')} across your patch.`}
        action={
          <Link to="/sites" className={buttonVariants()}>
            <Building2 className="size-[17px]" strokeWidth={1.8} />
            Portfolio
          </Link>
        }
      />

      <section className="grid grid-cols-[minmax(0,1.6fr)_minmax(320px,1fr)] items-stretch gap-6 max-[900px]:grid-cols-1">
        <div className="relative min-h-[560px] overflow-hidden rounded-[28px] border border-ln bg-[#13120f] max-[900px]:min-h-[430px]">
          <OsmMap sites={data.siteInfos} selectedId={chosen?.site.id ?? null} onSelect={setSelected} />
          {data.siteInfos.length === 0 && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2.5 p-6 text-center text-mu">
              <span className="flex size-[52px] items-center justify-center rounded-[18px] bg-gold text-ink">
                <MapIcon className="size-7" strokeWidth={1.8} />
              </span>
              <b className="font-display text-[28px] font-extrabold">No pins yet</b>
              <span>Add your first site to see it here.</span>
            </div>
          )}
          {data.siteInfos.length > 0 && located.length === 0 && (
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-2.5 p-6 text-center text-mu">
              <span className="flex size-[52px] items-center justify-center rounded-[18px] bg-s3 text-tx">
                <MapIcon className="size-7" strokeWidth={1.8} />
              </span>
              <b className="font-display text-[28px] font-extrabold">No pins yet</b>
              <span>Edit a site, add its address, and use “Find pin from address”.</span>
            </div>
          )}
          <div className="pointer-events-none absolute bottom-[18px] left-[18px] z-[1000] flex gap-3.5 rounded-full border border-ln bg-[rgba(14,13,11,0.82)] px-4 py-2.5 text-xs font-semibold text-mu">
            <span className="flex items-center gap-[7px]">
              <span className="size-2 rounded-full bg-mint" /> Full
            </span>
            <span className="flex items-center gap-[7px]">
              <span className="size-2 rounded-full bg-gold" /> Empty room
            </span>
          </div>
        </div>

        <div className="flex flex-col gap-4 max-[900px]:min-h-0">
          {chosen ? (
            <>
              <div className="flex flex-col gap-2 rounded-[28px] bg-bone p-[26px] text-bink">
                <span className="text-xs font-semibold tracking-[0.01em] text-bmu">Selected site</span>
                <span className="font-display text-[32px] leading-[1.05] font-extrabold">{chosen.site.name}</span>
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
              </div>

              <Card className="p-3">
                {data.siteInfos.map((site) => {
                  const active = site.site.id === chosen.site.id;
                  const shownLeases = site.activeLeases.length > 0 ? site.activeLeases : site.lease ? [site.lease] : [];
                  const nextLease = [...shownLeases].sort((a, b) => a.endDate.localeCompare(b.endDate))[0];
                  return (
                    <button
                      type="button"
                      key={site.site.id}
                      className={[
                        'flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-[14px] border-0 px-2.5 py-3 text-left transition-colors hover:bg-s3',
                        active && 'bg-s3',
                      ].join(' ')}
                      onClick={() => setSelected(site.site.id)}
                    >
                      <span
                        className={[
                          'flex size-9 shrink-0 items-center justify-center rounded-xl text-ink',
                          site.vacant > 0 ? 'bg-gold' : 'bg-mint',
                        ].join(' ')}
                      >
                        <Building2 className="size-[18px]" strokeWidth={1.8} />
                      </span>
                      <span className="flex flex-1 flex-col text-left">
                        <b>{site.site.name}</b>
                        <span className="text-[13px] text-mu">
                          {site.occupied}/{site.total} let · {site.site.lat != null && site.site.lng != null ? 'pinned' : 'no pin'} ·{' '}
                          {shownLeases.length > 1
                            ? `${shownLeases.length} leases · nearest ${nextLease ? fmtDate(nextLease.endDate) : '—'}`
                            : nextLease
                              ? `ends ${fmtDate(nextLease.endDate)}`
                              : 'no lease'}
                        </span>
                      </span>
                      <ChevronRight className="size-4 text-mu" strokeWidth={1.8} />
                    </button>
                  );
                })}
              </Card>
            </>
          ) : (
            <div className="flex flex-col items-center gap-3 rounded-[28px] border-[1.5px] border-dashed border-ln px-6 py-11 text-center text-mu">
              <span className="flex size-[52px] items-center justify-center rounded-[18px] bg-s2 text-tx">
                <MapIcon className="size-7" strokeWidth={1.8} />
              </span>
              <b className="font-display text-[26px] font-bold text-tx">Nothing on the map yet</b>
              <span>Add a site and it will appear here.</span>
              <Link to="/sites" className={buttonVariants({ variant: 'gold' })}>
                Add a site
              </Link>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
