import { Link } from '@tanstack/react-router';
import { useMemo, useState } from 'react';
import { Check, Clock, Plus, Wrench } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Segmented } from '@/components/ui/segmented';
import { cedi, fmtDate, plural } from '../data/format';
import { useDwellData } from '../data/derive';
import { useOverlay } from '../components/overlays';

export function IssuesPage() {
  const data = useDwellData();
  const [tab, setTab] = useState<'open' | 'fixed' | 'all'>('open');
  const { openAdd } = useOverlay();

  const issues = useMemo(() => {
    if (!data) return [];
    return data.items
      .filter((item) => item.condition === 'needs_repair' || item.condition === 'broken')
      .map((item) => {
        const room = data.rooms.find((r) => r.unit.id === item.unitId);
        const repairs = data.repairs.filter((repair) => repair.itemId === item.id).sort((a, b) => b.repairedOn.localeCompare(a.repairedOn));
        return { item, room, repairs };
      });
  }, [data]);

  if (!data) return <p className="p-4 text-sm text-mu">Loading…</p>;
  const fixed = data.repairs.slice().sort((a, b) => b.repairedOn.localeCompare(a.repairedOn));
  const broken = issues.filter((issue) => issue.item.condition === 'broken').length;

  return (
    <div className="flex flex-col gap-11 font-sans text-tx max-[900px]:gap-[26px]">
      <header className="relative z-10 flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-1">
          <h1 className="font-display text-[52px] leading-[1.02] font-extrabold tracking-[-0.035em] max-[900px]:text-[34px]">
            Issues
          </h1>
          <p className="mt-1 text-sm text-mu">
            {plural(issues.length, 'thing')} needs a look · {plural(fixed.length, 'repair')} on record.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 max-[900px]:w-full">
          <Button variant="gold" onClick={() => openAdd('issue')} className="max-[900px]:flex-1">
            <Plus className="size-[18px]" strokeWidth={2.4} />
            Report an issue
          </Button>
        </div>
      </header>

      <section className="grid grid-cols-3 gap-4 max-[900px]:gap-2.5">
        <Card className="flex-row items-center gap-4 p-5 max-[900px]:flex-col max-[900px]:items-start max-[900px]:gap-2.5 max-[900px]:p-4">
          <span className="flex size-[52px] shrink-0 items-center justify-center rounded-[18px] bg-coral text-ink">
            <Wrench className="size-6" strokeWidth={1.8} />
          </span>
          <span className="flex flex-col">
            <b className="font-display text-[34px] leading-none font-extrabold tabular-nums max-[900px]:text-[28px]">
              {issues.length}
            </b>
            <span className="text-sm text-mu">Open</span>
          </span>
        </Card>
        <Card className="flex-row items-center gap-4 p-5 max-[900px]:flex-col max-[900px]:items-start max-[900px]:gap-2.5 max-[900px]:p-4">
          <span className="flex size-[52px] shrink-0 items-center justify-center rounded-[18px] bg-gold text-ink">
            <Clock className="size-6" strokeWidth={1.8} />
          </span>
          <span className="flex flex-col">
            <b className="font-display text-[34px] leading-none font-extrabold tabular-nums max-[900px]:text-[28px]">
              {broken}
            </b>
            <span className="text-sm text-mu">Broken</span>
          </span>
        </Card>
        <Card className="flex-row items-center gap-4 p-5 max-[900px]:flex-col max-[900px]:items-start max-[900px]:gap-2.5 max-[900px]:p-4">
          <span className="flex size-[52px] shrink-0 items-center justify-center rounded-[18px] bg-mint text-ink">
            <Check className="size-6" strokeWidth={1.8} />
          </span>
          <span className="flex flex-col">
            <b className="font-display text-[34px] leading-none font-extrabold tabular-nums max-[900px]:text-[28px]">
              {fixed.length}
            </b>
            <span className="text-sm text-mu">Fixed</span>
          </span>
        </Card>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-3.5 max-[900px]:flex-col max-[900px]:items-stretch">
        <Segmented
          ariaLabel="Issue filter"
          value={tab}
          onChange={setTab}
          options={[
            { value: 'open', label: 'Open' },
            { value: 'fixed', label: 'Fixed' },
            { value: 'all', label: 'All' },
          ]}
        />
      </div>

      {tab !== 'fixed' && (
        <section>
          <div className="mb-4 flex items-baseline justify-between gap-3">
            <h2 className="font-display text-[30px] font-bold tracking-[-0.025em] max-[900px]:text-[25px]">Open</h2>
            <Badge tone="bad">{issues.length}</Badge>
          </div>
          {issues.length === 0 ? (
            <div className="flex flex-col items-center gap-3 rounded-[28px] border-[1.5px] border-dashed border-ln px-6 py-11 text-center text-mu">
              <span className="flex size-[52px] items-center justify-center rounded-[18px] bg-mint text-ink">
                <Check className="size-7" strokeWidth={1.8} />
              </span>
              <b className="font-display text-[26px] font-bold text-tx">Nothing broken</b>
              <span>Every item in your inventory is in good shape. Report an issue when something changes.</span>
              <Button onClick={() => openAdd('issue')}>Report an issue</Button>
            </div>
          ) : (
            <div className="grid grid-cols-[repeat(auto-fill,minmax(280px,1fr))] gap-4 max-[900px]:grid-cols-1">
              {issues.map(({ item, room }) => (
                <Card key={item.id} className="min-h-[210px] gap-1.5 p-6">
                  <div className="flex items-center justify-between gap-3.5">
                    <Badge tone={item.condition === 'broken' ? 'bad' : 'warn'}>
                      {item.condition === 'broken' ? 'Broken' : 'Needs repair'}
                    </Badge>
                    <span className="text-xs text-mu">{room ? room.site.name : 'Room'}</span>
                  </div>
                  <h3 className="mt-3 font-display text-[26px] font-extrabold tracking-[-0.025em]">{item.name}</h3>
                  <p className="text-[13px] text-mu">
                    {room ? `${room.unit.name} · ${room.tenantName}` : 'Room not found'}
                  </p>
                  <div className="mt-auto flex items-center justify-between gap-3.5 pt-4">
                    <span className="text-[13px] text-mu">Added {fmtDate(item.createdAt.slice(0, 10))}</span>
                    {room && (
                      <Link
                        to="/units/$unitId"
                        params={{ unitId: room.unit.id }}
                        className={buttonVariants({ size: 'sm' })}
                      >
                        Open room
                      </Link>
                    )}
                  </div>
                </Card>
              ))}
            </div>
          )}
        </section>
      )}

      {tab !== 'open' && (
        <section>
          <div className="mb-4 flex items-baseline justify-between gap-3">
            <h2 className="font-display text-[30px] font-bold tracking-[-0.025em] max-[900px]:text-[25px]">Fixed</h2>
            <Badge tone="ok">{fixed.length}</Badge>
          </div>
          {fixed.length === 0 ? (
            <p className="text-mu">No repairs logged yet.</p>
          ) : (
            <Card className="p-2">
              {fixed.map((repair, index) => {
                const item = data.items.find((candidate) => candidate.id === repair.itemId);
                const room = item ? data.rooms.find((r) => r.unit.id === item.unitId) : undefined;
                return (
                  <div
                    key={repair.id}
                    className="flex items-center justify-between gap-3.5 border-ln px-4 py-3.5 first:border-t-0 border-t"
                  >
                    <span className="flex items-center gap-3.5">
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-mint text-ink">
                        <Check className="size-[17px]" strokeWidth={1.8} />
                      </span>
                      <span className="flex flex-col">
                        <b>{item?.name ?? 'Item repaired'}</b>
                        <span className="text-[13px] text-mu">
                          {repair.description || 'Repair'} · {room?.unit.name ?? 'Room'}
                        </span>
                      </span>
                    </span>
                    <span className="text-right">
                      <b className="font-semibold tabular-nums">{cedi(repair.cost)}</b>
                      <span className="block text-[13px] text-mu">{fmtDate(repair.repairedOn)}</span>
                    </span>
                  </div>
                );
              })}
            </Card>
          )}
        </section>
      )}
    </div>
  );
}
