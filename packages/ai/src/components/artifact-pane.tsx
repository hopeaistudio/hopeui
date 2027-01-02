// SPDX-License-Identifier: MIT
'use client';

import {
  Button,
  CopyButton,
  ScrollArea,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  cn,
  useHope,
} from '@hopeui/ui';
import * as React from 'react';
import { CodeBlock } from '../code/code-block.js';
import type { MermaidRenderer } from '../markdown/mermaid.js';
import { StreamingMarkdown, type MathPluginPair } from '../markdown/streaming-markdown.js';

/** Content kind rendered by {@link ArtifactPane}. */
export type ArtifactKind = 'code' | 'markdown' | 'html' | 'diagram' | 'text';

/** Props for the {@link ArtifactPane} preview/source workspace panel. */
export interface ArtifactPaneProps {
  title?: string;
  kind?: ArtifactKind;
  language?: string;
  source: string;
  preview?: React.ReactNode;
  filename?: string;
  defaultTab?: 'preview' | 'source';
  resizable?: boolean;
  defaultWidth?: number;
  minWidth?: number;
  maxWidth?: number;
  width?: number;
  onWidthChange?: (width: number) => void;
  onClose?: () => void;
  mathPlugins?: MathPluginPair | null;
  mermaidRenderer?: MermaidRenderer | null;
  className?: string;
}

const RESIZE_STEP_PX = 24;

function clampWidth(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, Math.round(value)));
}

function defaultDownloadFilename(
  title: string | undefined,
  kind: ArtifactKind,
  language?: string,
): string {
  const safeBase =
    (title ?? 'artifact')
      .toLowerCase()
      .replace(/[^a-z0-9._-]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'artifact';
  if (kind === 'markdown') {
    return `${safeBase}.md`;
  }
  if (kind === 'html') {
    return `${safeBase}.html`;
  }
  if (kind === 'diagram') {
    return `${safeBase}.mmd`;
  }
  if (language && /^[a-z0-9]+$/i.test(language)) {
    return `${safeBase}.${language.toLowerCase()}`;
  }
  return `${safeBase}.txt`;
}

function wrapMermaidFence(source: string): string {
  let maxTicks = 2;
  const matches = source.match(/`+/g);
  if (matches) {
    for (const run of matches) {
      if (run.length > maxTicks) {
        maxTicks = run.length;
      }
    }
  }
  const fence = '`'.repeat(maxTicks + 1);
  return `${fence}mermaid\n${source}\n${fence}`;
}

/**
 * Side workspace pane for inspecting generated code, documents, or diagrams with Preview/Source
 * tabs, clipboard copy, Blob download, and a built-in zero-dependency keyboard-accessible
 * resize separator (`role="separator"`, `ArrowLeft`/`ArrowRight` 24px step).
 */
export function ArtifactPane({
  title,
  kind = 'code',
  language,
  source,
  preview,
  filename,
  defaultTab = 'preview',
  resizable = true,
  defaultWidth = 480,
  minWidth = 280,
  maxWidth = 960,
  width: controlledWidth,
  onWidthChange,
  onClose,
  mathPlugins,
  mermaidRenderer,
  className,
}: ArtifactPaneProps) {
  const { messages } = useHope();
  const [internalWidth, setInternalWidth] = React.useState(() =>
    clampWidth(defaultWidth, minWidth, maxWidth),
  );
  const currentWidth =
    controlledWidth !== undefined ? clampWidth(controlledWidth, minWidth, maxWidth) : internalWidth;

  const updateWidth = React.useCallback(
    (next: number) => {
      const clamped = clampWidth(next, minWidth, maxWidth);
      if (controlledWidth === undefined) {
        setInternalWidth(clamped);
      }
      onWidthChange?.(clamped);
    },
    [controlledWidth, maxWidth, minWidth, onWidthChange],
  );

  const handleSeparatorKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      updateWidth(currentWidth + RESIZE_STEP_PX);
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      updateWidth(currentWidth - RESIZE_STEP_PX);
    } else if (event.key === 'Home') {
      event.preventDefault();
      updateWidth(minWidth);
    } else if (event.key === 'End') {
      event.preventDefault();
      updateWidth(maxWidth);
    }
  };

  const cleanupDragRef = React.useRef<(() => void) | null>(null);

  React.useEffect(() => {
    return () => {
      cleanupDragRef.current?.();
      cleanupDragRef.current = null;
    };
  }, []);

  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (typeof window === 'undefined') {
      return;
    }
    cleanupDragRef.current?.();
    const startX = event.clientX;
    const startWidth = currentWidth;
    const handleMove = (moveEvent: PointerEvent) => {
      updateWidth(startWidth + (startX - moveEvent.clientX));
    };
    const cleanup = () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', cleanup);
      window.removeEventListener('pointercancel', cleanup);
      if (cleanupDragRef.current === cleanup) {
        cleanupDragRef.current = null;
      }
    };
    cleanupDragRef.current = cleanup;
    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', cleanup);
    window.addEventListener('pointercancel', cleanup);
  };

  const handleDownload = () => {
    if (typeof document === 'undefined' || typeof URL === 'undefined') {
      return;
    }
    const blob = new Blob([source], { type: 'text/plain;charset=utf-8' });
    const objectUrl = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = objectUrl;
    anchor.download = filename ?? defaultDownloadFilename(title, kind, language);
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(objectUrl);
  };

  const resolvedTitle = title ?? messages.ai.artifact;
  const resolvedLanguage =
    language ??
    (kind === 'diagram'
      ? 'mermaid'
      : kind === 'markdown'
        ? 'markdown'
        : kind === 'html'
          ? 'html'
          : undefined);

  const previewNode =
    preview !== undefined ? (
      preview
    ) : kind === 'markdown' ? (
      <StreamingMarkdown
        content={source}
        mathPlugins={mathPlugins}
        mermaidRenderer={mermaidRenderer}
      />
    ) : kind === 'diagram' ? (
      <StreamingMarkdown content={wrapMermaidFence(source)} mermaidRenderer={mermaidRenderer} />
    ) : (
      <CodeBlock code={source} language={resolvedLanguage} className="my-0" />
    );

  return (
    <div
      className={cn(
        'relative flex max-w-full shrink-0 rounded-lg border border-line bg-panel text-fg',
        className,
      )}
      style={resizable ? { width: `${currentWidth}px` } : undefined}
    >
      {resizable
        ? React.createElement(
            'div',
            {
              role: 'separator',
              'aria-orientation': 'vertical',
              'aria-label': messages.ai.resizePane,
              'aria-valuemin': minWidth,
              'aria-valuemax': maxWidth,
              'aria-valuenow': currentWidth,
              tabIndex: 0,
              onKeyDown: handleSeparatorKeyDown,
              onPointerDown: handlePointerDown,
              className:
                'flex w-2 shrink-0 cursor-col-resize items-center justify-center border-r border-line bg-panel-2/60 transition-colors hover:bg-primary/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
            },
            <span aria-hidden="true" className="h-8 w-0.5 rounded-full bg-fg-faint" />,
          )
        : null}

      <section aria-label={resolvedTitle} className="flex min-w-0 flex-1 flex-col">
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-2.5">
          <h2 className="m-0 truncate text-sm font-semibold text-fg">{resolvedTitle}</h2>
          <div className="flex items-center gap-1.5">
            <CopyButton value={source} size="sm" variant="ghost" />
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={handleDownload}
              aria-label={messages.ai.downloadArtifact}
            >
              {messages.ai.downloadArtifact}
            </Button>
            {onClose ? (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={onClose}
                aria-label={messages.common.close}
              >
                {messages.common.close}
              </Button>
            ) : null}
          </div>
        </header>

        <Tabs defaultValue={defaultTab} className="flex flex-1 flex-col p-3">
          <TabsList className="self-start">
            <TabsTrigger value="preview">{messages.ai.artifactPreview}</TabsTrigger>
            <TabsTrigger value="source">{messages.ai.artifactSource}</TabsTrigger>
          </TabsList>

          <TabsContent value="preview" className="flex-1">
            <ScrollArea
              aria-label={messages.ai.artifactPreview}
              className="max-h-[32rem]"
              viewportClassName="p-1"
            >
              {previewNode}
            </ScrollArea>
          </TabsContent>

          <TabsContent value="source" className="flex-1">
            <ScrollArea
              aria-label={messages.ai.artifactSource}
              className="max-h-[32rem]"
              viewportClassName="p-1"
            >
              <CodeBlock
                code={source}
                language={resolvedLanguage}
                filename={filename}
                className="my-0"
              />
            </ScrollArea>
          </TabsContent>
        </Tabs>
      </section>
    </div>
  );
}
ArtifactPane.displayName = 'ArtifactPane';
