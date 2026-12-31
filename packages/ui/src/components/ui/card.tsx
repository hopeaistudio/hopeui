// SPDX-License-Identifier: MIT
'use client';

import { mergeProps } from '@base-ui/react/merge-props';
import { useRender } from '@base-ui/react/use-render';
import * as React from 'react';
import { resolveRenderProps, type PolymorphicProps } from '../../lib/render-bridge.js';
import { cn } from '../../lib/utils.js';

/** Props for the Card surface container supporting both `render` and legacy `asChild`. */
export interface CardProps
  extends React.HTMLAttributes<HTMLDivElement>, Pick<PolymorphicProps, 'asChild' | 'render'> {}

/** Elevated panel surface container with optional `render` or `asChild` composition. */
export const Card = React.forwardRef<HTMLDivElement, CardProps>(function Card(
  { className, asChild = false, render, children, ...props },
  ref,
) {
  const resolved = resolveRenderProps({ asChild, render, children });
  return useRender({
    defaultTagName: 'div',
    render: resolved.render,
    ref,
    props: mergeProps<'div'>(
      { className: cn('rounded-md border border-line bg-panel text-fg shadow-sm', className) },
      { ...props, children: resolved.children },
    ),
  });
});
Card.displayName = 'Card';

/** Top header slot of a Card containing CardTitle and CardDescription. */
export const CardHeader = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  function CardHeader({ className, ...props }, ref) {
    return <div ref={ref} className={cn('flex flex-col gap-1.5 p-5', className)} {...props} />;
  },
);
CardHeader.displayName = 'CardHeader';

/** Semantic heading rendered inside CardHeader. */
export const CardTitle = React.forwardRef<
  HTMLHeadingElement,
  React.HTMLAttributes<HTMLHeadingElement>
>(function CardTitle({ className, children, ...props }, ref) {
  return (
    <h3
      ref={ref}
      className={cn('text-base font-semibold leading-tight tracking-tight text-fg', className)}
      {...props}
    >
      {children}
    </h3>
  );
});
CardTitle.displayName = 'CardTitle';

/** Muted supporting description rendered inside CardHeader. */
export const CardDescription = React.forwardRef<
  HTMLParagraphElement,
  React.HTMLAttributes<HTMLParagraphElement>
>(function CardDescription({ className, ...props }, ref) {
  return <p ref={ref} className={cn('text-sm text-fg-muted', className)} {...props} />;
});
CardDescription.displayName = 'CardDescription';

/** Main body container of a Card. */
export const CardContent = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  function CardContent({ className, ...props }, ref) {
    return <div ref={ref} className={cn('p-5 pt-0', className)} {...props} />;
  },
);
CardContent.displayName = 'CardContent';

/** Bottom action row aligned to the trailing edge of a Card. */
export const CardFooter = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  function CardFooter({ className, ...props }, ref) {
    return (
      <div
        ref={ref}
        className={cn('flex items-center justify-end gap-2 p-5 pt-0', className)}
        {...props}
      />
    );
  },
);
CardFooter.displayName = 'CardFooter';
