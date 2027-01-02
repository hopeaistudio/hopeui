// SPDX-License-Identifier: MIT
'use client';

import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  EmptyState,
  Input,
  ScrollArea,
  cn,
  useHope,
} from '@hopeui/ui';
import * as React from 'react';

/** Single conversation entry displayed inside {@link ThreadList}. */
export interface ThreadListItem {
  id: string;
  title: string;
  preview?: string;
  updatedAt?: string;
  pinned?: boolean;
  unread?: boolean;
}

/** Props for the {@link ThreadList} conversation sidebar component. */
export interface ThreadListProps {
  threads: readonly ThreadListItem[];
  activeThreadId?: string | null;
  onSelect: (threadId: string) => void;
  onCreate?: () => void;
  onDelete?: (threadId: string) => void;
  onRename?: (threadId: string, nextTitle: string) => void;
  onPin?: (threadId: string, pinned: boolean) => void;
  searchable?: boolean;
  searchQuery?: string;
  onSearchQueryChange?: (query: string) => void;
  className?: string;
}

/**
 * Accessible conversation list supporting pinned and recent groups, client-side search,
 * inline rename, pin/delete action menus, `aria-current="true"` active state, and empty states.
 */
export function ThreadList({
  threads,
  activeThreadId,
  onSelect,
  onCreate,
  onDelete,
  onRename,
  onPin,
  searchable = true,
  searchQuery,
  onSearchQueryChange,
  className,
}: ThreadListProps) {
  const { messages } = useHope();
  const [internalQuery, setInternalQuery] = React.useState('');
  const [renamingId, setRenamingId] = React.useState<string | null>(null);
  const [renameDraft, setRenameDraft] = React.useState('');

  const query = searchQuery ?? internalQuery;
  const setQuery = (next: string) => {
    if (searchQuery === undefined) {
      setInternalQuery(next);
    }
    onSearchQueryChange?.(next);
  };

  const normalizedQuery = query.trim().toLowerCase();
  const filtered = React.useMemo(() => {
    if (normalizedQuery.length === 0) {
      return threads;
    }
    return threads.filter((item) => {
      const hay = `${item.title} ${item.preview ?? ''}`.toLowerCase();
      return hay.includes(normalizedQuery);
    });
  }, [normalizedQuery, threads]);

  const pinnedThreads = React.useMemo(() => filtered.filter((item) => item.pinned), [filtered]);
  const recentThreads = React.useMemo(() => filtered.filter((item) => !item.pinned), [filtered]);
  const hasActions = Boolean(onRename || onPin || onDelete);

  const commitRename = (threadId: string) => {
    const trimmed = renameDraft.trim();
    if (trimmed.length > 0) {
      onRename?.(threadId, trimmed);
    }
    setRenamingId(null);
    setRenameDraft('');
  };

  const renderGroup = (items: readonly ThreadListItem[], groupKey: string) => (
    <ul key={groupKey} className="m-0 flex list-none flex-col gap-1 p-0">
      {items.map((thread) => {
        const isActive = thread.id === activeThreadId;
        const isRenaming = renamingId === thread.id;

        return (
          <li
            key={thread.id}
            data-pinned={thread.pinned ? 'true' : undefined}
            className={cn(
              'group flex items-center gap-1 rounded-md border border-transparent px-2 py-1.5 transition-colors',
              isActive ? 'border-line bg-panel-2 text-fg' : 'hover:bg-panel-2/70 text-fg',
            )}
          >
            {isRenaming ? (
              <form
                className="flex flex-1 items-center gap-1.5"
                onSubmit={(event) => {
                  event.preventDefault();
                  commitRename(thread.id);
                }}
              >
                <Input
                  aria-label={messages.ai.renameThread}
                  value={renameDraft}
                  onChange={(event) => setRenameDraft(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Escape') {
                      setRenamingId(null);
                      setRenameDraft('');
                    }
                  }}
                  className="h-8 flex-1 text-xs"
                />
                <Button type="submit" size="sm" variant="default" className="h-8 px-2 text-xs">
                  {messages.common.confirm}
                </Button>
              </form>
            ) : (
              <button
                type="button"
                aria-current={isActive ? 'true' : undefined}
                onClick={() => onSelect(thread.id)}
                className="flex min-w-0 flex-1 flex-col items-start gap-0.5 rounded-sm px-1 py-0.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <span className="flex w-full items-center justify-between gap-2">
                  <span className="truncate text-sm font-medium text-fg">{thread.title}</span>
                  {thread.updatedAt ? (
                    <span className="shrink-0 text-xs text-fg-muted">{thread.updatedAt}</span>
                  ) : null}
                </span>
                {thread.preview ? (
                  <span className="w-full truncate text-xs text-fg-muted">{thread.preview}</span>
                ) : null}
              </button>
            )}

            {hasActions && !isRenaming ? (
              <DropdownMenu>
                <DropdownMenuTrigger
                  render={
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      aria-label={`${messages.ai.threads}: ${thread.title}`}
                      className="h-7 w-7 shrink-0 p-0 text-xs text-fg-muted"
                    >
                      ...
                    </Button>
                  }
                />
                <DropdownMenuContent align="end">
                  {onPin ? (
                    <DropdownMenuItem onClick={() => onPin(thread.id, !thread.pinned)}>
                      {messages.ai.pinThread}
                    </DropdownMenuItem>
                  ) : null}
                  {onRename ? (
                    <DropdownMenuItem
                      onClick={() => {
                        setRenamingId(thread.id);
                        setRenameDraft(thread.title);
                      }}
                    >
                      {messages.ai.renameThread}
                    </DropdownMenuItem>
                  ) : null}
                  {onDelete ? (
                    <DropdownMenuItem
                      className="text-destructive"
                      onClick={() => onDelete(thread.id)}
                    >
                      {messages.ai.deleteThread}
                    </DropdownMenuItem>
                  ) : null}
                </DropdownMenuContent>
              </DropdownMenu>
            ) : null}
          </li>
        );
      })}
    </ul>
  );

  return (
    <aside
      aria-label={messages.ai.threads}
      className={cn(
        'flex flex-col gap-3 rounded-lg border border-line bg-panel p-3 text-fg',
        className,
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="m-0 text-sm font-semibold text-fg">{messages.ai.threads}</h2>
        {onCreate ? (
          <Button type="button" size="sm" variant="outline" onClick={onCreate}>
            {messages.ai.newThread}
          </Button>
        ) : null}
      </div>

      {searchable ? (
        <Input
          type="search"
          aria-label={messages.ai.searchThreads}
          placeholder={messages.ai.searchThreads}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          className="h-8 text-xs"
        />
      ) : null}

      {filtered.length === 0 ? (
        <EmptyState title={messages.ai.emptyThreads} headingLevel={3} className="py-6" />
      ) : (
        <ScrollArea
          aria-label={messages.ai.threads}
          className="max-h-96 flex-1"
          viewportClassName="pr-1"
        >
          <div className="flex flex-col gap-2">
            {pinnedThreads.length > 0 ? renderGroup(pinnedThreads, 'pinned') : null}
            {recentThreads.length > 0 ? renderGroup(recentThreads, 'recent') : null}
          </div>
        </ScrollArea>
      )}
    </aside>
  );
}
ThreadList.displayName = 'ThreadList';
