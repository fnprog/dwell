import * as React from 'react';
import { cn } from '@/lib/utils';

function Card({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="card"
      className={cn('flex flex-col rounded-[28px] border border-ln bg-s1', className)}
      {...props}
    />
  );
}

export { Card };
