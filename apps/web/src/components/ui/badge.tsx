import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex min-h-7 items-center gap-1.5 rounded-full px-3 text-xs font-semibold whitespace-nowrap',
  {
    variants: {
      tone: {
        default: 'bg-s3 text-tx',
        ok: 'bg-[#12372a] text-mint',
        warn: 'bg-[#3b2b07] text-[#ffcb5c]',
        bad: 'bg-[#3f1b16] text-[#ff9c8c]',
        sky: 'bg-[#17283b] text-sky',
        gold: 'bg-gold text-ink',
      },
    },
    defaultVariants: {
      tone: 'default',
    },
  },
);

function Badge({
  className,
  tone,
  ...props
}: React.ComponentProps<'span'> & VariantProps<typeof badgeVariants>) {
  return (
    <span
      data-slot="badge"
      className={cn(badgeVariants({ tone }), className)}
      {...props}
    />
  );
}

export { Badge, badgeVariants };
