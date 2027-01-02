// SPDX-License-Identifier: MIT
'use client';

import { useIntersectionObserver } from '@hopeui/hooks';
import { cn, useHope } from '@hopeui/ui';
import * as React from 'react';
import type { AiMessage } from '../runtime/store.js';

/** Props for the {@link MessageOutlineRail} user-prompt anchor navigator. */
export interface MessageOutlineRailProps {
  messages: readonly AiMessage[];
  activeMessageId?: string;
  onJumpToMessage?: (messageId: string) => void;
  getMessageElement?: (messageId: string) => HTMLElement | null;
  maxLabelLength?: number;
  className?: string;
}

function defaultResolveMessageElement(messageId: string): HTMLElement | null {
  if (typeof document === 'undefined') {
    return null;
  }
  const elements = document.querySelectorAll<HTMLElement>('[data-message-id]');
  for (const el of elements) {
    if (el.getAttribute('data-message-id') === messageId) {
      return el;
    }
  }
  return document.getElementById(messageId);
}

function truncatePromptLabel(text: string, maxLen: number): string {
  const collapsed = text.replace(/\s+/g, ' ').trim();
  if (collapsed.length <= maxLen) {
    return collapsed || '...';
  }
  return `${collapsed.slice(0, Math.max(1, maxLen - 1)).trimEnd()}\u2026`;
}

interface OutlineRowProps {
  message: AiMessage;
  index: number;
  isActive: boolean;
  label: string;
  jumpTitle: string;
  resolveElement: (id: string) => HTMLElement | null;
  onVisibleChange: (id: string, visible: boolean) => void;
  onJump: (id: string) => void;
}

function OutlineRow({
  message,
  index,
  isActive,
  label,
  jumpTitle,
  resolveElement,
  onVisibleChange,
  onJump,
}: OutlineRowProps) {
  const { ref, isIntersecting } = useIntersectionObserver<HTMLElement>({
    threshold: 0.25,
  });

  React.useEffect(() => {
    const target = resolveElement(message.id);
    ref(target);
    return () => {
      ref(null);
    };
  }, [message.id, ref, resolveElement]);

  React.useEffect(() => {
    onVisibleChange(message.id, isIntersecting);
  }, [isIntersecting, message.id, onVisibleChange]);

  return (
    <li>
      <button
        type="button"
        aria-current={isActive ? 'location' : undefined}
        title={jumpTitle}
        onClick={() => onJump(message.id)}
        className={cn(
          'flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-left text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
          isActive
            ? 'bg-panel-2 font-medium text-primary-text'
            : 'text-fg-muted hover:bg-panel-2/60 hover:text-fg',
        )}
      >
        <span className="shrink-0 font-mono text-[11px]">{index + 1}.</span>
        <span className="truncate">{label}</span>
      </button>
    </li>
  );
}

/**
 * Conversation anchor rail extracting `role === 'user'` messages into a semantic `<nav>`
 * outline. Tracks viewport visibility via `@hopeui/hooks` `useIntersectionObserver`, marks
 * the active prompt with `aria-current="location"`, and scrolls & focuses target messages on click.
 */
export function MessageOutlineRail({
  messages,
  activeMessageId,
  onJumpToMessage,
  getMessageElement,
  maxLabelLength = 48,
  className,
}: MessageOutlineRailProps) {
  const { messages: uiMessages } = useHope();
  const userMessages = React.useMemo(
    () => messages.filter((msg) => msg.role === 'user'),
    [messages],
  );
  const [observedActiveId, setObservedActiveId] = React.useState<string | undefined>(undefined);
  const visibleIdsRef = React.useRef<Set<string>>(new Set());

  const resolveElement = React.useCallback(
    (id: string): HTMLElement | null => {
      if (getMessageElement) {
        return getMessageElement(id);
      }
      return defaultResolveMessageElement(id);
    },
    [getMessageElement],
  );

  const handleVisibleChange = React.useCallback(
    (id: string, visible: boolean) => {
      if (visible) {
        visibleIdsRef.current.add(id);
      } else {
        visibleIdsRef.current.delete(id);
      }
      for (const msg of userMessages) {
        if (visibleIdsRef.current.has(msg.id)) {
          setObservedActiveId(msg.id);
          return;
        }
      }
    },
    [userMessages],
  );

  const handleJump = React.useCallback(
    (messageId: string) => {
      setObservedActiveId(messageId);
      const target = resolveElement(messageId);
      if (target) {
        const reduced =
          typeof window !== 'undefined' &&
          typeof window.matchMedia === 'function' &&
          window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        target.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
        if (!target.hasAttribute('tabindex')) {
          target.setAttribute('tabindex', '-1');
        }
        target.focus({ preventScroll: true });
      }
      onJumpToMessage?.(messageId);
    },
    [onJumpToMessage, resolveElement],
  );

  const currentActiveId = activeMessageId ?? observedActiveId ?? userMessages[0]?.id;

  if (userMessages.length === 0) {
    return null;
  }

  return (
    <nav
      aria-label={uiMessages.ai.outline}
      className={cn(
        'flex flex-col gap-1.5 rounded-lg border border-line bg-panel p-3 text-fg',
        className,
      )}
    >
      <span className="px-2 text-xs font-semibold text-fg-muted">{uiMessages.ai.outline}</span>
      <ol className="m-0 flex list-none flex-col gap-0.5 p-0">
        {userMessages.map((msg, index) => (
          <OutlineRow
            key={msg.id}
            message={msg}
            index={index}
            isActive={msg.id === currentActiveId}
            label={truncatePromptLabel(msg.content, maxLabelLength)}
            jumpTitle={uiMessages.ai.jumpToMessage}
            resolveElement={resolveElement}
            onVisibleChange={handleVisibleChange}
            onJump={handleJump}
          />
        ))}
      </ol>
    </nav>
  );
}
MessageOutlineRail.displayName = 'MessageOutlineRail';
