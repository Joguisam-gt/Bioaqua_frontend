import type * as React from 'react';

import { cn } from '~/lib/utils';

export const fieldClasses =
  'w-full border border-input bg-surface px-3 text-base font-light text-foreground placeholder:text-muted aria-invalid:border-destructive aria-invalid:border-2 disabled:cursor-not-allowed disabled:opacity-50';

function Input({ className, type = 'text', ...props }: React.ComponentProps<'input'>) {
  return <input type={type} className={cn(fieldClasses, 'h-11', className)} {...props} />;
}

export { Input };
