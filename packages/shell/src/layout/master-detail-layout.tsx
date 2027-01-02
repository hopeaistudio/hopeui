'use client';
// SPDX-License-Identifier: MIT

import { useMediaQuery } from '@hopeui/hooks';
import { Button, Drawer, DrawerContent, EmptyState, cn, useHope } from '@hopeui/ui';
import { ArrowLeft } from 'lucide-react';
import * as React from 'react';
import { SplitPane, type SplitPaneSize } from './split-pane.js';

const MOBILE_MEDIA_QUERY = '(max-width: 1023px)';

/** Props for the responsive {@link MasterDetailLayout} split container. */
export interface MasterDetailLayoutProps {
  /** Primary list or index pane rendered on the leading side. */
  master: React.ReactNode;
  /** Detail view rendered when `hasSelection` is true. */
  detail?: React.ReactNode;
  /** Indicates whether an item is currently selected. */
  hasSelection: boolean;
  /** Callback invoked when the user dismisses the mobile detail drawer or clicks back to list. */
  onClearSelection?: () => void;
  /** Empty-state title shown in the desktop detail pane when nothing is selected; defaults to `messages.shell.selectItem`. */
  emptyTitle?: React.ReactNode;
  /** Optional empty-state description shown below `emptyTitle`. */
  emptyDescription?: React.ReactNode;
  /** Accessible title for the mobile detail drawer; defaults to `messages.shell.backToList`. */
  detailTitle?: string;
  /** Back button label rendered inside the mobile detail drawer; defaults to `messages.shell.backToList`. */
  backToListLabel?: string;
  /** Enables a resizable {@link SplitPane} desktop layout when provided. */
  splitId?: string;
  /** Default width of the master pane (`'35%'` or pixel count). Defaults to `'35%'`. */
  defaultMasterSize?: SplitPaneSize;
  /** Minimum width of the master pane when `splitId` is used. Defaults to `'20%'`. */
  minMasterSize?: SplitPaneSize;
  /** Maximum width of the master pane when `splitId` is used. Defaults to `'60%'`. */
  maxMasterSize?: SplitPaneSize;
  /** Persists resizable pane ratios when `splitId` is provided. Defaults to `false`. */
  persistSplit?: boolean;
  /** Additional CSS classes merged onto the outer layout container. */
  className?: string;
}

/**
 * Responsive master-detail layout rendering side-by-side panes on desktop (with optional
 * resizable `SplitPane` support) and a right-aligned detail `Drawer` on mobile viewports.
 */
export function MasterDetailLayout({
  master,
  detail,
  hasSelection,
  onClearSelection,
  emptyTitle,
  emptyDescription,
  detailTitle,
  backToListLabel,
  splitId,
  defaultMasterSize = '35%',
  minMasterSize = '20%',
  maxMasterSize = '60%',
  persistSplit = false,
  className,
}: MasterDetailLayoutProps) {
  const { messages } = useHope();
  const isMobile = useMediaQuery(MOBILE_MEDIA_QUERY, false);
  const resolvedEmptyTitle = emptyTitle ?? messages.shell.selectItem;
  const resolvedBackLabel = backToListLabel ?? messages.shell.backToList;

  if (isMobile) {
    return (
      <div className={cn('flex min-h-0 flex-1 flex-col', className)}>
        <div className="min-h-0 flex-1 overflow-auto">{master}</div>
        <Drawer
          open={hasSelection}
          onOpenChange={(nextOpen) => {
            if (!nextOpen) {
              onClearSelection?.();
            }
          }}
        >
          <DrawerContent side="right" title={detailTitle ?? resolvedBackLabel}>
            {onClearSelection ? (
              <div className="mb-3">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={onClearSelection}
                  className="-ml-2 gap-1.5"
                >
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  <span>{resolvedBackLabel}</span>
                </Button>
              </div>
            ) : null}
            <div className="min-h-0 flex-1">{detail}</div>
          </DrawerContent>
        </Drawer>
      </div>
    );
  }

  const desktopDetail =
    hasSelection && detail !== undefined && detail !== null ? (
      <div className="h-full min-h-0 overflow-auto p-4">{detail}</div>
    ) : (
      <div className="flex h-full min-h-60 items-center justify-center p-6">
        <EmptyState title={resolvedEmptyTitle} description={emptyDescription} />
      </div>
    );

  if (splitId) {
    return (
      <div
        className={cn(
          'flex min-h-0 flex-1 overflow-hidden rounded-md border border-line bg-panel',
          className,
        )}
      >
        <SplitPane
          id={splitId}
          persist={persistSplit}
          orientation="horizontal"
          panes={[
            {
              id: 'master',
              defaultSize: defaultMasterSize,
              minSize: minMasterSize,
              maxSize: maxMasterSize,
              children: <div className="h-full min-h-0 overflow-auto">{master}</div>,
            },
            {
              id: 'detail',
              children: desktopDetail,
            },
          ]}
        />
      </div>
    );
  }

  const masterWidthStyle =
    typeof defaultMasterSize === 'number'
      ? { width: `${defaultMasterSize}px` }
      : { width: defaultMasterSize };

  return (
    <div
      className={cn(
        'flex min-h-0 flex-1 overflow-hidden rounded-md border border-line bg-panel',
        className,
      )}
    >
      <div style={masterWidthStyle} className="shrink-0 overflow-auto border-r border-line">
        {master}
      </div>
      <div className="min-w-0 flex-1">{desktopDetail}</div>
    </div>
  );
}
MasterDetailLayout.displayName = 'MasterDetailLayout';
