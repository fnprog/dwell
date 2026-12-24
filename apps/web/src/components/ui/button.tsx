import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-full border px-5 text-sm font-semibold whitespace-nowrap transition-[transform,background-color,border-color,color] duration-200 ease-[cubic-bezier(0.3,0.7,0.2,1)] outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold active:scale-95 disabled:pointer-events-none disabled:opacity-55 [&_svg]:pointer-events-none [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        outline: 'border-ln bg-transparent text-tx hover:border-[#4b473d] hover:bg-s2',
        gold: 'border-gold bg-gold text-ink hover:border-[#ffc548] hover:bg-[#ffc548]',
        dark: 'border-bink bg-bink text-bone hover:border-[#2c2921] hover:bg-[#2c2921]',
        ghost: 'border-transparent bg-transparent text-tx hover:bg-s2',
        danger: 'border-[#5c2b2e] bg-transparent text-[#ff9c8c] hover:border-[#5c2b2e] hover:bg-[#3f1b16]',
        bone: 'border-[#cfc9b8] bg-transparent text-bink hover:border-[#cfc9b8] hover:bg-[#e6e0d0]',
      },
      size: {
        default: 'min-h-11 px-5',
        sm: 'min-h-9 px-3.5 text-[13px]',
        lg: 'min-h-[52px] px-6 text-[15px] font-bold',
        icon: 'size-11 p-0',
      },
    },
    defaultVariants: {
      variant: 'outline',
      size: 'default',
    },
  },
);

function Button({
  className,
  variant,
  size,
  type = 'button',
  ...props
}: React.ComponentProps<'button'> & VariantProps<typeof buttonVariants>) {
  return (
    <button
      data-slot="button"
      type={type}
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  );
}

export { Button, buttonVariants };
