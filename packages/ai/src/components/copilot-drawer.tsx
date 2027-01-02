// SPDX-License-Identifier: MIT
'use client';

import type { Interrupt } from '@ag-ui/core';
import { useControllableState, useHotkeys } from '@hopeui/hooks';
import { Button, Drawer, DrawerContent, DrawerTrigger, cn, useHope } from '@hopeui/ui';
import * as React from 'react';
import type { MermaidRenderer } from '../markdown/mermaid.js';
import type { MathPluginPair } from '../markdown/streaming-markdown.js';
import type {
  AiInterruptDecision,
  AiMessage,
  AiReasoningState,
  AiThreadError,
  AiThreadState,
  AiThreadStatus,
  AiThreadStore,
  AiToolCallState,
} from '../runtime/store.js';
import type { ResilienceStatus } from '../transport/types.js';
import { ChatThread } from './chat-thread.js';
import { PromptComposer } from './prompt-composer.js';
import { WelcomePrompts, type WelcomePromptItem } from './welcome-prompts.js';

const NOOP_SUBSCRIBE = () => () => undefined;
const GET_NULL_STATE = (): AiThreadState | null => null;

/** Props for the {@link CopilotDrawer} slide-over AI assistant panel. */
export interface CopilotDrawerProps {
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  side?: 'right' | 'left';
  title?: string;
  description?: string;
  hotkey?: string;
  trigger?: React.ReactNode;
  showDefaultTrigger?: boolean;
  prompts?: readonly WelcomePromptItem[];
  store?: AiThreadStore;
  messages?: readonly AiMessage[];
  reasoning?: Readonly<Record<string, AiReasoningState>>;
  toolCalls?: Readonly<Record<string, AiToolCallState>>;
  interrupts?: readonly Interrupt[];
  status?: AiThreadStatus;
  connectionStatus?: ResilienceStatus;
  error?: AiThreadError;
  onSend?: (content: string) => void | Promise<void>;
  onStop?: () => void;
  onRegenerate?: () => void | Promise<void>;
  onRetry?: () => void;
  onResolveInterrupt?: (interruptId: string, decision: AiInterruptDecision) => void | Promise<void>;
  onAttach?: () => void;
  composerPlaceholder?: string;
  mathPlugins?: MathPluginPair | null;
  mermaidRenderer?: MermaidRenderer | null;
  className?: string;
}

/**
 * Slide-over AI Copilot drawer built directly on `@hopeui/ui` {@link Drawer} with zero
 * `@hopeui/shell` dependency. Integrates {@link ChatThread}, empty-state {@link WelcomePrompts},
 * {@link PromptComposer}, and optional global toggle shortcut via `@hopeui/hooks` `useHotkeys`.
 */
export function CopilotDrawer({
  open: controlledOpen,
  defaultOpen = false,
  onOpenChange,
  side = 'right',
  title,
  description,
  hotkey,
  trigger,
  showDefaultTrigger = false,
  prompts,
  store,
  messages: controlledMessages,
  reasoning,
  toolCalls,
  interrupts,
  status: controlledStatus,
  connectionStatus,
  error,
  onSend,
  onStop,
  onRegenerate,
  onRetry,
  onResolveInterrupt,
  onAttach,
  composerPlaceholder,
  mathPlugins,
  mermaidRenderer,
  className,
}: CopilotDrawerProps) {
  const { messages: uiMessages } = useHope();
  const [isOpen, setIsOpen] = useControllableState({
    value: controlledOpen,
    defaultValue: defaultOpen,
    onChange: onOpenChange,
  });

  useHotkeys(
    hotkey ?? '',
    () => {
      setIsOpen(!isOpen);
    },
    { enabled: Boolean(hotkey && hotkey.trim().length > 0) },
  );

  const storeState = React.useSyncExternalStore(
    store ? store.subscribe : NOOP_SUBSCRIBE,
    store ? store.getState : GET_NULL_STATE,
    store ? store.getState : GET_NULL_STATE,
  );

  const threadMessages = controlledMessages ?? storeState?.messages ?? [];
  const resolvedStatus: AiThreadStatus = controlledStatus ?? storeState?.status ?? 'idle';
  const resolvedSend = onSend ?? (store ? (text: string) => store.send(text) : undefined);
  const resolvedStop = onStop ?? (store ? () => store.stop() : undefined);

  const resolvedTitle = title ?? uiMessages.ai.copilotTitle;
  const showWelcome = threadMessages.length === 0 && Boolean(prompts && prompts.length > 0);

  return (
    <Drawer open={isOpen} onOpenChange={setIsOpen}>
      {trigger ? (
        <DrawerTrigger asChild>{trigger}</DrawerTrigger>
      ) : showDefaultTrigger ? (
        <DrawerTrigger asChild>
          <Button type="button" variant="outline" size="sm">
            {uiMessages.ai.openCopilot}
          </Button>
        </DrawerTrigger>
      ) : null}
      <DrawerContent
        title={resolvedTitle}
        description={description}
        side={side}
        className={cn('max-w-lg', className)}
      >
        <div className="flex min-h-0 flex-1 flex-col gap-3">
          {showWelcome && prompts ? (
            <>
              <div className="flex-1 overflow-y-auto">
                <WelcomePrompts
                  prompts={prompts}
                  onSelectPrompt={(item) => {
                    void resolvedSend?.(item.prompt);
                  }}
                />
              </div>
              {resolvedSend ? (
                <PromptComposer
                  running={resolvedStatus === 'running'}
                  onSend={(text) => {
                    void resolvedSend(text);
                  }}
                  onStop={resolvedStop}
                  onAttach={onAttach}
                  placeholder={composerPlaceholder}
                />
              ) : null}
            </>
          ) : (
            <ChatThread
              store={store}
              messages={controlledMessages}
              reasoning={reasoning}
              toolCalls={toolCalls}
              interrupts={interrupts}
              status={controlledStatus}
              connectionStatus={connectionStatus}
              error={error}
              onSend={onSend}
              onStop={onStop}
              onRegenerate={onRegenerate}
              onRetry={onRetry}
              onResolveInterrupt={onResolveInterrupt}
              onAttach={onAttach}
              composerPlaceholder={composerPlaceholder}
              mathPlugins={mathPlugins}
              mermaidRenderer={mermaidRenderer}
              className="min-h-0 flex-1 border-0 bg-transparent p-0"
            />
          )}
        </div>
      </DrawerContent>
    </Drawer>
  );
}
CopilotDrawer.displayName = 'CopilotDrawer';
