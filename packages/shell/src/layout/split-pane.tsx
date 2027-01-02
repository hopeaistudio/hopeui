'use client';
// SPDX-License-Identifier: MIT

import { getStorage } from '@hopeui/core';
import { cn, useHope } from '@hopeui/ui';
import * as React from 'react';
import {
  Group,
  Panel,
  Separator,
  useDefaultLayout,
  type Layout,
  type LayoutStorage,
} from 'react-resizable-panels';

const SPLIT_STORAGE_PREFIX = 'hopeui-shell:split:';

/**
 * Pane size specification for {@link SplitPane}.
 *
 * Numeric values are interpreted as pixels (`px`) by `react-resizable-panels` v4, while
 * percentage strings (for example `'30%'`) express percentages of the parent container.
 * Prefer percentage strings for default responsive proportions.
 */
export type SplitPaneSize = `${number}%` | number;

/** Individual pane definition rendered inside {@link SplitPane}. */
export interface SplitPaneItem {
  /** Stable identifier for the pane used in persisted layouts. */
  id: string;
  /** Default pane size (`'30%'` for percentage or numeric pixel width/height). */
  defaultSize?: SplitPaneSize;
  /** Minimum allowed pane size (`'15%'` or numeric pixels). */
  minSize?: SplitPaneSize;
  /** Maximum allowed pane size (`'80%'` or numeric pixels). */
  maxSize?: SplitPaneSize;
  /** Allows collapsing the pane below `minSize` when true. */
  collapsible?: boolean;
  /** Collapsed pane size when `collapsible` is true. */
  collapsedSize?: SplitPaneSize;
  /** Additional CSS classes merged onto the pane panel container. */
  className?: string;
  /** Pane content. */
  children: React.ReactNode;
}

/** Props for the resizable {@link SplitPane} layout container. */
export interface SplitPaneProps {
  /** Identifier required together with `persist: true` to store layout ratios under `hopeui-shell:split:<id>`. */
  id?: string;
  /** Split axis direction. Defaults to `'horizontal'`. */
  orientation?: 'horizontal' | 'vertical';
  /** Ordered panes separated by keyboard-accessible resize handles. */
  panes: readonly SplitPaneItem[];
  /** Persists pane proportions to `localStorage` when both `persist` is true and `id` is non-empty. */
  persist?: boolean;
  /** Callback invoked when the user finishes resizing panes. */
  onLayoutChanged?: (layout: Record<string, number>) => void;
  /** Accessible label for each resize separator; defaults to `messages.shell.resizeHandle`. */
  resizeHandleLabel?: string;
  /** Disables resizing across all panes when true. */
  disabled?: boolean;
  /** Additional CSS classes merged onto the outer `Group` container. */
  className?: string;
}

const NOOP_LAYOUT_STORAGE: LayoutStorage = {
  getItem: () => null,
  setItem: () => undefined,
};

function isFiniteLayoutRecord(value: unknown): value is Record<string, number> {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    return false;
  }
  const entries = Object.values(value as Record<string, unknown>);
  return (
    entries.length > 0 &&
    entries.every((entry) => typeof entry === 'number' && Number.isFinite(entry))
  );
}

function createSplitLayoutStorage(storageKey: string): LayoutStorage {
  return {
    getItem() {
      const storage = getStorage('local');
      if (!storage) {
        return null;
      }
      try {
        const raw = storage.getItem(storageKey);
        if (raw === null) {
          return null;
        }
        const parsed: unknown = JSON.parse(raw);
        if (!isFiniteLayoutRecord(parsed)) {
          return '{}';
        }
        return JSON.stringify(parsed);
      } catch {
        return '{}';
      }
    },
    setItem(_key: string, value: string) {
      const storage = getStorage('local');
      if (!storage) {
        return;
      }
      try {
        const parsed: unknown = JSON.parse(value);
        if (isFiniteLayoutRecord(parsed)) {
          storage.setItem(storageKey, JSON.stringify(parsed));
        }
      } catch {
        // Ignore storage quota or serialization errors.
      }
    },
  };
}

/**
 * Keyboard-accessible resizable split pane layout wrapping `react-resizable-panels` v4
 * with SSR-safe optional layout persistence under `hopeui-shell:split:<id>`.
 */
export function SplitPane({
  id,
  orientation = 'horizontal',
  panes,
  persist = false,
  onLayoutChanged,
  resizeHandleLabel,
  disabled = false,
  className,
}: SplitPaneProps) {
  const { messages } = useHope();
  const resolvedHandleLabel = resizeHandleLabel ?? messages.shell.resizeHandle;
  const shouldPersist = persist === true && typeof id === 'string' && id.length > 0;
  const storageKey = shouldPersist ? `${SPLIT_STORAGE_PREFIX}${id}` : '';

  const storage = React.useMemo<LayoutStorage>(
    () => (shouldPersist ? createSplitLayoutStorage(storageKey) : NOOP_LAYOUT_STORAGE),
    [shouldPersist, storageKey],
  );

  const persisted = useDefaultLayout({
    id: shouldPersist ? storageKey : `${SPLIT_STORAGE_PREFIX}ephemeral`,
    storage,
  });

  const handleLayoutChanged = (layout: Layout, meta: { isUserInteraction: boolean }) => {
    if (shouldPersist) {
      persisted.onLayoutChanged(layout, meta);
    }
    onLayoutChanged?.(layout);
  };

  const isHorizontal = orientation === 'horizontal';

  return (
    <Group
      id={id}
      orientation={orientation}
      disabled={disabled}
      defaultLayout={shouldPersist ? persisted.defaultLayout : undefined}
      onLayoutChanged={handleLayoutChanged}
      className={cn('h-full w-full', className)}
    >
      {panes.map((pane, index) => (
        <React.Fragment key={pane.id}>
          {index > 0 ? (
            <Separator
              aria-label={resolvedHandleLabel}
              disabled={disabled}
              className={cn(
                'relative shrink-0 bg-line/70 transition-colors hover:bg-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary data-[separator=active]:bg-primary',
                isHorizontal ? 'w-1.5 cursor-col-resize' : 'h-1.5 cursor-row-resize',
                disabled && 'cursor-default opacity-50',
              )}
            />
          ) : null}
          <Panel
            id={pane.id}
            defaultSize={pane.defaultSize}
            minSize={pane.minSize}
            maxSize={pane.maxSize}
            collapsible={pane.collapsible}
            collapsedSize={pane.collapsedSize}
            className={cn('min-h-0 min-w-0 overflow-auto', pane.className)}
          >
            {pane.children}
          </Panel>
        </React.Fragment>
      ))}
    </Group>
  );
}
SplitPane.displayName = 'SplitPane';
