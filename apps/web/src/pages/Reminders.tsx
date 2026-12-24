import { useEffect, useState, type FormEvent } from 'react';
import { addDays } from '@subrent/shared';
import { Bell, CalendarDays, FileText, MessageCircle, Plus, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { cn } from '@/lib/utils';
import { PageHeader } from '../components/ui';
import { fmtDate, fmtDayMonth } from '../data/format';
import { useDwellData } from '../data/derive';

interface Rule {
  id: string;
  title: string;
  when: string;
  channel: 'WhatsApp' | 'SMS' | 'Email';
  on: boolean;
}

const DEFAULT_RULES: Rule[] = [
  { id: 'rent', title: 'Rent is due', when: '3 days before', channel: 'WhatsApp', on: true },
  { id: 'ending', title: 'Tenancy is ending', when: '14 days before', channel: 'WhatsApp', on: true },
  { id: 'lease', title: 'Lease renewal decision', when: '90 days before', channel: 'Email', on: true },
  { id: 'vacant', title: 'Room is still empty', when: 'Every Monday', channel: 'SMS', on: false },
];

const WHEN_OPTIONS = ['3 days before', '14 days before', '30 days before', '60 days before', '90 days before', 'Every Monday'];
const CHANNEL_OPTIONS: Rule['channel'][] = ['WhatsApp', 'SMS', 'Email'];
const KEY = 'dwell.reminders.v1';
const FIELD = 'flex flex-col gap-1.5 text-[13px] font-bold';

export function RemindersPage() {
  const data = useDwellData();
  const [rules, setRules] = useState<Rule[]>(() => {
    try {
      const saved = window.localStorage.getItem(KEY);
      return saved ? (JSON.parse(saved) as Rule[]) : DEFAULT_RULES;
    } catch {
      return DEFAULT_RULES;
    }
  });
  const [adding, setAdding] = useState(false);
  const [title, setTitle] = useState('');
  const [when, setWhen] = useState('14 days before');
  const [channel, setChannel] = useState<Rule['channel']>('WhatsApp');

  useEffect(() => {
    try {
      window.localStorage.setItem(KEY, JSON.stringify(rules));
    } catch {
      /* private mode */
    }
  }, [rules]);

  if (!data) return <p className="p-4 text-sm text-mu">Loading…</p>;

  const active = rules.filter((rule) => rule.on).length;
  const tenant = data.primaryTenant;
  const room = data.primaryRoom;
  const message = tenant && room
    ? `Hi ${tenant.name.split(' ')[0]}, your rent of ${(room.current?.rentAmount ?? 0) / 100} GHS for ${room.unit.name} is due soon. Please send it by the due date. Thank you.`
    : 'Hi, a quick reminder about your rent. Thank you.';

  function addRule(event: FormEvent) {
    event.preventDefault();
    setRules((current) => [{ id: `custom-${Date.now()}`, title, when, channel, on: true }, ...current]);
    setTitle('');
    setAdding(false);
  }

  const whenItems = WHEN_OPTIONS.map((value) => ({ label: value, value }));
  const channelItems = CHANNEL_OPTIONS.map((value) => ({ label: value, value }));

  return (
    <div className="flex flex-col gap-11 font-sans text-tx max-[900px]:gap-[26px]">
      <PageHeader
        title="Reminders"
        subtitle={`${active} active · queued messages that send themselves.`}
        action={
          <Button variant="gold" onClick={() => setAdding((open) => !open)}>
            <Plus className="size-[18px]" strokeWidth={2.4} />
            {adding ? 'Close' : 'New reminder'}
          </Button>
        }
      />

      <section className="grid grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] gap-6 max-[900px]:grid-cols-1">
        <div className="flex flex-col gap-3.5 rounded-[28px] bg-bone p-8 text-bink">
          <span className="text-xs font-semibold tracking-[0.01em] text-bmu">Next message</span>
          <span className="font-display text-[40px] leading-[1.05] font-extrabold">
            {data.events[0] ? fmtDate(data.events[0].date) : 'Nothing queued'}
          </span>
          <span className="text-bmu">
            {data.events[0]
              ? `${data.events[0].title} · ${data.events[0].subtitle}`
              : 'Add a tenancy and Dwell will queue the rent and move-out reminders.'}
          </span>
          <div className="mt-1 flex flex-col gap-1 rounded-[18px_18px_18px_4px] bg-[#d8f5cf] px-[18px] py-4 text-[13px] leading-[1.45] text-[#14361a]">
            <span className="text-[10px] font-extrabold tracking-[0.05em] uppercase opacity-65">WhatsApp preview</span>
            <span>{message}</span>
          </div>
          <div className="mt-auto flex flex-wrap gap-3.5">
            <a
              className={buttonVariants({ variant: 'dark' })}
              href={`https://wa.me/?text=${encodeURIComponent(message)}`}
              target="_blank"
              rel="noreferrer"
            >
              Open WhatsApp
            </a>
            <Button variant="bone" onClick={() => setAdding(true)}>Edit message</Button>
          </div>
        </div>

        <Card className="gap-3.5 p-[30px]">
          <span className="text-xs font-semibold tracking-[0.01em] text-mu">Queued</span>
          {data.events.slice(0, 5).map((event, index) => (
            <div
              key={event.id}
              className={cn('flex items-center gap-3.5 px-1 py-[13px]', index > 0 && 'border-t border-ln')}
            >
              <span
                className={cn(
                  'flex size-9 shrink-0 items-center justify-center rounded-xl',
                  index === 0 ? 'bg-gold text-ink' : 'bg-s2 text-tx',
                )}
              >
                {index === 0 ? (
                  <Bell className="size-[17px]" strokeWidth={1.8} />
                ) : (
                  <CalendarDays className="size-[17px]" strokeWidth={1.8} />
                )}
              </span>
              <span className="flex flex-1 flex-col">
                <b>{event.title}</b>
                <span className="text-[13px] text-mu">{event.subtitle}</span>
              </span>
              <span className="text-right">
                <b>{fmtDayMonth(event.date)}</b>
                <span className="block text-[13px] text-mu">{fmtDate(addDays(event.date, -3))}</span>
              </span>
            </div>
          ))}
        </Card>
      </section>

      {adding && (
        <Card className="p-6">
          <form className="flex flex-col gap-3.5" onSubmit={addRule}>
            <div className="mb-4 flex items-baseline justify-between gap-3">
              <h2 className="font-display text-2xl font-bold tracking-[-0.025em]">New reminder</h2>
            </div>
            <div className={FIELD}>
              <Label htmlFor="reminder-title">What is it for?</Label>
              <Input
                id="reminder-title"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder="e.g. Ask Ama if she is staying"
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className={FIELD}>
                <Label htmlFor="reminder-when">When</Label>
                <Select value={when} onValueChange={(value) => { if (value) setWhen(value); }} items={whenItems}>
                  <SelectTrigger id="reminder-when"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {whenItems.map((option) => (
                      <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className={FIELD}>
                <Label htmlFor="reminder-channel">Send by</Label>
                <Select
                  value={channel}
                  onValueChange={(value) => { if (value) setChannel(value as Rule['channel']); }}
                  items={channelItems}
                >
                  <SelectTrigger id="reminder-channel"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {channelItems.map((option) => (
                      <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <Button type="submit" variant="gold" className="self-start">Add reminder</Button>
          </form>
        </Card>
      )}

      <section>
        <div className="mb-4 flex items-baseline justify-between gap-3">
          <h2 className="font-display text-[30px] font-bold tracking-[-0.025em] max-[900px]:text-[25px]">Rules</h2>
          <Badge>{rules.length}</Badge>
        </div>
        <Card className="p-2">
          {rules.map((rule, index) => (
            <div
              key={rule.id}
              className={cn('flex items-center gap-3.5 px-1 py-[13px]', index > 0 && 'border-t border-ln')}
            >
              <span
                className={cn(
                  'flex size-9 shrink-0 items-center justify-center rounded-xl',
                  rule.on ? 'bg-gold text-ink' : 'bg-s2 text-mu',
                )}
              >
                {rule.channel === 'WhatsApp' ? (
                  <MessageCircle className="size-[17px]" strokeWidth={1.8} />
                ) : rule.channel === 'Email' ? (
                  <FileText className="size-[17px]" strokeWidth={1.8} />
                ) : (
                  <Bell className="size-[17px]" strokeWidth={1.8} />
                )}
              </span>
              <span className="flex flex-1 flex-col">
                <b>{rule.title}</b>
                <span className="text-[13px] text-mu">{rule.when} · {rule.channel}</span>
              </span>
              <Switch
                checked={rule.on}
                onCheckedChange={() =>
                  setRules((current) => current.map((item) => item.id === rule.id ? { ...item, on: !item.on } : item))
                }
                aria-label={`${rule.title} reminder`}
              />
              <Button
                variant="outline"
                size="sm"
                className="w-9 px-0"
                aria-label={`Delete ${rule.title}`}
                onClick={() => setRules((current) => current.filter((item) => item.id !== rule.id))}
              >
                <Trash2 className="size-[15px]" strokeWidth={1.8} />
              </Button>
            </div>
          ))}
        </Card>
      </section>
    </div>
  );
}
