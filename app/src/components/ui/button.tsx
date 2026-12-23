import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import * as React from 'react';

import { cn } from '@/lib/utils';

const buttonVariants = cva(
  [
    'inline-flex items-center justify-center gap-2 whitespace-nowrap',
    'font-(family-name:--font-ui) font-bold rounded-lg select-none cursor-pointer',
    'transition-[transform,background-color,filter] duration-150 ease-out',
    'disabled:pointer-events-none disabled:opacity-40',
    '[&_svg]:pointer-events-none [&_svg:not([class*="size-"])]:size-4 shrink-0 [&_svg]:shrink-0',
    'aria-invalid:border-destructive',
    'active:translate-y-0.5',
  ].join(' '),
  {
    variants: {
      variant: {
        default: 'border-3 border-line bg-primary text-primary-foreground hover:brightness-108',
        destructive:
          'border-3 border-line bg-destructive text-primary-foreground hover:brightness-108',
        outline: 'border-3 border-line bg-background text-foreground hover:bg-accent',
        secondary: 'border-3 border-line bg-cyan text-foreground hover:brightness-108',
        ghost: 'text-foreground hover:bg-accent hover:text-accent-foreground',
        link: 'rounded-sm text-link underline-offset-4 hover:underline active:translate-y-0',
      },
      size: {
        default: 'h-11 px-5 text-base has-[>svg]:px-4',
        sm: 'h-9 px-3 text-sm has-[>svg]:px-2.5',
        lg: 'min-h-14 rounded-xl px-7 py-2 text-xl has-[>svg]:px-6',
        icon: 'size-11 p-0',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
);

function Button({
  className,
  variant,
  size,
  asChild = false,
  ...props
}: React.ComponentProps<'button'> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean;
  }) {
  const Comp = asChild ? Slot : 'button';

  return (
    <Comp
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export { Button, buttonVariants };
