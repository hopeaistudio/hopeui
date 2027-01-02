'use client';
// SPDX-License-Identifier: MIT

import { cn } from '@hopeui/ui/utils';
import * as React from 'react';

/** Typographic scale options for {@link Prose}. */
export type ProseSize = 'sm' | 'base' | 'lg';

/** Props for the semantic token-driven {@link Prose} documentation typography container. */
export interface ProseProps extends React.HTMLAttributes<HTMLDivElement> {
  /** Base font size and line-height scale (`'sm'`, `'base'`, or `'lg'`). Defaults to `'base'`. */
  size?: ProseSize;
}

const SIZE_CLASSES: Record<ProseSize, string> = {
  sm: 'text-sm leading-relaxed',
  base: 'text-base leading-7',
  lg: 'text-lg leading-8',
};

const HEADING_CLASSES = [
  '[&_h1]:mt-0 [&_h1]:mb-4 [&_h1]:scroll-mt-24 [&_h1]:text-3xl [&_h1]:font-bold [&_h1]:tracking-tight [&_h1]:text-fg',
  '[&_h2]:mt-8 [&_h2]:mb-3 [&_h2]:scroll-mt-24 [&_h2]:border-b [&_h2]:border-line [&_h2]:pb-2 [&_h2]:text-2xl [&_h2]:font-semibold [&_h2]:tracking-tight [&_h2]:text-fg',
  '[&_h3]:mt-6 [&_h3]:mb-2 [&_h3]:scroll-mt-24 [&_h3]:text-xl [&_h3]:font-semibold [&_h3]:tracking-tight [&_h3]:text-fg',
  '[&_h4]:mt-5 [&_h4]:mb-2 [&_h4]:scroll-mt-24 [&_h4]:text-base [&_h4]:font-semibold [&_h4]:text-fg',
];

const BODY_CLASSES = [
  '[&_p]:my-4 [&_p]:text-fg [&_strong]:font-semibold [&_strong]:text-fg',
  '[&_ul]:my-4 [&_ul]:list-disc [&_ul]:pl-6 [&_ol]:my-4 [&_ol]:list-decimal [&_ol]:pl-6 [&_li]:my-1.5 [&_li]:text-fg',
  '[&_a]:rounded-sm [&_a]:font-medium [&_a]:text-primary-text [&_a]:underline [&_a]:underline-offset-4 [&_a]:transition-colors [&_a]:hover:opacity-80 [&_a]:focus-visible:outline-none [&_a]:focus-visible:ring-2 [&_a]:focus-visible:ring-primary',
];

const BLOCK_CLASSES = [
  '[&_code]:rounded-sm [&_code]:border [&_code]:border-line [&_code]:bg-code [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-xs [&_code]:text-fg',
  '[&_pre]:my-5 [&_pre]:overflow-x-auto [&_pre]:rounded-md [&_pre]:border [&_pre]:border-line [&_pre]:bg-code [&_pre]:p-4 [&_pre]:font-mono [&_pre]:text-sm [&_pre]:text-fg',
  '[&_pre_code]:border-0 [&_pre_code]:bg-transparent [&_pre_code]:p-0 [&_pre_code]:text-inherit',
  '[&_blockquote]:my-5 [&_blockquote]:border-l-2 [&_blockquote]:border-primary [&_blockquote]:bg-panel-2 [&_blockquote]:px-4 [&_blockquote]:py-2 [&_blockquote]:text-fg-muted',
  '[&_table]:my-6 [&_table]:w-full [&_table]:border-collapse [&_table]:text-left [&_table]:text-sm',
  '[&_th]:border [&_th]:border-line [&_th]:bg-panel-2 [&_th]:px-3 [&_th]:py-2 [&_th]:font-semibold [&_th]:text-fg',
  '[&_td]:border [&_td]:border-line [&_td]:px-3 [&_td]:py-2 [&_td]:text-fg',
  '[&_hr]:my-8 [&_hr]:border-0 [&_hr]:border-t [&_hr]:border-line',
];

/** Semantic documentation typography wrapper powered exclusively by `@hopeui/tokens` variables. */
export const Prose = React.forwardRef<HTMLDivElement, ProseProps>(function Prose(
  { size = 'base', className, children, ...props },
  ref,
) {
  return (
    <div
      ref={ref}
      data-prose-size={size}
      className={cn(
        'max-w-none text-fg',
        SIZE_CLASSES[size],
        ...HEADING_CLASSES,
        ...BODY_CLASSES,
        ...BLOCK_CLASSES,
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
});
Prose.displayName = 'Prose';
