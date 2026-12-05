import type * as React from 'react';

import { cn } from '~/lib/utils';

import { fieldClasses } from './input';

function Select({ className, ...props }: React.ComponentProps<'select'>) {
  return <select className={cn(fieldClasses, 'h-11', className)} {...props} />;
}

export { Select };
