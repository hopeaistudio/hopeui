'use client';
// SPDX-License-Identifier: MIT

import { getDocument, getWindow } from '@hopeui/core';
import { usePrefersReducedMotion } from '@hopeui/hooks/use-prefers-reduced-motion';
import { useHope } from '@hopeui/ui/provider';
import { cn } from '@hopeui/ui/utils';
import { ArrowUp } from 'lucide-react';
import * as React from 'react';

/** Individual heading entry displayed inside {@link TocNav}. */
export interface TocNavItem {
  /** Target heading DOM `id` attribute (without a leading `#`). */
  id: string;
  /** Visible heading label in the table of contents. */
  title: React.ReactNode;
  /** Heading nesting level (`2` for `h2`, `3` for `h3`). */
  depth: 2 | 3;
}

/** Props for the scroll-tracking {@link TocNav} documentation outline component. */
export interface TocNavProps extends Omit<React.HTMLAttributes<HTMLElement>, 'children'> {
  /** Ordered list of page headings to observe and link to. */
  items: readonly TocNavItem[];
  /** Optional controlled active heading ID overriding intersection tracking. */
  activeId?: string;
  /** IntersectionObserver `rootMargin` controlling when headings activate. Defaults to `'0px 0px -70% 0px'`. */
  rootMargin?: string;
  /** Renders an accessible back-to-top button below the outline when true. Defaults to `true`. */
  showBackToTop?: boolean;
  /** Optional custom heading text above the list. Defaults to `messages.docs.onThisPage`. */
  heading?: React.ReactNode;
  /** Optional callback invoked when the back-to-top button is clicked. */
  onBackToTop?: () => void;
}

/** On-this-page table of contents tracking visible headings via a single IntersectionObserver with scroll-up fallback. */
export const TocNav = React.forwardRef<HTMLElement, TocNavProps>(function TocNav(
  {
    items,
    activeId,
    rootMargin = '0px 0px -70% 0px',
    showBackToTop = true,
    heading,
    onBackToTop,
    className,
    'aria-label': ariaLabel,
    ...props
  },
  ref,
) {
  const { messages } = useHope();
  const prefersReducedMotion = usePrefersReducedMotion();
  const [trackedActiveId, setTrackedActiveId] = React.useState<string | undefined>(undefined);

  React.useEffect(() => {
    if (activeId !== undefined || items.length === 0) {
      return undefined;
    }
    const doc = getDocument();
    const win = getWindow();
    if (!doc || !win) {
      return undefined;
    }

    const visibleIds = new Set<string>();
    const elements: Array<{ id: string; el: HTMLElement }> = [];
    for (const item of items) {
      const el = doc.getElementById(item.id);
      if (el) {
        elements.push({ id: item.id, el });
      }
    }
    if (elements.length === 0) {
      return undefined;
    }

    const resolveActiveHeading = () => {
      const firstVisible = items.find((entry) => visibleIds.has(entry.id));
      if (firstVisible) {
        setTrackedActiveId(firstVisible.id);
        return;
      }
      // Scroll-up fallback: pick the last heading positioned above the activation threshold.
      const threshold = Math.max(80, Math.round(win.innerHeight * 0.3));
      let fallbackId: string | undefined;
      for (const { id, el } of elements) {
        if (el.getBoundingClientRect().top <= threshold) {
          fallbackId = id;
        } else {
          break;
        }
      }
      setTrackedActiveId(fallbackId ?? items[0]?.id);
    };

    let observer: IntersectionObserver | undefined;
    if (typeof IntersectionObserver === 'function') {
      const obs = new IntersectionObserver(
        (entries: IntersectionObserverEntry[]) => {
          for (const entry of entries) {
            const targetId = (entry.target as HTMLElement).id;
            if (!targetId) {
              continue;
            }
            if (entry.isIntersecting) {
              visibleIds.add(targetId);
            } else {
              visibleIds.delete(targetId);
            }
          }
          resolveActiveHeading();
        },
        { rootMargin, threshold: 0 },
      );

      for (const { el } of elements) {
        obs.observe(el);
      }
      observer = obs;
    }

    const handleScroll = () => {
      if (visibleIds.size === 0) {
        resolveActiveHeading();
      }
    };
    win.addEventListener('scroll', handleScroll, { passive: true });

    return () => {
      observer?.disconnect();
      win.removeEventListener('scroll', handleScroll);
    };
  }, [activeId, items, rootMargin]);

  const handleBackToTop = React.useCallback(() => {
    const win = getWindow();
    if (win && typeof win.scrollTo === 'function') {
      win.scrollTo({ top: 0, behavior: prefersReducedMotion ? 'auto' : 'smooth' });
    }
    onBackToTop?.();
  }, [onBackToTop, prefersReducedMotion]);

  if (items.length === 0) {
    return null;
  }

  const resolvedActiveId =
    activeId ??
    (trackedActiveId !== undefined && items.some((entry) => entry.id === trackedActiveId)
      ? trackedActiveId
      : items[0]?.id);
  const resolvedLabel = ariaLabel ?? messages.docs.onThisPage;
  const resolvedHeading = heading === undefined ? messages.docs.onThisPage : heading;

  return (
    <nav
      ref={ref}
      aria-label={resolvedLabel}
      className={cn('text-sm text-fg', className)}
      {...props}
    >
      {resolvedHeading !== null ? (
        <p className="mb-3 text-xs font-semibold tracking-wide text-fg uppercase">
          {resolvedHeading}
        </p>
      ) : null}

      <ul className="border-l border-line">
        {items.map((item) => {
          const isActive = item.id === resolvedActiveId;
          return (
            <li key={item.id}>
              <a
                href={`#${item.id}`}
                aria-current={isActive ? 'location' : undefined}
                onClick={() => setTrackedActiveId(item.id)}
                className={cn(
                  'block border-l-2 py-1 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
                  item.depth === 3 ? 'pl-6' : 'pl-3',
                  isActive
                    ? 'border-primary font-semibold text-primary-text'
                    : 'border-transparent text-fg-muted hover:border-line hover:text-fg',
                )}
              >
                {item.title}
              </a>
            </li>
          );
        })}
      </ul>

      {showBackToTop ? (
        <div className="mt-4 border-t border-line pt-4">
          <button
            type="button"
            onClick={handleBackToTop}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-sm text-xs font-medium text-fg-muted transition-colors hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{messages.docs.backToTop}</span>
          </button>
        </div>
      ) : null}
    </nav>
  );
});
TocNav.displayName = 'TocNav';
