// SPDX-License-Identifier: MIT

import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { EventType } from '@ag-ui/core';
import { HopeProvider, type HopeMessages } from '@hopeui/ui';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import { ChatThread } from '../components/chat-thread.js';
import { MessageBubble } from '../components/message-bubble.js';
import { PromptComposer } from '../components/prompt-composer.js';
import { ThoughtChain } from '../components/thought-chain.js';
import { createAiThreadStore } from '../runtime/index.js';
import type { AiTransport } from '../transport/index.js';

const testDir = dirname(fileURLToPath(import.meta.url));
const zhMessages = JSON.parse(
  readFileSync(resolve(testDir, '../../../locales/src/messages/zh-CN.json'), 'utf8'),
) as HopeMessages;

describe('ThoughtChain', () => {
  it('starts collapsed by default, toggles on click, formats elapsed seconds, and passes axe', async () => {
    const onOpenChange = vi.fn();
    const { container } = render(
      <HopeProvider>
        <ThoughtChain
          text="Evaluating architecture trade-offs."
          startedAt={1000}
          endedAt={4000}
          onOpenChange={onOpenChange}
        />
      </HopeProvider>,
    );

    const toggle = screen.getByRole('button');
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(toggle).toHaveTextContent('Thought for 3s');
    expect(toggle).toHaveTextContent('Show reasoning');
    expect(screen.queryByText('Evaluating architecture trade-offs.')).not.toBeInTheDocument();

    fireEvent.click(toggle);
    expect(onOpenChange).toHaveBeenCalledWith(true);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(toggle).toHaveTextContent('Hide reasoning');
    const body = screen.getByText('Evaluating architecture trade-offs.');
    expect(body).toHaveClass('text-reasoning');

    const results = await axe(container);
    expect(results.violations).toHaveLength(0);
  });

  it('shows thinking indicator while streaming and supports controlled open prop and durationSeconds', () => {
    const onOpenChange = vi.fn();
    const { rerender } = render(
      <HopeProvider>
        <ThoughtChain text="Working..." streaming open onOpenChange={onOpenChange} />
      </HopeProvider>,
    );
    const btn = screen.getByRole('button');
    expect(btn).toHaveTextContent('Thinking');
    expect(screen.getByText('Working...')).toBeInTheDocument();
    fireEvent.click(btn);
    expect(onOpenChange).toHaveBeenCalledWith(false);

    rerender(
      <HopeProvider>
        <ThoughtChain text="Done." durationSeconds={7} />
      </HopeProvider>,
    );
    expect(screen.getByRole('button')).toHaveTextContent('Thought for 7s');
  });
});

describe('PromptComposer', () => {
  it('submits on Enter or button click, supports controlled mode, ignores Shift+Enter/IME, and switches to Stop', async () => {
    const onSend = vi.fn();
    const onStop = vi.fn();
    const onAttach = vi.fn();

    const { container, rerender } = render(
      <HopeProvider>
        <PromptComposer onSend={onSend} onStop={onStop} onAttach={onAttach} />
      </HopeProvider>,
    );

    const input = screen.getByRole('textbox');
    const sendButton = screen.getByRole('button', { name: 'Send' });
    expect(sendButton).toBeDisabled();

    fireEvent.click(screen.getByRole('button', { name: 'Attach files' }));
    expect(onAttach).toHaveBeenCalledTimes(1);

    fireEvent.change(input, { target: { value: 'Hello world' } });
    expect(sendButton).not.toBeDisabled();

    // Shift+Enter does not submit
    fireEvent.keyDown(input, { key: 'Enter', shiftKey: true });
    expect(onSend).not.toHaveBeenCalled();

    // IME composition Enter does not submit
    fireEvent.keyDown(input, { key: 'Enter', keyCode: 229 });
    expect(onSend).not.toHaveBeenCalled();

    // Plain Enter submits and clears input
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onSend).toHaveBeenCalledWith('Hello world');
    expect(input).toHaveValue('');

    // Form submit button click
    fireEvent.change(input, { target: { value: 'Via click' } });
    fireEvent.click(sendButton);
    expect(onSend).toHaveBeenCalledWith('Via click');

    // Controlled mode
    const onValueChange = vi.fn();
    rerender(
      <HopeProvider>
        <PromptComposer
          value="Controlled text"
          onValueChange={onValueChange}
          onSend={onSend}
          onStop={onStop}
        />
      </HopeProvider>,
    );
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Updated' } });
    expect(onValueChange).toHaveBeenCalledWith('Updated');

    // Running state shows Stop button
    rerender(
      <HopeProvider>
        <PromptComposer running onSend={onSend} onStop={onStop} />
      </HopeProvider>,
    );
    const stopButton = screen.getByRole('button', { name: 'Stop generating' });
    fireEvent.click(stopButton);
    expect(onStop).toHaveBeenCalledTimes(1);

    const results = await axe(container);
    expect(results.violations).toHaveLength(0);
  });
});

describe('MessageBubble', () => {
  it('renders user, assistant, system, developer, and tool roles with streaming aria-live="off" and HITL actions', async () => {
    const onResolve = vi.fn();
    const onRegenerate = vi.fn();

    const { container } = render(
      <HopeProvider>
        <div className="flex flex-col gap-2">
          <MessageBubble message={{ id: 's1', role: 'system', content: 'System prompt' }} />
          <MessageBubble message={{ id: 'd1', role: 'developer', content: 'Dev policy' }} />
          <MessageBubble message={{ id: 'u1', role: 'user', content: 'Run check' }} />
          <MessageBubble message={{ id: 't1', role: 'tool', content: '{"ok":true}' }} />
          <MessageBubble
            message={{ id: 'a1', role: 'assistant', content: 'Partial...', streaming: true }}
            toolCalls={[
              {
                id: 'tc1',
                name: 'deploy_preview',
                argsText: '{}',
                args: {},
                status: 'streaming',
              },
            ]}
            mathPlugins={null}
          />
          <MessageBubble
            message={{ id: 'a2', role: 'assistant', content: 'Need approval.' }}
            reasoning={{ text: 'Checked policy.', startedAt: 1000, endedAt: 3000 }}
            interrupts={[
              { id: 'intr-1', reason: 'approval', message: 'Approve production deploy?' },
            ]}
            onResolveInterrupt={onResolve}
            onRegenerate={onRegenerate}
            mathPlugins={null}
          />
        </div>
      </HopeProvider>,
    );

    const streamingArticle = container.querySelector('[data-streaming="true"]');
    expect(streamingArticle).toHaveAttribute('aria-live', 'off');
    expect(screen.getByText(/Running deploy_preview/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Approve' }));
    expect(onResolve).toHaveBeenCalledWith('intr-1', { approved: true });

    fireEvent.click(screen.getByRole('button', { name: 'Reject' }));
    expect(onResolve).toHaveBeenCalledWith('intr-1', { approved: false });

    fireEvent.click(screen.getByRole('button', { name: 'Regenerate' }));
    expect(onRegenerate).toHaveBeenCalledTimes(1);

    const results = await axe(container);
    expect(results.violations).toHaveLength(0);
  });
});

describe('ChatThread', () => {
  it('integrates with createAiThreadStore end-to-end and surfaces reconnecting and interrupted banners', async () => {
    const transport: AiTransport = {
      protocol: 'ag-ui',
      async *run(input) {
        yield { type: EventType.RUN_STARTED, threadId: input.threadId, runId: input.runId };
        yield { type: EventType.TEXT_MESSAGE_START, messageId: 'a1' };
        yield { type: EventType.TEXT_MESSAGE_CONTENT, messageId: 'a1', delta: 'Store reply.' };
        yield { type: EventType.TEXT_MESSAGE_END, messageId: 'a1' };
        yield { type: EventType.RUN_FINISHED, threadId: input.threadId, runId: input.runId };
      },
    };
    const store = createAiThreadStore({ transport });

    const { container } = render(
      <HopeProvider>
        <ChatThread store={store} mathPlugins={null} />
      </HopeProvider>,
    );

    const logRegion = screen.getByRole('log', { name: 'Conversation' });
    expect(logRegion).toHaveAttribute('aria-live', 'polite');

    const textbox = screen.getByRole('textbox');
    fireEvent.change(textbox, { target: { value: 'Hello store' } });
    fireEvent.keyDown(textbox, { key: 'Enter' });

    await waitFor(() => {
      expect(screen.getByText('Store reply.')).toBeInTheDocument();
    });

    // Trigger store-bound regenerate from rendered MessageBubble
    fireEvent.click(screen.getByRole('button', { name: 'Regenerate' }));
    await waitFor(() => {
      expect(screen.getByText('Store reply.')).toBeInTheDocument();
    });

    const results = await axe(container);
    expect(results.violations).toHaveLength(0);
  });

  it('triggers store-bound resolveInterrupt and stop actions directly from ChatThread UI', async () => {
    let runCount = 0;
    const transport: AiTransport = {
      protocol: 'ag-ui',
      async *run(input, signal) {
        runCount += 1;
        if (runCount === 1) {
          yield { type: EventType.TEXT_MESSAGE_START, messageId: 'a1' };
          yield { type: EventType.TEXT_MESSAGE_CONTENT, messageId: 'a1', delta: 'Confirm?' };
          yield { type: EventType.TEXT_MESSAGE_END, messageId: 'a1' };
          yield {
            type: EventType.RUN_FINISHED,
            threadId: input.threadId,
            runId: input.runId,
            outcome: {
              type: 'interrupt',
              interrupts: [{ id: 'intr-ui', reason: 'confirm', message: 'Run migration?' }],
            },
          };
          return;
        }
        await new Promise<void>((resolve) => {
          signal.addEventListener('abort', () => resolve(), { once: true });
        });
      },
    };
    const store = createAiThreadStore({ transport });

    render(
      <HopeProvider>
        <ChatThread store={store} mathPlugins={null} />
      </HopeProvider>,
    );

    const textbox = screen.getByRole('textbox');
    fireEvent.change(textbox, { target: { value: 'Migrate' } });
    fireEvent.keyDown(textbox, { key: 'Enter' });

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Approve' })).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole('button', { name: 'Approve' }));

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Stop generating' })).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole('button', { name: 'Stop generating' }));
    await waitFor(() => {
      expect(store.getState().status).toBe('cancelled');
    });
  });

  it('renders controlled reconnecting banner, error alert with regenerate, and standalone interrupts', async () => {
    const onRegenerate = vi.fn();
    const onResolveInterrupt = vi.fn();

    const { container } = render(
      <HopeProvider>
        <ChatThread
          messages={[{ id: 'u1', role: 'user', content: 'Deploy now' }]}
          interrupts={[{ id: 'intr-0', reason: 'confirm', message: 'Confirm action?' }]}
          status="error"
          connectionStatus="reconnecting"
          onRegenerate={onRegenerate}
          onResolveInterrupt={onResolveInterrupt}
          onSend={() => undefined}
          mathPlugins={null}
        />
      </HopeProvider>,
    );

    expect(screen.getByRole('status')).toHaveTextContent('Reconnecting');
    expect(screen.getByRole('alert')).toHaveTextContent('The response was interrupted.');

    fireEvent.click(screen.getByRole('button', { name: 'Regenerate' }));
    expect(onRegenerate).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: 'Approve' }));
    expect(onResolveInterrupt).toHaveBeenCalledWith('intr-0', { approved: true });

    fireEvent.click(screen.getByRole('button', { name: 'Reject' }));
    expect(onResolveInterrupt).toHaveBeenCalledWith('intr-0', { approved: false });

    const results = await axe(container);
    expect(results.violations).toHaveLength(0);
  });

  it('localizes AI UI labels via HopeProvider with zh-CN messages', () => {
    const cjkRe = /[\u4e00-\u9fff]/;

    render(
      <HopeProvider locale="zh-CN" messages={zhMessages}>
        <ChatThread
          messages={[
            { id: 'u1', role: 'user', content: 'Test' },
            { id: 'a1', role: 'assistant', content: 'Done' },
          ]}
          reasoning={{ a1: { text: 'Trace', startedAt: 0, endedAt: 2000 } }}
          status="error"
          connectionStatus="reconnecting"
          onSend={() => undefined}
          onRegenerate={() => undefined}
          mathPlugins={null}
        />
      </HopeProvider>,
    );

    const logRegion = screen.getByRole('log');
    expect(logRegion.getAttribute('aria-label')).toMatch(cjkRe);
    expect(screen.getByRole('status').textContent).toMatch(cjkRe);
    expect(screen.getByRole('alert').textContent).toMatch(cjkRe);
    expect(screen.getByRole('textbox').getAttribute('placeholder')).toMatch(cjkRe);
  });

  it('renders unmatched reasoning, pre-text standalone reasoning/toolCalls, tool args/results, truncation, cancellation, and retry action', async () => {
    const onRetry = vi.fn();

    // 1. Standalone reasoning & orphan toolCall arriving before any assistant message
    const { container: preTextContainer } = render(
      <HopeProvider>
        <ChatThread
          messages={[{ id: 'u1', role: 'user', content: 'Run audit' }]}
          reasoning={{ 'rsn-pre': { text: 'Planning tool invocation...', startedAt: 0 } }}
          toolCalls={{
            'tc-pre': {
              id: 'tc-pre',
              name: 'scan_repo',
              parentMessageId: 'pending-assistant',
              argsText: '{"path":"packages/ai"}',
              args: { path: 'packages/ai' },
              status: 'done',
              result: { issues: 0 },
            },
          }}
          status="running"
          showComposer={false}
          mathPlugins={null}
        />
      </HopeProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: /Thinking/ }));
    expect(screen.getByText('Planning tool invocation...')).toBeInTheDocument();
    expect(screen.getByText('scan_repo')).toBeInTheDocument();
    expect(preTextContainer.querySelector('[data-tool-args="true"]')?.textContent).toContain(
      'packages/ai',
    );
    expect(preTextContainer.querySelector('[data-tool-result="true"]')?.textContent).toContain(
      '"issues": 0',
    );
    expect((await axe(preTextContainer)).violations).toHaveLength(0);

    // 2. Unmatched AG-UI reasoning attached to latest assistant bubble + cancelled + truncated + onRetry
    const { container: fullContainer } = render(
      <HopeProvider>
        <ChatThread
          messages={[
            { id: 's1', role: 'system', content: 'Policy', truncated: true },
            { id: 't1', role: 'tool', content: 'Raw tool output', truncated: true },
            { id: 'u1', role: 'user', content: 'Explain', truncated: true },
            { id: 'a1', role: 'assistant', content: 'Partial answer', truncated: true },
          ]}
          reasoning={{
            'rsn-independent': {
              text: 'Independent reasoning trace',
              startedAt: 1000,
              endedAt: 3000,
            },
            'rsn-extra': { text: 'Secondary reasoning trace', startedAt: 3000, endedAt: 5000 },
          }}
          toolCalls={{
            'tc-empty': {
              id: 'tc-empty',
              name: 'ping',
              parentMessageId: 'a1',
              argsText: '',
              args: undefined,
              status: 'done',
            },
          }}
          status="cancelled"
          error={{ message: 'Transient error' }}
          onRetry={onRetry}
          showComposer={false}
          mathPlugins={null}
        />
      </HopeProvider>,
    );

    // Both reasoning traces are rendered (none dropped)
    const toggleButtons = fullContainer.querySelectorAll('button[aria-expanded]');
    expect(toggleButtons.length).toBe(2);
    for (const btn of toggleButtons) {
      fireEvent.click(btn);
    }
    expect(fullContainer.textContent).toContain('Independent reasoning trace');
    expect(fullContainer.textContent).toContain('Secondary reasoning trace');

    // Truncated & cancelled notices render accessible text
    const truncatedNodes = fullContainer.querySelectorAll('[data-truncated="true"]');
    expect(truncatedNodes.length).toBe(4);
    expect(truncatedNodes[0]?.textContent?.trim().length).toBeGreaterThan(0);

    const cancelledNode = fullContainer.querySelector('[data-cancelled="true"]');
    expect(cancelledNode).not.toBeNull();
    expect(cancelledNode?.textContent?.trim().length).toBeGreaterThan(0);

    // Retry button rendered in alert and fires callback
    const retryBtn = fullContainer.querySelector('[role="alert"] button');
    expect(retryBtn).not.toBeNull();
    expect(retryBtn?.textContent).toBe('Retry');
    fireEvent.click(retryBtn!);
    expect(onRetry).toHaveBeenCalledTimes(1);

    expect((await axe(fullContainer)).violations).toHaveLength(0);
  });

  it('renders error tool-call results and styling, reasoning/toolCall truncation notices, and accurate standalone cancellation across turns', async () => {
    // 1. Error tool-call with and without result + truncated reasoning & toolCall
    const { container: toolErrContainer } = render(
      <HopeProvider>
        <ChatThread
          messages={[
            { id: 'u1', role: 'user', content: 'Deploy release' },
            { id: 'a1', role: 'assistant', content: 'Checking status' },
          ]}
          reasoning={{
            a1: {
              text: 'Truncated thought trace...',
              startedAt: 0,
              endedAt: 2000,
              truncated: true,
            },
          }}
          toolCalls={{
            'tc-err-detail': {
              id: 'tc-err-detail',
              name: 'deploy_canary',
              parentMessageId: 'a1',
              argsText: '{"env":"prod"}',
              args: { env: 'prod' },
              status: 'error',
              result: 'Permission denied',
              truncated: true,
            },
            'tc-err-bare': {
              id: 'tc-err-bare',
              name: 'rejected_action',
              parentMessageId: 'a1',
              argsText: '',
              args: undefined,
              status: 'error',
            },
          }}
          status="idle"
          showComposer={false}
          mathPlugins={null}
        />
      </HopeProvider>,
    );

    const errDetails = toolErrContainer.querySelector('[data-tool-status="error"]');
    expect(errDetails).not.toBeNull();
    expect(toolErrContainer.querySelector('[data-tool-result="true"]')?.textContent).toContain(
      'Permission denied',
    );
    expect(toolErrContainer.querySelectorAll('[data-tool-error="true"]').length).toBe(2);
    expect(toolErrContainer.querySelectorAll('[data-truncated="true"]').length).toBe(2);
    expect((await axe(toolErrContainer)).violations).toHaveLength(0);

    // 2. Cancelled with 0 assistant messages renders standalone cancellation status
    const { container: zeroAssistantContainer } = render(
      <HopeProvider>
        <ChatThread
          messages={[{ id: 'u1', role: 'user', content: 'Stop before first token' }]}
          status="cancelled"
          showComposer={false}
          mathPlugins={null}
        />
      </HopeProvider>,
    );
    const standaloneCancelled = zeroAssistantContainer.querySelector(
      '[role="status"][data-cancelled="true"]',
    );
    expect(standaloneCancelled).not.toBeNull();
    expect((await axe(zeroAssistantContainer)).violations).toHaveLength(0);

    // 3. Multi-turn cancellation before turn-2 assistant starts does NOT mark turn-1 assistant cancelled
    const { container: multiTurnContainer } = render(
      <HopeProvider>
        <ChatThread
          messages={[
            { id: 'u1', role: 'user', content: 'Turn 1' },
            { id: 'a1', role: 'assistant', content: 'Completed turn 1 answer.' },
            { id: 'u2', role: 'user', content: 'Turn 2 aborted immediately' },
          ]}
          status="cancelled"
          showComposer={false}
          mathPlugins={null}
        />
      </HopeProvider>,
    );
    const assistantArticle = multiTurnContainer.querySelector('article[data-role="assistant"]');
    expect(assistantArticle?.querySelector('[data-cancelled="true"]')).toBeNull();
    expect(
      multiTurnContainer.querySelector('[role="status"][data-cancelled="true"]'),
    ).not.toBeNull();
    expect((await axe(multiTurnContainer)).violations).toHaveLength(0);

    // 4. Multi-turn Turn 2 before assistant starts: standalone interrupts & reasoning stay off Turn 1, and no stale Regenerate on Turn 1
    const onRegenerateTurn2 = vi.fn();
    const { container: turn2Container } = render(
      <HopeProvider>
        <ChatThread
          messages={[
            { id: 'u1', role: 'user', content: 'Turn 1 prompt' },
            { id: 'a1', role: 'assistant', content: 'Turn 1 reply' },
            { id: 'u2', role: 'user', content: 'Turn 2 prompt' },
          ]}
          reasoning={{ 'rsn-turn2': { text: 'Turn 2 reasoning', startedAt: 5000 } }}
          interrupts={[{ id: 'intr-turn2', reason: 'confirm', message: 'Approve Turn 2?' }]}
          status="awaiting-approval"
          onRegenerate={onRegenerateTurn2}
          onResolveInterrupt={vi.fn()}
          showComposer={false}
          mathPlugins={null}
        />
      </HopeProvider>,
    );
    const turn1Article = turn2Container.querySelector('article[data-role="assistant"]');
    expect(turn1Article).not.toBeNull();
    expect(turn1Article?.textContent).not.toContain('Approve Turn 2?');
    expect(turn1Article?.textContent).not.toContain('Regenerate');
    expect(turn2Container.textContent).toContain('Approve Turn 2?');
    expect(turn2Container.textContent).toContain('Thinking');
    expect((await axe(turn2Container)).violations).toHaveLength(0);
  });
});
