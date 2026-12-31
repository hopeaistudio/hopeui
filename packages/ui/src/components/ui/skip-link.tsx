// SPDX-License-Identifier: MIT
'use client';

import * as React from 'react';
import { cn } from '../../lib/utils.js';
import { useHope } from '../../provider.js';

/** Props for the keyboard-accessible {@link SkipLink} navigation anchor. */
export interface SkipLinkProps extends React.AnchorHTMLAttributes<HTMLAnchorElement> {
  targetId?: string;
  label?: string;
  className?: string;
}

/** Visually hidden skip link that becomes prominently visible on keyboard focus. */
export const SkipLink = React.forwardRef<HTMLAnchorElement, SkipLinkProps>(function SkipLink(
  { targetId = 'main-content', label, href, className, children, ...props },
  ref,
) {
  const { messages } = useHope();

  return (
    <a
      ref={ref}
      href={href ?? `#${targetId}`}
      className={cn(
        'sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 z-(--token-z-skiplink) rounded-sm border border-line bg-panel px-4 py-2 text-sm font-medium text-fg shadow-overlay focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
        className,
      )}
      {...props}
    >
      {children ?? label ?? messages.skipLink.label}
    </a>
  );
});
SkipLink.displayName = 'SkipLink';
