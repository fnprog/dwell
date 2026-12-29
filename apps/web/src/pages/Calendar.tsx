import { Link } from '@tanstack/react-router';
import { useState } from 'react';
import { Bell, CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Segmented } from '@/components/ui/segmented';
import { PageHeader } from '../components/ui';
import { addMonths, monthMatrix, useDwellData, type DiaryEvent } from '../data/derive';
import { dueIn, fmtDate, fmtDayMonth, fmtMonthYear } from '../data/format';

const DOW = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const TONES: Record<string, { bg: string; fg: string }> = {
  gold: { bg: '#3b2b07', fg: '#ffcb5c' },
  mint: { bg: '#12372a', fg: '#62e6b1' },
  coral: { bg: '#3f1b16', fg: '#ff9c8c' },
  sky: { bg: '#17283b', fg: '#8cbfff' },
  ink: { bg: 'var(--s3)', fg: 'var(--tx)' },
  mu: { bg: 'var(--s3)', fg: 'var(--mu)' },
};

export function CalendarPage() {
  const data = useDwellData();
  const [cursor, setCursor] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [view, setView] = useState<'month' | 'agenda'>('month');

  if (!data) return <p className="p-4 text-sm text-mu">Loading…</p>;
  const cursorDate = cursor ?? data.today;
  const selectedDate = selected ?? data.today;
  const cells = monthMatrix(cursorDate);
  const byDate = new Map<string, DiaryEvent[]>();
  for (const event of data.events) {
    const list = byDate.get(event.date) ?? [];
    list.push(event);
    byDate.set(event.date, list);
  }
  const selectedEvents = byDate.get(selectedDate) ?? [];
  const monthEvents = data.events.filter((event) => event.date.slice(0, 7) === cursorDate.slice(0, 7));

  return (
    <div className="flex flex-col gap-11 font-sans text-tx max-[900px]:gap-[26px]">
      <PageHeader
        title="Calendar"
        subtitle="Rent days, move-ins, and the dates that creep up."
        action={
          <>
            <Segmented
              ariaLabel="View"
              value={view}
              onChange={setView}
              options={[
                { value: 'month', label: 'Month' },
                { value: 'agenda', label: 'Agenda' },
              ]}
              className="max-[900px]:justify-center max-[900px]:[&>button]:flex-1"
            />
            <Link
              to="/reminders"
              aria-label="Reminders"
              style={{ flex: '0 0 auto' }}
              className={cn(buttonVariants({ variant: 'gold' }), 'max-[900px]:size-11 max-[900px]:px-0')}
            >
              <Bell className="size-[17px]" strokeWidth={1.8} />
              <span className="max-[900px]:hidden">Reminders</span>
            </Link>
          </>
        }
      />

      <section className="grid grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)] items-start gap-6 max-[900px]:grid-cols-1">
        <Card className="p-7 max-[900px]:p-4">
          <div className="flex items-center justify-between gap-3 max-[900px]:flex-col max-[900px]:items-stretch max-[900px]:gap-3">
            <div className="flex min-w-0 items-center gap-2">
              <button
                type="button"
                className="flex size-12 shrink-0 cursor-pointer items-center justify-center rounded-full border border-ln bg-s1 text-tx transition-[transform,background-color] hover:bg-s2 active:scale-90 max-[900px]:size-10"
                aria-label="Previous month"
                onClick={() => setCursor(addMonths(cursorDate, -1))}
              >
                <ChevronLeft className="size-[18px]" strokeWidth={1.8} />
              </button>
              <button
                type="button"
                className="flex size-12 shrink-0 cursor-pointer items-center justify-center rounded-full border border-ln bg-s1 text-tx transition-[transform,background-color] hover:bg-s2 active:scale-90 max-[900px]:size-10"
                aria-label="Next month"
                onClick={() => setCursor(addMonths(cursorDate, 1))}
              >
                <ChevronRight className="size-[18px]" strokeWidth={1.8} />
              </button>
              <h2 className="ml-2 min-w-0 font-display text-[28px] font-extrabold max-[900px]:ml-1 max-[900px]:flex-1 max-[900px]:truncate max-[900px]:text-[22px]">{fmtMonthYear(cursorDate)}</h2>
            </div>
            <div className="flex items-center gap-2 max-[900px]:w-full max-[900px]:justify-between">
              <Button
                className="min-h-10 px-4 text-[13px] font-semibold text-mu hover:text-tx max-[900px]:min-h-9 max-[900px]:px-3 max-[900px]:text-xs"
                onClick={() => {
                  setCursor(data.today);
                  setSelected(data.today);
                }}
              >
                Today
              </Button>
              <Badge>{monthEvents.length} events</Badge>
            </div>
          </div>

          {view === 'month' ? (
            <div className="mt-4 grid grid-cols-7 gap-0.5 max-[640px]:gap-0">
              {DOW.map((day, index) => (
                <div className="py-2 text-center text-xs font-semibold text-mu" key={`${day}-${index}`}>
                  {day}
                </div>
              ))}
              {cells.map((cell) => {
                const dayEvents = byDate.get(cell.date) ?? [];
                const d = Number(cell.date.slice(8, 10));
                return (
                  <button
                    type="button"
                    key={cell.date}
                    className={[
                      'flex min-h-[108px] min-w-0 cursor-pointer flex-col items-start gap-1 rounded-[18px] border border-transparent bg-transparent p-2 text-left transition-[background-color,border-color,transform] hover:bg-s2 active:scale-[0.97] max-[900px]:min-h-[74px] max-[640px]:min-h-16 max-[640px]:rounded-xl max-[640px]:p-1',
                      !cell.inMonth && 'opacity-[0.38]',
                      selectedDate === cell.date && 'border-gold bg-s2',
                    ].join(' ')}
                    onClick={() => setSelected(cell.date)}
                    aria-label={`${fmtDate(cell.date)}, ${dayEvents.length} events`}
                  >
                    <span
                      className={[
                        'flex size-[30px] items-center justify-center rounded-full font-semibold max-[640px]:size-[26px] max-[640px]:text-xs',
                        cell.isToday && 'bg-gold text-ink',
                      ].join(' ')}
                    >
                      {d}
                    </span>
                    {dayEvents.slice(0, 2).map((event) => (
                      <span
                        key={event.id}
                        className="block max-w-full overflow-hidden text-ellipsis whitespace-nowrap rounded-lg px-2 py-[3px] text-[11px] font-bold max-[640px]:size-1.5 max-[640px]:rounded-full max-[640px]:p-0 max-[640px]:text-[0px]"
                        style={{ background: TONES[event.tone]?.bg, color: TONES[event.tone]?.fg }}
                      >
                        {event.title}
                      </span>
                    ))}
                    {dayEvents.length > 2 && (
                      <span className="pl-1.5 text-[10px] text-mu">+{dayEvents.length - 2}</span>
                    )}
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="mt-4 flex flex-col gap-2">
              {monthEvents.length === 0 && <p className="text-mu">Nothing this month.</p>}
              {monthEvents.map((event) => (
                <Link
                  key={event.id}
                  to={(event.to ?? '/calendar') as never}
                  params={event.params as never}
                  className="flex items-center justify-between gap-3.5 rounded-[18px] bg-s2 px-3 py-3.5"
                >
                  <span className="flex items-center gap-3.5">
                    <span
                      className="flex size-9 shrink-0 items-center justify-center rounded-xl"
                      style={{ background: TONES[event.tone]?.bg, color: TONES[event.tone]?.fg }}
                    >
                      <CalendarDays className="size-[17px]" strokeWidth={1.8} />
                    </span>
                    <span className="flex flex-col">
                      <b>{event.title}</b>
                      <span className="text-[13px] text-mu">{event.subtitle}</span>
                    </span>
                  </span>
                  <span className="text-right">
                    <b>{fmtDayMonth(event.date)}</b>
                    <span className="block text-[13px] text-mu">{dueIn(event.date, data.today)}</span>
                  </span>
                </Link>
              ))}
            </div>
          )}
        </Card>

        <div className="flex min-h-[480px] flex-col gap-4 rounded-[28px] bg-bone p-7 text-bink max-[900px]:min-h-0">
          <div className="flex items-center justify-between gap-3.5">
            <span className="font-display text-[30px] font-extrabold">{fmtDayMonth(selectedDate)}</span>
            <Badge className="bg-[rgba(26,24,19,0.1)] text-bink">{selectedEvents.length} events</Badge>
          </div>
          <p className="text-bmu">{fmtDate(selectedDate)}</p>
          {selectedEvents.length === 0 ? (
            <div className="flex flex-col items-start gap-2.5 rounded-[22px] bg-[#e9e3d3] p-[22px]">
              <span className="font-display text-[26px] font-extrabold">Nothing on this day.</span>
              <p className="text-bmu">A quiet day is a good day. Pick another date, or set a reminder.</p>
              <Link to="/reminders" className={buttonVariants({ variant: 'dark', className: 'mt-1' })}>
                Set a reminder
              </Link>
            </div>
          ) : (
            <div className="flex flex-col gap-2.5">
              {selectedEvents.map((event) => (
                <Link
                  key={event.id}
                  to={(event.to ?? '/calendar') as never}
                  params={event.params as never}
                  className="flex gap-3.5 rounded-[22px] bg-[#e9e3d3] p-4 text-bink"
                >
                  <span
                    className="flex size-11 shrink-0 items-center justify-center rounded-2xl"
                    style={{ background: TONES[event.tone]?.bg, color: TONES[event.tone]?.fg }}
                  >
                    <CalendarDays className="size-[21px]" strokeWidth={1.8} />
                  </span>
                  <span className="flex flex-1 flex-col">
                    <b>{event.title}</b>
                    <span className="text-[13px] text-bmu">{event.subtitle}</span>
                  </span>
                  <ChevronRight className="size-[18px] self-center text-bmu" strokeWidth={1.8} />
                </Link>
              ))}
            </div>
          )}

          <div className="mt-auto">
            <span className="text-xs font-semibold tracking-[0.01em] text-bmu">
              Later in {MONTHS[Number(cursorDate.slice(5, 7)) - 1]}
            </span>
            <div className="mt-2.5 flex flex-col gap-2.5">
              {monthEvents.slice(0, 3).map((event) => (
                <Link
                  key={`side-${event.id}`}
                  to={(event.to ?? '/calendar') as never}
                  params={event.params as never}
                  className="flex items-center justify-between gap-3.5 border-b border-[#d9d2c0] py-2"
                >
                  <span className="text-bmu">{fmtDayMonth(event.date)}</span>
                  <span className="text-right font-semibold">{event.title}</span>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
