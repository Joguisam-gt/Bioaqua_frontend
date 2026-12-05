import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import * as React from 'react';

import { cn } from '~/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap border font-medium transition-colors disabled:pointer-events-none disabled:opacity-50 aria-busy:cursor-progress',
  {
    variants: {
      variant: {
        primary: 'border-ink bg-ink text-background hover:bg-ink-surface',
        secondary: 'border-ink bg-transparent text-foreground hover:bg-ink hover:text-background',
        // Champán: solo sobre fondos oscuros.
        accent: 'border-accent bg-accent text-ink hover:bg-transparent hover:text-accent',
        // Contorno champán para fondos oscuros.
        'accent-outline': 'border-accent bg-transparent text-accent hover:bg-accent hover:text-ink',
        ghost: 'border-transparent bg-transparent text-foreground hover:bg-line/60',
        link: 'border-transparent bg-transparent px-0 text-foreground underline underline-offset-4 hover:text-muted',
      },
      size: {
        sm: 'h-9 px-4 text-xs tracking-wide-nav uppercase',
        md: 'h-11 px-6 text-sm',
        lg: 'h-12 px-8 text-sm tracking-wide-nav uppercase',
      },
    },
    defaultVariants: { variant: 'primary', size: 'md' },
  },
);

type ButtonProps = React.ComponentProps<'button'> &
  VariantProps<typeof buttonVariants> & { asChild?: boolean; loading?: boolean };

function Button({
  className,
  variant,
  size,
  asChild = false,
  loading = false,
  disabled,
  children,
  ...props
}: ButtonProps) {
  const classes = cn(buttonVariants({ variant, size }), className);
  if (asChild) {
    return (
      <Slot className={classes} {...props}>
        {children}
      </Slot>
    );
  }
  return (
    <button
      type="button"
      className={classes}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading && (
        <span
          aria-hidden="true"
          className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent"
        />
      )}
      {children}
    </button>
  );
}

export { Button, buttonVariants };
