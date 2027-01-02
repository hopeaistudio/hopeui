// SPDX-License-Identifier: MIT
'use client';

import { HopeUIError } from '@hopeui/core';
import {
  Badge,
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverTitle,
  PopoverTrigger,
  cn,
  formatMessage,
  useHope,
} from '@hopeui/ui';
import * as React from 'react';

/** Single source citation item rendered by {@link CitationList}. */
export interface CitationItem {
  id: string;
  title: string;
  url?: string;
  snippet?: string;
  source?: string;
  index?: number;
}

/** Props for {@link CitationList}. */
export interface CitationListProps {
  citations: readonly CitationItem[];
  onSecurityViolation?: (error: HopeUIError) => void;
  className?: string;
}

const SAFE_PROTOCOL_RE = /^(?:https?|mailto|xmpp|ircs?):/i;
const SAFE_RELATIVE_RE = /^(?:\/(?![/\\])|\.\.?\/|#)/;
const UNSAFE_PROTOCOL_RE = /^(?:javascript|data|vbscript):/i;

function normalizeUrlInput(raw: string): string {
  let out = '';
  for (let i = 0; i < raw.length; i += 1) {
    const code = raw.charCodeAt(i);
    if (code >= 0x20 && code !== 0x7f) {
      out += raw[i];
    }
  }
  return out.trim();
}

/**
 * Validates a citation URL against the strict safe-protocol allowlist (`http:`, `https:`,
 * `mailto:`, `xmpp:`, `irc:`, `ircs:`, and safe relative paths). Returns `null` when the URL
 * uses a disallowed or executable scheme (`javascript:`, `data:`, `vbscript:`, or `//`).
 */
export function sanitizeCitationUrl(url?: string): {
  safeUrl: string | null;
  violation: HopeUIError | null;
} {
  if (url === undefined || url.trim().length === 0) {
    return { safeUrl: null, violation: null };
  }
  const cleaned = normalizeUrlInput(url);
  if (UNSAFE_PROTOCOL_RE.test(cleaned)) {
    return {
      safeUrl: null,
      violation: new HopeUIError('HUI-AI-XSS-001', 'Blocked unsafe citation URL protocol.', {
        url: cleaned,
      }),
    };
  }
  if (SAFE_RELATIVE_RE.test(cleaned)) {
    return { safeUrl: cleaned, violation: null };
  }
  if (SAFE_PROTOCOL_RE.test(cleaned)) {
    try {
      const parsed = new URL(cleaned);
      if (SAFE_PROTOCOL_RE.test(parsed.protocol)) {
        return { safeUrl: cleaned, violation: null };
      }
    } catch {
      return {
        safeUrl: null,
        violation: new HopeUIError('HUI-AI-XSS-001', 'Blocked malformed citation URL.', {
          url: cleaned,
        }),
      };
    }
  }
  return {
    safeUrl: null,
    violation: new HopeUIError('HUI-AI-XSS-001', 'Blocked disallowed citation URL scheme.', {
      url: cleaned,
    }),
  };
}

/**
 * Renders inline citation badges with accessible {@link Popover} previews and strict URL
 * protocol sanitization. Disallowed schemes (`javascript:`, `data:`, `vbscript:`) are stripped
 * and reported via `onSecurityViolation` with error code `HUI-AI-XSS-001`.
 */
export function CitationList({ citations, onSecurityViolation, className }: CitationListProps) {
  const { messages } = useHope();

  const evaluated = React.useMemo(
    () =>
      citations.map((item, idx) => {
        const checked = sanitizeCitationUrl(item.url);
        return {
          item,
          badgeNumber: item.index ?? idx + 1,
          safeUrl: checked.safeUrl,
          violation: checked.violation,
        };
      }),
    [citations],
  );

  const violationRef = React.useRef(onSecurityViolation);
  React.useEffect(() => {
    violationRef.current = onSecurityViolation;
  }, [onSecurityViolation]);

  React.useEffect(() => {
    for (const entry of evaluated) {
      if (entry.violation) {
        violationRef.current?.(entry.violation);
      }
    }
  }, [evaluated]);

  if (citations.length === 0) {
    return null;
  }

  return (
    <section aria-label={messages.ai.citations} className={cn('flex flex-col gap-2', className)}>
      <div className="flex items-center gap-2">
        <span className="text-xs font-semibold text-fg-muted">{messages.ai.citations}</span>
        <Badge variant="default">
          {formatMessage(messages.ai.citationCount, { count: citations.length })}
        </Badge>
      </div>

      <ol className="m-0 flex list-none flex-wrap gap-1.5 p-0">
        {evaluated.map(({ item, badgeNumber, safeUrl }) => {
          const isExternal = safeUrl !== null && /^https?:\/\//i.test(safeUrl);
          return (
            <li key={item.id}>
              <Popover>
                <PopoverTrigger className="inline-flex items-center gap-1.5 rounded-full border border-line bg-panel-2 px-2.5 py-0.5 text-xs font-medium text-fg transition-colors hover:bg-panel focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
                  <span className="font-mono text-primary-text">[{badgeNumber}]</span>
                  <span className="max-w-44 truncate">{item.title}</span>
                </PopoverTrigger>
                <PopoverContent align="start" className="w-80">
                  <PopoverTitle>{item.title}</PopoverTitle>
                  {item.source ? (
                    <p className="mt-1 mb-0 text-xs text-fg-muted">{item.source}</p>
                  ) : null}
                  {item.snippet ? <PopoverDescription>{item.snippet}</PopoverDescription> : null}
                  {safeUrl ? (
                    <a
                      href={safeUrl}
                      target={isExternal ? '_blank' : undefined}
                      rel={isExternal ? 'noopener noreferrer nofollow' : undefined}
                      aria-label={formatMessage(messages.ai.openSource, { title: item.title })}
                      className="mt-2 inline-block text-xs font-medium text-primary-text underline underline-offset-2 hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                    >
                      {formatMessage(messages.ai.openSource, { title: item.title })}
                    </a>
                  ) : null}
                </PopoverContent>
              </Popover>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
CitationList.displayName = 'CitationList';
