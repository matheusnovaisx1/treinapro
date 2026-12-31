'use client';

import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[0.875rem] text-sm font-medium transition-[transform,background-color,filter,color] duration-100 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        default: 'bg-primary text-primary-foreground font-bold hover:brightness-125',
        accent: 'bg-accent text-accent-foreground font-bold hover:brightness-110',
        gold: 'bg-gold text-gold-foreground font-bold hover:brightness-105',
        success: 'bg-success text-success-foreground font-bold hover:brightness-105',
        destructive: 'bg-destructive text-destructive-foreground font-bold hover:bg-destructive/90',
        // Ação secundária: uma superfície mais clara, que funciona sobre o fundo e sobre um card.
        outline: 'bg-foreground/10 font-bold hover:bg-foreground/15',
        secondary: 'bg-foreground/10 font-bold hover:bg-foreground/15',
        ghost: 'font-bold hover:bg-foreground/10',
        link: 'text-accent underline-offset-4 hover:underline',
      },
      size: {
        default: 'h-11 px-5 py-2',
        sm: 'h-10 rounded-xl px-3.5 text-[0.8125rem]',
        lg: 'h-14 rounded-2xl px-8 text-base font-extrabold',
        icon: 'h-11 w-11',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : 'button';
    return <Comp className={cn(buttonVariants({ variant, size, className }))} ref={ref} {...props} />;
  }
);
Button.displayName = 'Button';

export { Button, buttonVariants };
