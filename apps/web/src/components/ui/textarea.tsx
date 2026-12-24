import * as React from 'react';
import { cn } from '@/lib/utils';

function Textarea({ className, ...props }: React.ComponentProps<'textarea'>) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        'flex min-h-[110px] w-full resize-y rounded-2xl border border-ln bg-s2 px-4 py-3 text-[15px] font-normal text-tx outline-none transition-colors placeholder:text-[#7d786b] focus-visible:border-gold disabled:cursor-not-allowed disabled:opacity-50',
        className,
      )}
      {...props}
    />
  );
}

export { Textarea };
