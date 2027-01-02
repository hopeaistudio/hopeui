// SPDX-License-Identifier: MIT
'use client';

import { mergeProps } from '@base-ui/react/merge-props';
import { useRender } from '@base-ui/react/use-render';
import { cva, type VariantProps } from 'class-variance-authority';
import * as React from 'react';
import { resolveRenderProps, type PolymorphicProps } from '../../lib/render-bridge.js';
import { cn } from '../../lib/utils.js';

/** CVA class generator for Button variants and sizes. */
export const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-sm text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-canvas disabled:pointer-events-none disabled:opacity-50',
  {
    variants: {
      variant: {
        default: 'bg-primary text-on-primary hover:bg-primary-hover',
        outline: 'border border-line bg-panel text-fg hover:bg-panel-2',
        ghost: 'bg-transparent text-fg hover:bg-panel-2',
        link: 'bg-transparent text-primary-text underline-offset-4 hover:underline',
        destructive: 'bg-destructive text-on-primary hover:opacity-90',
      },
      size: {
        default: 'h-9 px-4 py-2',
        sm: 'h-8 px-3 text-xs',
        lg: 'h-10 px-6 text-base',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
);

/** Props for the Button primitive supporting both `render` and legacy `asChild` composition. */
export interface ButtonProps
  extends
    React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants>,
    Pick<PolymorphicProps, 'asChild' | 'render'> {}

/** Accessible button primitive with semantic variants, sizes, and `render`/`asChild` support. */
export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { className, variant, size, asChild = false, render, children, ...props },
  ref,
) {
  const resolved = resolveRenderProps({ asChild, render, children });
  return useRender({
    defaultTagName: 'button',
    render: resolved.render,
    ref,
    props: mergeProps<'button'>(
      { className: cn(buttonVariants({ variant, size }), className) },
      { ...props, children: resolved.children },
    ),
  });
});
Button.displayName = 'Button';
