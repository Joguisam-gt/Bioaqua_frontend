import type * as React from 'react';

import { cn } from '~/lib/utils';

function Label({ className, ...props }: React.ComponentProps<'label'>) {
  // eslint-disable-next-line jsx-a11y/label-has-associated-control -- se asocia con htmlFor desde FormField
  return <label className={cn('text-sm font-normal text-foreground', className)} {...props} />;
}

export { Label };
