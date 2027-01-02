// SPDX-License-Identifier: MIT

import * as React from 'react';
import { cn } from '../../lib/utils.js';

/** Responsive 1/2/3-column CSS grid layout for form controls. */
export const FormGrid = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  function FormGrid({ className, ...props }, ref) {
    return (
      <div
        ref={ref}
        className={cn('grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3', className)}
        {...props}
      />
    );
  },
);
FormGrid.displayName = 'FormGrid';

/** Full-width row wrapper spanning all columns inside a FormGrid. */
export const FormRowFull = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  function FormRowFull({ className, ...props }, ref) {
    return <div ref={ref} className={cn('col-span-full', className)} {...props} />;
  },
);
FormRowFull.displayName = 'FormRowFull';
