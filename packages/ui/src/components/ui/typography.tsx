// SPDX-License-Identifier: MIT
'use client';

import { cva, type VariantProps } from 'class-variance-authority';
import * as React from 'react';
import { cn } from '../../lib/utils.js';

/** CVA class generator for {@link Heading} visual size variants. */
export const headingVariants = cva('font-semibold tracking-tight text-fg', {
  variants: {
    size: {
      xs: 'text-xs leading-snug',
      sm: 'text-sm leading-snug',
      md: 'text-base leading-snug',
      lg: 'text-lg leading-tight',
      xl: 'text-xl leading-tight',
      '2xl': 'text-2xl leading-tight',
      '3xl': 'text-3xl leading-tight',
    },
  },
  defaultVariants: {
    size: '2xl',
  },
});

type HeadingSize = NonNullable<VariantProps<typeof headingVariants>['size']>;

const DEFAULT_HEADING_SIZE: Record<1 | 2 | 3 | 4 | 5 | 6, HeadingSize> = {
  1: '3xl',
  2: '2xl',
  3: 'xl',
  4: 'lg',
  5: 'md',
  6: 'sm',
};

/** Props for the semantic {@link Heading} component decoupling outline level from visual size. */
export interface HeadingProps
  extends React.HTMLAttributes<HTMLHeadingElement>, VariantProps<typeof headingVariants> {
  level?: 1 | 2 | 3 | 4 | 5 | 6;
}

/** Semantic heading element (h1 through h6) with independent visual sizing. */
export const Heading = React.forwardRef<HTMLHeadingElement, HeadingProps>(function Heading(
  { level = 2, size, className, children, ...props },
  ref,
) {
  const resolvedSize = size ?? DEFAULT_HEADING_SIZE[level];
  const classes = cn(headingVariants({ size: resolvedSize }), className);

  switch (level) {
    case 1:
      return (
        <h1 ref={ref} className={classes} {...props}>
          {children}
        </h1>
      );
    case 3:
      return (
        <h3 ref={ref} className={classes} {...props}>
          {children}
        </h3>
      );
    case 4:
      return (
        <h4 ref={ref} className={classes} {...props}>
          {children}
        </h4>
      );
    case 5:
      return (
        <h5 ref={ref} className={classes} {...props}>
          {children}
        </h5>
      );
    case 6:
      return (
        <h6 ref={ref} className={classes} {...props}>
          {children}
        </h6>
      );
    case 2:
    default:
      return (
        <h2 ref={ref} className={classes} {...props}>
          {children}
        </h2>
      );
  }
});
Heading.displayName = 'Heading';

/** CVA class generator for {@link Text} size and semantic tone variants. */
export const textVariants = cva('leading-normal', {
  variants: {
    size: {
      xs: 'text-xs',
      sm: 'text-sm',
      md: 'text-base',
      lg: 'text-lg',
    },
    tone: {
      default: 'text-fg',
      muted: 'text-fg-muted',
      faint: 'text-fg-faint',
      primary: 'text-primary-text',
      success: 'text-ok',
      warning: 'text-warning',
      danger: 'text-destructive',
    },
  },
  defaultVariants: {
    size: 'sm',
    tone: 'default',
  },
});

/** Props for the {@link Text} body copy primitive supporting p, span, or div output. */
export interface TextProps
  extends React.HTMLAttributes<HTMLElement>, VariantProps<typeof textVariants> {
  as?: 'p' | 'span' | 'div';
}

/** Accessible body text primitive with semantic tone tokens and configurable block or inline tag. */
export const Text = React.forwardRef<HTMLElement, TextProps>(function Text(
  { as, size, tone, className, children, ...props },
  ref,
) {
  const classes = cn(textVariants({ size, tone }), className);

  if (as === 'span') {
    return (
      <span ref={ref as React.Ref<HTMLSpanElement>} className={classes} {...props}>
        {children}
      </span>
    );
  }

  if (as === 'div') {
    return (
      <div ref={ref as React.Ref<HTMLDivElement>} className={classes} {...props}>
        {children}
      </div>
    );
  }

  return (
    <p ref={ref as React.Ref<HTMLParagraphElement>} className={classes} {...props}>
      {children}
    </p>
  );
});
Text.displayName = 'Text';

/** Props for the inline {@link Code} typography primitive. */
export type CodeProps = React.HTMLAttributes<HTMLElement>;

/** Inline monospaced code element styled with high-contrast panel background and border. */
export const Code = React.forwardRef<HTMLElement, CodeProps>(function Code(
  { className, ...props },
  ref,
) {
  return (
    <code
      ref={ref}
      className={cn(
        'rounded-sm border border-line bg-panel-2 px-1.5 py-0.5 font-mono text-xs text-fg',
        className,
      )}
      {...props}
    />
  );
});
Code.displayName = 'Code';

/** Props for the {@link Kbd} keyboard shortcut keycap primitive. */
export type KbdProps = React.HTMLAttributes<HTMLElement>;

/** Semantic keyboard keycap element styled for inline shortcut hints. */
export const Kbd = React.forwardRef<HTMLElement, KbdProps>(function Kbd(
  { className, ...props },
  ref,
) {
  return (
    <kbd
      ref={ref}
      className={cn(
        'inline-flex min-w-5 items-center justify-center rounded-sm border border-line bg-panel-2 px-1.5 py-0.5 font-mono text-xs font-medium text-fg shadow-xs',
        className,
      )}
      {...props}
    />
  );
});
Kbd.displayName = 'Kbd';
