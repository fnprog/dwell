import * as React from 'react';
import { cn } from '@/lib/utils';

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
  className,
}: {
  options: { value: T; label: React.ReactNode }[];
  value: T;
  onChange: (value: T) => void;
  ariaLabel: string;
  className?: string;
}) {
  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className={cn(
        'inline-flex gap-0.5 rounded-full border border-ln bg-s1 p-1',
        className,
      )}
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={value === option.value}
          onClick={() => onChange(option.value)}
          className={cn(
            'min-h-[34px] cursor-pointer rounded-full border-0 bg-transparent px-3.5 text-[13px] font-semibold text-mu transition-colors hover:text-tx',
            value === option.value && 'bg-s3 text-tx hover:text-tx',
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
