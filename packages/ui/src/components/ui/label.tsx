// SPDX-License-Identifier: MIT
'use client';

import * as React from 'react';
import { cn } from '../../lib/utils.js';

/** Accessible form field label supporting both htmlFor association and wrapped inputs. */
export const Label = React.forwardRef<
  HTMLLabelElement,
  React.LabelHTMLAttributes<HTMLLabelElement>
>(function Label({ className, htmlFor, children, ...props }, ref) {
  return (
    <label
      ref={ref}
      htmlFor={htmlFor}
      className={cn(
        'flex flex-col gap-1.5 text-sm font-medium text-fg peer-disabled:cursor-not-allowed peer-disabled:opacity-50',
        className,
      )}
      {...props}
    >
      {children}
    </label>
  );
});
Label.displayName = 'Label';
