import * as React from 'react';
import { Switch as SwitchPrimitive } from '@base-ui/react/switch';
import { cn } from '@/lib/utils';

function Switch({ className, ...props }: React.ComponentProps<typeof SwitchPrimitive.Root>) {
  return (
    <SwitchPrimitive.Root
      data-slot="switch"
      className={cn(
        'group relative inline-flex h-11 w-14 shrink-0 cursor-pointer items-center border-0 bg-transparent p-0 outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold disabled:cursor-not-allowed disabled:opacity-50',
        className,
      )}
      {...props}
    >
      <span
        aria-hidden="true"
        className="absolute top-2 left-0 h-7 w-14 rounded-full border border-ln bg-s3 transition-colors group-data-checked:border-gold group-data-checked:bg-gold"
      />
      <SwitchPrimitive.Thumb
        data-slot="switch-thumb"
        className="absolute top-3 left-1 size-5 rounded-full bg-mu transition-[translate,background-color] duration-300 ease-[cubic-bezier(0.3,1.4,0.4,1)] group-data-checked:translate-x-7 group-data-checked:bg-ink"
      />
    </SwitchPrimitive.Root>
  );
}

export { Switch };
