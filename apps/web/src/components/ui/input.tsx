import * as React from 'react';
import { cn } from '@/lib/utils';

function Input({ className, type, ...props }: React.ComponentProps<'input'>) {
  return (
    <input
      data-slot="input"
      type={type}
      className={cn(
        'flex h-12 min-h-0 w-full rounded-2xl border border-ln bg-s2 px-4 py-0 text-[15px] font-normal text-tx outline-none transition-colors placeholder:text-[#7d786b] focus-visible:border-gold disabled:cursor-not-allowed disabled:opacity-50',
        className,
      )}
      {...props}
    />
  );
}

export { Input };
