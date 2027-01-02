'use client';
// SPDX-License-Identifier: MIT

import {
  Button,
  EmptyState,
  Popover,
  PopoverContent,
  PopoverTrigger,
  ScrollArea,
  Separator,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  cn,
  formatMessage,
  useHope,
} from '@hopeui/ui';
import { Bell, Check } from 'lucide-react';
import * as React from 'react';

/** Single notification record displayed inside {@link NotificationBell}. */
export interface NotificationItem {
  /** Stable identifier for the notification entry. */
  id: string;
  /** Short headline describing the notification event. */
  title: string;
  /** Optional supporting summary text. */
  description?: string;
  /** Optional formatted relative or absolute timestamp. */
  timestamp?: string;
  /** Indicates whether the notification has already been read. */
  read: boolean;
  /** Optional destination link path. */
  href?: string;
}

/** Props for the interactive {@link NotificationBell} popover component. */
export interface NotificationBellProps {
  /** Notification records shown in the inbox popover. */
  items: readonly NotificationItem[];
  /** Explicit unread counter overriding the count derived from unread `items`. */
  unreadCount?: number;
  /** Controlled open state for the notification popover. */
  open?: boolean;
  /** Initial open state when uncontrolled. */
  defaultOpen?: boolean;
  /** Callback invoked when the popover open state changes. */
  onOpenChange?: (open: boolean) => void;
  /** Callback invoked when a notification row is activated. */
  onItemClick?: (item: NotificationItem) => void;
  /** Callback invoked when the user marks an individual notification as read. */
  onMarkAsRead?: (id: string) => void;
  /** Callback invoked when the user clicks Mark All as Read. */
  onMarkAllRead?: () => void;
  /** Optional callback rendering a footer action to navigate to all notifications. */
  onViewAll?: () => void;
  /** Label for the All notifications filter tab. Defaults to `messages.shell.notificationsAll`. */
  allTabLabel?: string;
  /** Label for the Unread notifications filter tab. Defaults to `messages.shell.notificationsUnread`. */
  unreadTabLabel?: string;
  /** Additional CSS classes merged onto the trigger button. */
  className?: string;
}

function isSafeNotificationHref(href: string | undefined): href is string {
  if (!href) {
    return false;
  }
  const trimmed = href.trim();
  if (trimmed.length === 0) {
    return false;
  }
  if (/^(?:javascript|data|vbscript):/i.test(trimmed)) {
    return false;
  }
  return /^(?:https?:\/\/|\/(?![/\\])|\.\.?\/|#)/i.test(trimmed);
}

/**
 * Header notification bell popover displaying an accessible unread badge count, All/Unread
 * tabs, mark-as-read controls, scrollable message feed, and empty-state feedback.
 */
export function NotificationBell({
  items,
  unreadCount,
  open,
  defaultOpen,
  onOpenChange,
  onItemClick,
  onMarkAsRead,
  onMarkAllRead,
  onViewAll,
  allTabLabel,
  unreadTabLabel,
  className,
}: NotificationBellProps) {
  const { messages, router } = useHope();
  const LinkComponent = router.Link;
  const [activeTab, setActiveTab] = React.useState<'all' | 'unread'>('all');

  const resolvedAllTabLabel = allTabLabel ?? messages.shell.notificationsAll;
  const resolvedUnreadTabLabel = unreadTabLabel ?? messages.shell.notificationsUnread;

  const unreadItems = React.useMemo(() => items.filter((item) => !item.read), [items]);
  const resolvedUnreadCount = unreadCount ?? unreadItems.length;

  const triggerAriaLabel =
    resolvedUnreadCount > 0
      ? formatMessage(messages.shell.unreadCount, { count: resolvedUnreadCount })
      : messages.shell.notifications;

  const renderList = (entries: readonly NotificationItem[]) => {
    if (entries.length === 0) {
      return (
        <div className="py-6">
          <EmptyState title={messages.shell.noNotifications} />
        </div>
      );
    }

    return (
      <ScrollArea className="max-h-72">
        <ul className="divide-y divide-line">
          {entries.map((item) => (
            <li
              key={item.id}
              className={cn(
                'flex items-start justify-between gap-2 px-3 py-2.5 text-sm transition-colors hover:bg-panel-2/60',
                !item.read && 'bg-panel-2/40',
              )}
            >
              {isSafeNotificationHref(item.href) ? (
                <LinkComponent
                  to={item.href}
                  onClick={() => onItemClick?.(item)}
                  className="flex min-w-0 flex-1 flex-col gap-0.5 rounded-sm text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  <span className="flex items-center gap-1.5 font-medium text-fg">
                    {!item.read ? (
                      <span
                        aria-hidden="true"
                        className="inline-block h-2 w-2 shrink-0 rounded-full bg-primary"
                      />
                    ) : null}
                    <span className="truncate">{item.title}</span>
                  </span>
                  {item.description ? (
                    <span className="line-clamp-2 text-xs text-fg-muted">{item.description}</span>
                  ) : null}
                  {item.timestamp ? (
                    <span className="text-xs text-fg-faint">{item.timestamp}</span>
                  ) : null}
                </LinkComponent>
              ) : (
                <button
                  type="button"
                  onClick={() => onItemClick?.(item)}
                  className="flex min-w-0 flex-1 flex-col gap-0.5 rounded-sm text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  <span className="flex items-center gap-1.5 font-medium text-fg">
                    {!item.read ? (
                      <span
                        aria-hidden="true"
                        className="inline-block h-2 w-2 shrink-0 rounded-full bg-primary"
                      />
                    ) : null}
                    <span className="truncate">{item.title}</span>
                  </span>
                  {item.description ? (
                    <span className="line-clamp-2 text-xs text-fg-muted">{item.description}</span>
                  ) : null}
                  {item.timestamp ? (
                    <span className="text-xs text-fg-faint">{item.timestamp}</span>
                  ) : null}
                </button>
              )}
              {!item.read && onMarkAsRead ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  aria-label={messages.shell.markAsRead}
                  onClick={() => onMarkAsRead(item.id)}
                  className="h-7 w-7 shrink-0 p-0"
                >
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                </Button>
              ) : null}
            </li>
          ))}
        </ul>
      </ScrollArea>
    );
  };

  return (
    <Popover open={open} defaultOpen={defaultOpen} onOpenChange={onOpenChange}>
      <PopoverTrigger
        aria-label={triggerAriaLabel}
        className={cn(
          'relative inline-flex h-9 w-9 items-center justify-center rounded-sm border border-line bg-panel text-fg transition-colors hover:bg-panel-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
          className,
        )}
      >
        <Bell className="h-4 w-4" aria-hidden="true" />
        {resolvedUnreadCount > 0 ? (
          <span
            aria-hidden="true"
            className="absolute -top-1 -right-1 inline-flex min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold leading-4 text-on-primary"
          >
            {resolvedUnreadCount > 99 ? '99+' : resolvedUnreadCount}
          </span>
        ) : null}
      </PopoverTrigger>

      <PopoverContent align="end" className="w-80 p-0">
        <div className="flex items-center justify-between gap-2 border-b border-line px-3 py-2.5">
          <span className="text-sm font-semibold text-fg">{messages.shell.notifications}</span>
          {onMarkAllRead ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={resolvedUnreadCount === 0}
              onClick={onMarkAllRead}
            >
              {messages.shell.markAllRead}
            </Button>
          ) : null}
        </div>

        <Tabs
          value={activeTab}
          onValueChange={(nextValue) => setActiveTab(String(nextValue) as 'all' | 'unread')}
          className="w-full"
        >
          <div className="border-b border-line px-3 py-2">
            <TabsList className="w-full">
              <TabsTrigger value="all" className="flex-1">
                {resolvedAllTabLabel}
              </TabsTrigger>
              <TabsTrigger value="unread" className="flex-1">
                {resolvedUnreadTabLabel}
              </TabsTrigger>
            </TabsList>
          </div>
          <TabsContent value="all" className="mt-0">
            {renderList(items)}
          </TabsContent>
          <TabsContent value="unread" className="mt-0">
            {renderList(unreadItems)}
          </TabsContent>
        </Tabs>

        {onViewAll ? (
          <>
            <Separator />
            <div className="p-2">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="w-full"
                onClick={onViewAll}
              >
                {messages.shell.viewAllNotifications}
              </Button>
            </div>
          </>
        ) : null}
      </PopoverContent>
    </Popover>
  );
}
NotificationBell.displayName = 'NotificationBell';
