import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-bold transition-colors focus:outline-none',
  {
    variants: {
      variant: {
        // Etiqueta informa, não chama: cor no texto e um fundo leve da mesma cor.
        default: 'bg-foreground/10 text-foreground',
        accent: 'bg-accent/15 text-accent',
        secondary: 'bg-foreground/10 text-muted-foreground',
        success: 'bg-success/15 text-success',
        gold: 'bg-gold/15 text-gold',
        fire: 'bg-gradient-to-r from-accent to-[hsl(var(--fire-end))] text-accent-foreground',
        outline: 'bg-foreground/10 text-muted-foreground',
        destructive: 'bg-destructive/15 text-destructive',
      },
    },
    defaultVariants: { variant: 'default' },
  }
);

export interface BadgeProps extends React.HTMLAttributes<HTMLDivElement>, VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return <div className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { Badge, badgeVariants };
