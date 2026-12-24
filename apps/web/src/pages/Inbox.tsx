import { Link, useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { ArrowRight, Bell, CalendarDays, Check, Inbox, Wrench } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { Segmented } from '@/components/ui/segmented';
import { cn } from '@/lib/utils';
import { useDwellData } from '../data/derive';

const TONE_ICON = {
  gold: Bell,
  coral: Wrench,
  mint: Check,
  sky: CalendarDays,
} as const;

const TONE_BG = {
  gold: 'bg-gold',
  coral: 'bg-coral',
  mint: 'bg-mint',
  sky: 'bg-sky',
} as const;

export function InboxPage() {
  const data = useDwellData();
  const navigate = useNavigate();
  const [tab, setTab] = useState<'all' | 'action' | 'updates'>('all');
  const [dismissed, setDismissed] = useState<Set<string>>(new Set());
  const [read, setRead] = useState<Set<string>>(new Set());

  if (!data) return <p className="p-4 text-sm text-mu">Loading…</p>;
  const items = data.inbox.filter((item) => !dismissed.has(item.id));
  const shown = items.filter((item) => {
    if (tab === 'action') return item.tone === 'gold' || item.tone === 'coral';
    if (tab === 'updates') return item.tone === 'mint' || item.tone === 'sky';
    return true;
  });
  const unread = items.filter((item) => !read.has(item.id)).length;

  const markAll = () => setRead(new Set(items.map((item) => item.id)));

  return (
    <div className="flex flex-col gap-11 font-sans text-tx max-[900px]:gap-[26px]">
      <header className="relative z-10 flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-1">
          <h1 className="font-display text-[52px] leading-[1.02] font-extrabold tracking-[-0.035em] max-[900px]:text-[34px]">
            Inbox
          </h1>
          <p className="mt-1 text-sm text-mu">
            {unread} unread · the things Dwell noticed so you do not have to.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 max-[900px]:w-full">
          <Button onClick={markAll} disabled={unread === 0} className="max-[900px]:flex-1">
            <Check className="size-[17px]" strokeWidth={1.8} />
            Mark all read
          </Button>
          <Link to="/reminders" className={buttonVariants({ variant: 'gold', className: 'max-[900px]:flex-1' })}>
            <Bell className="size-[17px]" strokeWidth={1.8} />
            Reminders
          </Link>
        </div>
      </header>

      <div className="flex flex-wrap items-center justify-between gap-3.5 max-[900px]:flex-col max-[900px]:items-stretch">
        <Segmented
          ariaLabel="Inbox filter"
          value={tab}
          onChange={setTab}
          options={[
            { value: 'all', label: 'All' },
            { value: 'action', label: 'Needs action' },
            { value: 'updates', label: 'Updates' },
          ]}
        />
        <Badge>{items.length} total</Badge>
      </div>

      {shown.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-[28px] border-[1.5px] border-dashed border-ln px-6 py-11 text-center text-mu">
          <span className="flex size-[52px] items-center justify-center rounded-[18px] bg-s2 text-tx">
            <Inbox className="size-7" strokeWidth={1.8} />
          </span>
          <b className="font-display text-[26px] font-bold text-tx">All clear</b>
          <span>No alerts match this view. Dwell will pipe up when a room empties, rent is late, or a lease creeps up.</span>
        </div>
      ) : (
        <section className="flex flex-col gap-3" aria-label="Alerts">
          {shown.map((item, index) => {
            const isRead = read.has(item.id);
            const ToneIcon = TONE_ICON[item.tone];
            return (
              <article
                key={item.id}
                className={cn(
                  'relative flex animate-inv-rise items-start gap-[18px] rounded-[26px] border border-ln bg-s1 px-6 py-[22px] max-[900px]:gap-3 max-[900px]:p-[18px]',
                  isRead && 'opacity-[0.72]',
                )}
                style={{ animationDelay: `${index * 0.04}s` }}
              >
                {!isRead && (
                  <span className="absolute top-[18px] right-5 size-2 rounded-full bg-gold shadow-[0_0_0_4px_rgba(255,185,31,0.15)]" />
                )}
                <span
                  className={cn(
                    'flex size-[52px] shrink-0 items-center justify-center rounded-[18px] text-ink max-[900px]:size-11 max-[900px]:rounded-[15px]',
                    TONE_BG[item.tone],
                  )}
                >
                  <ToneIcon className="size-[23px]" strokeWidth={1.8} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-3.5">
                    <div>
                      <h2 className="m-0 text-lg font-bold">{item.title}</h2>
                      <p className="mt-0.5 text-[13px] text-mu">{item.body}</p>
                    </div>
                    <span className="text-[13px] whitespace-nowrap text-mu">now</span>
                  </div>
                  <div className="mt-3.5 flex flex-wrap gap-2">
                    <Button
                      variant="gold"
                      size="sm"
                      onClick={() => {
                        setRead((current) => new Set(current).add(item.id));
                        void navigate({ to: item.to as never, params: item.params as never });
                      }}
                    >
                      Open
                      <ArrowRight className="size-[15px]" strokeWidth={1.8} />
                    </Button>
                    <Button size="sm" onClick={() => setRead((current) => new Set(current).add(item.id))}>
                      {isRead ? 'Read' : 'Mark read'}
                    </Button>
                    <Button size="sm" onClick={() => setDismissed((current) => new Set(current).add(item.id))}>
                      Dismiss
                    </Button>
                  </div>
                </div>
              </article>
            );
          })}
        </section>
      )}
    </div>
  );
}
