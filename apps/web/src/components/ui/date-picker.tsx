import * as React from 'react';
import { Popover as PopoverPrimitive } from '@base-ui/react/popover';
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import { todayLocal } from '@subrent/shared';
import { cn } from '@/lib/utils';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DOW = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

function toISO(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function parseParts(value: string): { y: number; m: number; d: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  return { y: Number(match[1]), m: Number(match[2]), d: Number(match[3]) };
}

function displayDate(value: string): string {
  const parts = parseParts(value);
  if (!parts) return '';
  return `${parts.d} ${SHORT_MONTHS[parts.m - 1]} ${parts.y}`;
}

export function DatePicker({
  id,
  value,
  onChange,
  className,
  placeholder = 'Choose a date',
}: {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  className?: string;
  placeholder?: string;
}) {
  const [open, setOpen] = React.useState(false);
  const today = todayLocal();
  const [view, setView] = React.useState(() => {
    const base = parseParts(value) ?? parseParts(today) ?? { y: 2026, m: 1, d: 1 };
    return { y: base.y, m: base.m };
  });

  React.useEffect(() => {
    if (!open) return;
    const base = parseParts(value) ?? parseParts(today) ?? { y: 2026, m: 1, d: 1 };
    setView({ y: base.y, m: base.m });
  }, [open, value, today]);

  const firstDow = new Date(Date.UTC(view.y, view.m - 1, 1, 12)).getUTCDay();
  const days = Array.from({ length: 42 }, (_, index) => {
    const date = new Date(Date.UTC(view.y, view.m - 1, index - firstDow + 1, 12));
    return {
      iso: toISO(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate()),
      day: date.getUTCDate(),
      inMonth: date.getUTCMonth() === view.m - 1,
    };
  });

  function shiftMonth(delta: number) {
    const next = new Date(Date.UTC(view.y, view.m - 1 + delta, 1, 12));
    setView({ y: next.getUTCFullYear(), m: next.getUTCMonth() + 1 });
  }

  function choose(next: string) {
    onChange(next);
    setOpen(false);
  }

  return (
    <PopoverPrimitive.Root open={open} onOpenChange={setOpen}>
      <PopoverPrimitive.Trigger
        id={id}
        type="button"
        data-sheet-field
        className={cn(
          'flex h-[52px] w-full cursor-pointer items-center justify-between gap-2 rounded-2xl border border-ln bg-s2 px-4 text-left text-[17px] text-tx outline-none transition-colors hover:border-[#4b473d] focus-visible:border-gold',
          className,
        )}
      >
        <span className={value ? undefined : 'text-[#7d786b]'}>{value ? displayDate(value) : placeholder}</span>
        <CalendarDays className="size-[18px] shrink-0 text-mu" strokeWidth={1.8} />
      </PopoverPrimitive.Trigger>
      <PopoverPrimitive.Portal>
        <PopoverPrimitive.Positioner className="z-[85] outline-none" sideOffset={6} align="start">
          <PopoverPrimitive.Popup className="w-[286px] origin-[var(--transform-origin)] rounded-2xl border border-ln bg-s1 p-3 text-tx shadow-[0_18px_50px_rgba(0,0,0,0.55)] outline-none transition-[opacity,transform] duration-150 ease-out data-ending-style:scale-[0.98] data-ending-style:opacity-0 data-starting-style:scale-[0.98] data-starting-style:opacity-0">
            <div className="mb-2 flex items-center justify-between gap-2">
              <button
                type="button"
                aria-label="Previous month"
                className="flex size-8 cursor-pointer items-center justify-center rounded-full border-0 bg-transparent text-tx hover:bg-s3"
                onClick={() => shiftMonth(-1)}
              >
                <ChevronLeft className="size-4" strokeWidth={1.8} />
              </button>
              <span className="text-sm font-semibold">
                {MONTHS[view.m - 1]} {view.y}
              </span>
              <button
                type="button"
                aria-label="Next month"
                className="flex size-8 cursor-pointer items-center justify-center rounded-full border-0 bg-transparent text-tx hover:bg-s3"
                onClick={() => shiftMonth(1)}
              >
                <ChevronRight className="size-4" strokeWidth={1.8} />
              </button>
            </div>
            <div className="grid grid-cols-7 text-center text-[11px] font-semibold text-mu">
              {DOW.map((day, index) => (
                <span key={`${day}-${index}`} className="py-1">{day}</span>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-y-1 text-center">
              {days.map((cell) => {
                const selected = value === cell.iso;
                const isToday = today === cell.iso;
                return (
                  <button
                    type="button"
                    key={cell.iso}
                    aria-label={cell.iso}
                    aria-pressed={selected}
                    className={cn(
                      'mx-auto flex size-9 cursor-pointer items-center justify-center rounded-full border-0 bg-transparent text-sm font-medium transition-colors hover:bg-s3',
                      !cell.inMonth && 'text-mu opacity-50',
                      isToday && !selected && 'ring-1 ring-gold',
                      selected && 'bg-gold font-bold text-ink hover:bg-gold',
                    )}
                    onClick={() => choose(cell.iso)}
                  >
                    {cell.day}
                  </button>
                );
              })}
            </div>
            <div className="mt-2 flex items-center justify-between border-t border-ln pt-2">
              <button
                type="button"
                className="cursor-pointer border-0 bg-transparent px-1 text-xs font-semibold text-gold"
                onClick={() => choose(today)}
              >
                Today
              </button>
              <span className="text-xs text-mu">{displayDate(today)}</span>
            </div>
          </PopoverPrimitive.Popup>
        </PopoverPrimitive.Positioner>
      </PopoverPrimitive.Portal>
    </PopoverPrimitive.Root>
  );
}
