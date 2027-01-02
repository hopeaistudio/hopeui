// SPDX-License-Identifier: MIT

import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { HopeUIError, isHopeUIError } from '@hopeui/core';
import { Button, HopeProvider, type HopeMessages } from '@hopeui/ui';
import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import { AgentPlanCards } from '../entries/agent-plan-cards.js';
import { ArtifactPane } from '../entries/artifact-pane.js';
import { CitationList, sanitizeCitationUrl } from '../entries/citation-list.js';
import { CopilotDrawer } from '../entries/copilot-drawer.js';
import { ExecutionTimeline } from '../entries/execution-timeline.js';
import { FeedbackBar } from '../entries/feedback-bar.js';
import { MessageOutlineRail } from '../entries/message-outline-rail.js';
import { ThreadList } from '../entries/thread-list.js';
import { TokenUsageMeter } from '../entries/token-usage-meter.js';
import { ToolCallCard } from '../entries/tool-call-card.js';
import { WelcomePrompts } from '../entries/welcome-prompts.js';

const testDir = dirname(fileURLToPath(import.meta.url));
const zhMessages = JSON.parse(
  readFileSync(resolve(testDir, '../../../locales/src/messages/zh-CN.json'), 'utf8'),
) as HopeMessages;

afterEach(() => {
  vi.restoreAllMocks();
});

describe('ThreadList', () => {
  it('groups pinned & recent threads, filters via search, supports selection/create/empty state, and passes axe', async () => {
    const onSelect = vi.fn();
    const onCreate = vi.fn();
    const onPin = vi.fn();
    const onRename = vi.fn();
    const onDelete = vi.fn();

    const { container } = render(
      <HopeProvider>
        <ThreadList
          threads={[
            { id: 't1', title: 'Pinned Design', pinned: true, preview: 'Tokens discussion' },
            { id: 't2', title: 'Bug Triage', updatedAt: '2m', preview: 'Check SSE frames' },
          ]}
          activeThreadId="t1"
          onSelect={onSelect}
          onCreate={onCreate}
          onPin={onPin}
          onRename={onRename}
          onDelete={onDelete}
        />
      </HopeProvider>,
    );

    const activeBtn = screen.getByRole('button', { name: /^Pinned Design/i });
    expect(activeBtn).toHaveAttribute('aria-current', 'true');

    fireEvent.click(screen.getByRole('button', { name: /^Bug Triage/i }));
    expect(onSelect).toHaveBeenCalledWith('t2');

    fireEvent.click(screen.getByRole('button', { name: 'New conversation' }));
    expect(onCreate).toHaveBeenCalledTimes(1);

    const search = screen.getByPlaceholderText('Search conversations\u2026');
    fireEvent.change(search, { target: { value: 'nonexistent-query' } });
    expect(screen.getByText('No conversations yet')).toBeInTheDocument();

    fireEvent.change(search, { target: { value: '' } });
    expect(await axe(container)).toHaveNoViolations();
  });
});

describe('ToolCallCard', () => {
  it('displays status, duration, arguments/result CodeBlocks, HITL approval controls, and passes axe', async () => {
    const onApprove = vi.fn();
    const onReject = vi.fn();

    const { container, rerender } = render(
      <HopeProvider>
        <ToolCallCard
          toolCall={{
            id: 'tc-1',
            name: 'deploy_release',
            argsText: '{"env":"prod"}',
            args: { env: 'prod' },
            status: 'awaiting-approval',
            startedAt: 1000,
            endedAt: 2500,
          }}
          interrupt={{
            id: 'intr-1',
            reason: 'approval',
            message: 'Deploy to production?',
            toolCallId: 'tc-1',
          }}
          onApprove={onApprove}
          onReject={onReject}
        />
      </HopeProvider>,
    );

    expect(screen.getByText('Approval required for deploy_release')).toBeInTheDocument();
    expect(screen.getByText('1.5s')).toBeInTheDocument();
    expect(screen.getByText('Deploy to production?')).toBeInTheDocument();

    const commentInput = screen.getByPlaceholderText('Add an optional note\u2026');
    fireEvent.change(commentInput, { target: { value: 'Verified staging' } });
    fireEvent.click(screen.getByRole('button', { name: 'Approve' }));
    expect(onApprove).toHaveBeenCalledWith({ approved: true, comment: 'Verified staging' });

    fireEvent.click(screen.getByRole('button', { name: 'Reject' }));
    expect(onReject).toHaveBeenCalledWith({ approved: false });

    expect(await axe(container)).toHaveNoViolations();

    rerender(
      <HopeProvider>
        <ToolCallCard
          defaultOpen
          toolCall={{
            id: 'tc-2',
            name: 'fetch_logs',
            argsText: '{}',
            args: {},
            status: 'done',
            result: { ok: true },
            truncated: true,
            startedAt: 100,
            endedAt: 250,
          }}
        />
      </HopeProvider>,
    );
    expect(screen.getByText('Completed fetch_logs')).toBeInTheDocument();
    expect(screen.getByText('150ms')).toBeInTheDocument();
    expect(screen.getByText('Message truncated at 2 MiB limit.')).toBeInTheDocument();
  });
});

describe('CitationList', () => {
  it('enforces protocol whitelist, strips javascript:/data:/vbscript: with HUI-AI-XSS-001, and passes axe', async () => {
    expect(sanitizeCitationUrl('https://hopeai.studio/docs').safeUrl).toBe(
      'https://hopeai.studio/docs',
    );
    expect(sanitizeCitationUrl('/local/doc').safeUrl).toBe('/local/doc');
    expect(sanitizeCitationUrl('mailto:team@example.com').safeUrl).toBe('mailto:team@example.com');
    expect(
      isHopeUIError(sanitizeCitationUrl('javascript:alert(1)').violation, 'HUI-AI-XSS-001'),
    ).toBe(true);
    expect(
      isHopeUIError(sanitizeCitationUrl('data:text/html,xss').violation, 'HUI-AI-XSS-001'),
    ).toBe(true);
    expect(
      isHopeUIError(sanitizeCitationUrl('vbscript:msgbox(1)').violation, 'HUI-AI-XSS-001'),
    ).toBe(true);

    const violations: HopeUIError[] = [];
    const { container } = render(
      <HopeProvider>
        <CitationList
          citations={[
            {
              id: 'c1',
              title: 'Design Guide',
              url: 'https://hopeai.studio/design',
              snippet: 'Color contrast rules.',
            },
            {
              id: 'c2',
              title: 'Malicious Source',
              url: 'javascript:alert(1)',
              snippet: 'Should have no href.',
            },
          ]}
          onSecurityViolation={(err) => violations.push(err)}
        />
      </HopeProvider>,
    );

    expect(screen.getByText('2 sources')).toBeInTheDocument();
    expect(violations).toHaveLength(1);
    expect(isHopeUIError(violations[0], 'HUI-AI-XSS-001')).toBe(true);

    // Open malicious citation popover and verify no href link is rendered
    fireEvent.click(screen.getByRole('button', { name: /Malicious Source/i }));
    expect(screen.queryByRole('link', { name: /Malicious Source/i })).not.toBeInTheDocument();

    // Open safe citation popover and verify hardened external link
    fireEvent.click(screen.getByRole('button', { name: /Design Guide/i }));
    const link = screen.getByRole('link', { name: 'Open source Design Guide' });
    expect(link).toHaveAttribute('href', 'https://hopeai.studio/design');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer nofollow');

    expect(await axe(container)).toHaveNoViolations();
  });
});

describe('ArtifactPane', () => {
  it('switches Preview/Source tabs, resizes via keyboard separator (24px step), downloads Blob, and passes axe', async () => {
    const onWidthChange = vi.fn();
    const onClose = vi.fn();
    const createObjectURL = vi.fn(() => 'blob:mock-artifact');
    const revokeObjectURL = vi.fn();
    vi.stubGlobal('URL', { ...URL, createObjectURL, revokeObjectURL });

    const { container } = render(
      <HopeProvider>
        <ArtifactPane
          title="Report"
          kind="markdown"
          source="# Heading\n\nBody text"
          defaultWidth={480}
          minWidth={300}
          maxWidth={700}
          onWidthChange={onWidthChange}
          onClose={onClose}
        />
      </HopeProvider>,
    );

    const separator = screen.getByRole('separator', { name: 'Resize artifact pane' });
    expect(separator).toHaveAttribute('tabindex', '0');
    expect(separator).toHaveAttribute('aria-valuenow', '480');

    fireEvent.keyDown(separator, { key: 'ArrowLeft' });
    expect(onWidthChange).toHaveBeenLastCalledWith(504);
    expect(separator).toHaveAttribute('aria-valuenow', '504');

    fireEvent.keyDown(separator, { key: 'ArrowRight' });
    expect(onWidthChange).toHaveBeenLastCalledWith(480);

    fireEvent.keyDown(separator, { key: 'Home' });
    expect(onWidthChange).toHaveBeenLastCalledWith(300);

    fireEvent.keyDown(separator, { key: 'End' });
    expect(onWidthChange).toHaveBeenLastCalledWith(700);

    // Download button creates and revokes Blob URL
    fireEvent.click(screen.getByRole('button', { name: 'Download artifact' }));
    expect(createObjectURL).toHaveBeenCalledTimes(1);
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:mock-artifact');

    // Switch to Source tab
    fireEvent.click(screen.getByRole('tab', { name: 'Source' }));
    expect(screen.getByRole('tab', { name: 'Source' })).toHaveAttribute('aria-selected', 'true');

    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(onClose).toHaveBeenCalledTimes(1);

    expect(await axe(container)).toHaveNoViolations();
    vi.unstubAllGlobals();
  });
});

describe('CopilotDrawer & WelcomePrompts', () => {
  it('renders WelcomePrompts when empty, opens via trigger/hotkey, sends selected prompt, and passes axe', async () => {
    const onSend = vi.fn();
    const { container } = render(
      <HopeProvider>
        <CopilotDrawer
          defaultOpen
          hotkey="ctrl+."
          trigger={<Button type="button">Open Copilot</Button>}
          messages={[]}
          prompts={[
            {
              id: 'p1',
              title: 'Summarize changes',
              description: 'Draft release summary',
              prompt: 'Summarize the latest commits.',
            },
          ]}
          onSend={onSend}
        />
      </HopeProvider>,
    );

    expect(screen.getByRole('heading', { name: 'AI Copilot' })).toBeInTheDocument();
    expect(screen.getByText('How can I help you today?')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Summarize changes/i }));
    expect(onSend).toHaveBeenCalledWith('Summarize the latest commits.');

    // Standalone WelcomePrompts passes axe
    const welcomeRender = render(
      <HopeProvider>
        <WelcomePrompts
          prompts={[{ id: 'w1', title: 'Audit tokens', prompt: 'Audit contrast tokens.' }]}
          onSelectPrompt={vi.fn()}
        />
      </HopeProvider>,
    );
    expect(await axe(welcomeRender.container)).toHaveNoViolations();

    // Hotkey closes the drawer
    fireEvent.keyDown(window, { key: '.', ctrlKey: true });
    expect(await axe(container)).toHaveNoViolations();
  });
});

describe('AgentPlanCards', () => {
  it('renders all 5 step statuses, localized progress text, derives from storeSteps & activities, and passes axe', async () => {
    const { container, rerender } = render(
      <HopeProvider>
        <AgentPlanCards
          steps={[
            { id: '1', title: 'Gather context', status: 'completed' },
            {
              id: '2',
              title: 'Run analysis',
              status: 'in-progress',
              description: 'Scanning files',
            },
            { id: '3', title: 'Verify checks', status: 'pending' },
            { id: '4', title: 'Legacy step', status: 'skipped' },
            { id: '5', title: 'Deploy', status: 'failed' },
          ]}
        />
      </HopeProvider>,
    );

    expect(screen.getByText('1 of 5 steps completed')).toBeInTheDocument();
    expect(screen.getByText('Completed')).toBeInTheDocument();
    expect(screen.getByText('In progress')).toBeInTheDocument();
    expect(screen.getByText('Pending')).toBeInTheDocument();
    expect(screen.getByText('Skipped')).toBeInTheDocument();
    expect(screen.getByText('Failed')).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();

    rerender(
      <HopeProvider locale="zh-CN" messages={zhMessages}>
        <AgentPlanCards
          storeSteps={[
            { id: 's1', name: 'Build', status: 'completed', startedAt: 10, endedAt: 20 },
          ]}
        />
      </HopeProvider>,
    );
    expect(screen.getByText(zhMessages.ai.planTitle)).toBeInTheDocument();

    rerender(
      <HopeProvider>
        <AgentPlanCards
          activities={{
            a1: {
              messageId: 'a1',
              activityType: 'plan',
              updatedAt: 10,
              content: { steps: [{ id: 'p1', title: 'From activity', status: 'pending' }] },
            },
          }}
        />
      </HopeProvider>,
    );
    expect(screen.getByText('From activity')).toBeInTheDocument();
  });
});

describe('ExecutionTimeline', () => {
  it('renders chronological root items and nested collapsible subagent subtrees with isolated errors, and passes axe', async () => {
    const { container } = render(
      <HopeProvider>
        <ExecutionTimeline
          steps={[
            { id: 'st-root', name: 'Plan', status: 'completed', startedAt: 100, endedAt: 200 },
            {
              id: 'st-child',
              name: 'Query',
              status: 'running',
              startedAt: 350,
              subagentRunId: 'sub-1',
            },
          ]}
          subagents={{
            'sub-1': {
              id: 'sub-1',
              name: 'Researcher',
              description: 'Gathers references',
              status: 'error',
              startedAt: 300,
              endedAt: 500,
              error: { message: 'Timeout contacting index' },
            },
          }}
          toolCalls={{
            'tc-1': {
              id: 'tc-1',
              name: 'search',
              argsText: '{}',
              args: {},
              status: 'done',
              startedAt: 320,
              endedAt: 340,
              subagentRunId: 'sub-1',
            },
          }}
          activities={{
            'act-1': {
              messageId: 'act-1',
              activityType: 'progress',
              content: { pct: 50 },
              updatedAt: 250,
            },
          }}
        />
      </HopeProvider>,
    );

    expect(screen.getByText('Execution timeline')).toBeInTheDocument();
    expect(screen.getByText('Subagent Researcher')).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('Timeout contacting index');
    expect(screen.getByText('Query')).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });
});

describe('MessageOutlineRail', () => {
  it('extracts user prompts into nav outline, scrolls and focuses target on click, and passes axe', async () => {
    const onJump = vi.fn();
    const scrollIntoView = vi.fn();
    const focus = vi.fn();
    const fakeEl = document.createElement('article');
    fakeEl.scrollIntoView = scrollIntoView;
    fakeEl.focus = focus;

    const { container } = render(
      <HopeProvider>
        <MessageOutlineRail
          messages={[
            { id: 'u1', role: 'user', content: 'First prompt question' },
            { id: 'a1', role: 'assistant', content: 'Assistant reply' },
            { id: 'u2', role: 'user', content: 'Second prompt question' },
          ]}
          getMessageElement={(id) => (id === 'u2' ? fakeEl : null)}
          onJumpToMessage={onJump}
        />
      </HopeProvider>,
    );

    const nav = screen.getByRole('navigation', { name: 'Conversation outline' });
    expect(nav).toBeInTheDocument();
    expect(screen.queryByText(/Assistant reply/)).not.toBeInTheDocument();

    const secondBtn = screen.getByRole('button', { name: /Second prompt question/i });
    fireEvent.click(secondBtn);
    expect(onJump).toHaveBeenCalledWith('u2');
    expect(scrollIntoView).toHaveBeenCalledTimes(1);
    expect(focus).toHaveBeenCalledTimes(1);
    expect(secondBtn).toHaveAttribute('aria-current', 'location');

    expect(await axe(container)).toHaveNoViolations();
  });
});

describe('TokenUsageMeter', () => {
  it('aggregates TokenUsage via aggregateTokenUsage, exposes role="meter", opens Popover breakdown, and passes axe', async () => {
    const { container } = render(
      <HopeProvider>
        <TokenUsageMeter
          contextLimit={1000}
          usage={[
            {
              provider: 'openai',
              model: 'gpt-5',
              inputTokens: 200,
              outputTokens: 100,
              reasoningTokens: 40,
              cachedInputTokens: 50,
              totalTokens: 300,
            },
            {
              provider: 'openai',
              model: 'gpt-5',
              inputTokens: 150,
              outputTokens: 50,
              totalTokens: 200,
            },
          ]}
        />
      </HopeProvider>,
    );

    const meter = screen.getByRole('meter', { name: 'Token usage' });
    expect(meter).toHaveAttribute('aria-valuemin', '0');
    expect(meter).toHaveAttribute('aria-valuemax', '1000');
    expect(meter).toHaveAttribute('aria-valuenow', '500');
    expect(screen.getByText('50% of context window')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Token usage/i }));
    expect(screen.getByText('Input tokens')).toBeInTheDocument();
    expect(screen.getByText('350')).toBeInTheDocument();
    expect(screen.getByText('Output tokens')).toBeInTheDocument();
    expect(screen.getByText('150')).toBeInTheDocument();

    expect(await axe(container)).toHaveNoViolations();
  });
});

describe('FeedbackBar', () => {
  it('toggles aria-pressed ratings, submits negative feedback comment, announces role="status", and passes axe', async () => {
    const onSubmitFeedback = vi.fn();
    const { container } = render(
      <HopeProvider>
        <FeedbackBar
          messageId="msg-42"
          copyText="Assistant answer"
          onSubmitFeedback={onSubmitFeedback}
        />
      </HopeProvider>,
    );

    const helpfulBtn = screen.getByRole('button', { name: 'Helpful response' });
    const notHelpfulBtn = screen.getByRole('button', { name: 'Unhelpful response' });
    expect(helpfulBtn).toHaveAttribute('aria-pressed', 'false');
    expect(notHelpfulBtn).toHaveAttribute('aria-pressed', 'false');

    fireEvent.click(helpfulBtn);
    expect(helpfulBtn).toHaveAttribute('aria-pressed', 'true');
    expect(onSubmitFeedback).toHaveBeenCalledWith({ messageId: 'msg-42', rating: 'helpful' });
    expect(screen.getByText('Thank you for your feedback')).toHaveAttribute('role', 'status');

    fireEvent.click(notHelpfulBtn);
    expect(notHelpfulBtn).toHaveAttribute('aria-pressed', 'true');
    const reasonInput = screen.getByPlaceholderText('Tell us what could be improved\u2026');
    fireEvent.change(reasonInput, { target: { value: 'Missing edge case' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send feedback' }));

    expect(onSubmitFeedback).toHaveBeenLastCalledWith({
      messageId: 'msg-42',
      rating: 'not-helpful',
      comment: 'Missing edge case',
    });
    expect(screen.getByText('Thank you for your feedback')).toHaveAttribute('role', 'status');

    expect(await axe(container)).toHaveNoViolations();
  });
});

describe('Extended component edge cases & state variants', () => {
  it('covers ThreadList rename/pin/delete menu actions and controlled search', () => {
    const onPin = vi.fn();
    const onRename = vi.fn();
    const onDelete = vi.fn();
    const onSearchQueryChange = vi.fn();

    render(
      <HopeProvider>
        <ThreadList
          threads={[{ id: 't1', title: 'Alpha Thread', pinned: false }]}
          onSelect={vi.fn()}
          onPin={onPin}
          onRename={onRename}
          onDelete={onDelete}
          searchQuery=""
          onSearchQueryChange={onSearchQueryChange}
        />
      </HopeProvider>,
    );

    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'Alpha' } });
    expect(onSearchQueryChange).toHaveBeenCalledWith('Alpha');

    // Open menu -> Pin
    fireEvent.click(screen.getByRole('button', { name: 'Conversations: Alpha Thread' }));
    fireEvent.click(screen.getByText('Pin conversation'));
    expect(onPin).toHaveBeenCalledWith('t1', true);

    // Open menu -> Rename -> Escape cancels, then Rename -> Submit commits
    fireEvent.click(screen.getByRole('button', { name: 'Conversations: Alpha Thread' }));
    fireEvent.click(screen.getByText('Rename conversation'));
    const renameInput = screen.getByLabelText('Rename conversation');
    fireEvent.keyDown(renameInput, { key: 'Escape' });
    expect(screen.queryByLabelText('Rename conversation')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Conversations: Alpha Thread' }));
    fireEvent.click(screen.getByText('Rename conversation'));
    fireEvent.change(screen.getByLabelText('Rename conversation'), {
      target: { value: 'Renamed Thread' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Confirm' }));
    expect(onRename).toHaveBeenCalledWith('t1', 'Renamed Thread');

    // Open menu -> Delete
    fireEvent.click(screen.getByRole('button', { name: 'Conversations: Alpha Thread' }));
    fireEvent.click(screen.getByText('Delete conversation'));
    expect(onDelete).toHaveBeenCalledWith('t1');
  });

  it('covers ToolCallCard streaming, pending, error, string JSON/plain result, and resultText fallback', () => {
    const { rerender } = render(
      <HopeProvider>
        <ToolCallCard
          defaultOpen
          toolCall={{
            id: 'tc-s',
            name: 'search',
            argsText: '{"q":',
            args: undefined,
            status: 'streaming',
          }}
        />
      </HopeProvider>,
    );
    expect(screen.getByText('Running search\u2026')).toBeInTheDocument();

    rerender(
      <HopeProvider>
        <ToolCallCard
          defaultOpen
          toolCall={{
            id: 'tc-p',
            name: 'lint',
            argsText: '',
            args: undefined,
            status: 'pending',
            resultText: 'queued output',
          }}
        />
      </HopeProvider>,
    );
    expect(screen.getByText('Waiting to run lint')).toBeInTheDocument();

    rerender(
      <HopeProvider>
        <ToolCallCard
          defaultOpen
          toolCall={{
            id: 'tc-e',
            name: 'exec',
            argsText: '{"cmd":"rm"}',
            args: '{"cmd":"rm"}',
            status: 'error',
            result: 'plain error text',
          }}
        />
      </HopeProvider>,
    );
    expect(screen.getByText('exec failed')).toBeInTheDocument();
  });

  it('covers ArtifactPane code/html/diagram/text kinds, custom preview, pointer drag, and non-resizable mode', () => {
    const onWidthChange = vi.fn();
    const { rerender } = render(
      <HopeProvider>
        <ArtifactPane
          title="My Code"
          kind="code"
          language="ts"
          source="const x = 1;"
          defaultWidth={400}
          onWidthChange={onWidthChange}
        />
      </HopeProvider>,
    );

    const sep = screen.getByRole('separator', { name: 'Resize artifact pane' });
    fireEvent.pointerDown(sep, { clientX: 500 });
    fireEvent.pointerMove(window, { clientX: 460 });
    fireEvent.pointerUp(window);
    expect(onWidthChange).toHaveBeenCalledWith(440);

    rerender(
      <HopeProvider>
        <ArtifactPane kind="diagram" source="graph TD\nA-->B" resizable={false} width={500} />
      </HopeProvider>,
    );
    expect(screen.queryByRole('separator')).not.toBeInTheDocument();

    rerender(
      <HopeProvider>
        <ArtifactPane
          kind="html"
          source="<p>Hi</p>"
          preview={<div data-testid="custom-preview">Rendered preview</div>}
        />
      </HopeProvider>,
    );
    expect(screen.getByTestId('custom-preview')).toBeInTheDocument();
  });

  it('covers TokenUsageMeter warning/danger tones, no contextLimit, and multi-model breakdown', () => {
    const { rerender } = render(
      <HopeProvider>
        <TokenUsageMeter
          contextLimit={100}
          usage={[
            { provider: 'openai', model: 'm1', inputTokens: 50, outputTokens: 35, totalTokens: 85 },
            { provider: 'anthropic', model: 'm2', inputTokens: 8, outputTokens: 4 },
          ]}
        />
      </HopeProvider>,
    );
    expect(screen.getByText('97% of context window')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Token usage/i }));
    expect(screen.getByText('openai / m1')).toBeInTheDocument();
    expect(screen.getByText('anthropic / m2')).toBeInTheDocument();

    rerender(
      <HopeProvider>
        <TokenUsageMeter
          contextLimit={100}
          usage={[{ inputTokens: 82, outputTokens: 0, totalTokens: 82 }]}
        />
      </HopeProvider>,
    );
    expect(screen.getByText('82% of context window')).toBeInTheDocument();

    rerender(
      <HopeProvider>
        <TokenUsageMeter usage={[]} />
      </HopeProvider>,
    );
    expect(screen.getByText('0 Total tokens')).toBeInTheDocument();
  });

  it('covers ExecutionTimeline empty state, nested subagents, all tool states, CopilotDrawer with messages, CitationList empty, and MessageOutlineRail DOM lookup', () => {
    const { rerender } = render(
      <HopeProvider>
        <ExecutionTimeline />
      </HopeProvider>,
    );
    expect(screen.getByText('No data')).toBeInTheDocument();

    rerender(
      <HopeProvider>
        <ExecutionTimeline
          subagents={{
            parent: { id: 'parent', name: 'Parent', status: 'running', startedAt: 10 },
            child1: {
              id: 'child1',
              name: 'ChildDone',
              parentSubagentRunId: 'parent',
              status: 'completed',
              startedAt: 20,
              endedAt: 1200,
            },
            child2: {
              id: 'child2',
              name: 'ChildPaused',
              parentSubagentRunId: 'parent',
              status: 'suspended',
              startedAt: 30,
            },
          }}
          toolCalls={{
            t1: { id: 't1', name: 'a', argsText: '', args: undefined, status: 'streaming' },
            t2: { id: 't2', name: 'b', argsText: '', args: undefined, status: 'pending' },
            t3: { id: 't3', name: 'c', argsText: '', args: undefined, status: 'awaiting-approval' },
            t4: { id: 't4', name: 'd', argsText: '', args: undefined, status: 'error' },
          }}
        />
      </HopeProvider>,
    );
    expect(screen.getByText('Subagent ChildDone')).toBeInTheDocument();
    expect(screen.getByText('Subagent ChildPaused')).toBeInTheDocument();

    const emptyCit = render(
      <HopeProvider>
        <CitationList citations={[]} />
      </HopeProvider>,
    );
    expect(emptyCit.container.innerHTML).toBe('');

    const emptyRail = render(
      <HopeProvider>
        <MessageOutlineRail messages={[{ id: 'a1', role: 'assistant', content: 'Only AI' }]} />
      </HopeProvider>,
    );
    expect(emptyRail.container.innerHTML).toBe('');

    // CopilotDrawer with existing messages renders ChatThread
    render(
      <HopeProvider>
        <CopilotDrawer
          defaultOpen
          messages={[{ id: 'u1', role: 'user', content: 'Existing question in copilot' }]}
          onSend={vi.fn()}
        />
      </HopeProvider>,
    );
    expect(screen.getByText('Existing question in copilot')).toBeInTheDocument();

    // MessageOutlineRail default DOM lookup, IntersectionObserver callback, and long label truncation
    const observerCallbacks: IntersectionObserverCallback[] = [];
    class MockIntersectionObserver {
      constructor(cb: IntersectionObserverCallback) {
        observerCallbacks.push(cb);
      }
      observe() {}
      unobserve() {}
      disconnect() {}
    }
    vi.stubGlobal('IntersectionObserver', MockIntersectionObserver);
    const domScrollSpy = vi.fn();
    render(
      <HopeProvider>
        <div>
          <article data-message-id="dom-u1">Target prompt</article>
          <MessageOutlineRail
            maxLabelLength={12}
            messages={[
              {
                id: 'dom-u1',
                role: 'user',
                content: 'A very long prompt message that needs ellipsis truncation',
              },
            ]}
          />
        </div>
      </HopeProvider>,
    );
    const domTarget = document.querySelector('[data-message-id="dom-u1"]') as HTMLElement;
    domTarget.scrollIntoView = domScrollSpy;
    for (const cb of observerCallbacks) {
      cb(
        [{ isIntersecting: true, target: domTarget } as unknown as IntersectionObserverEntry],
        {} as IntersectionObserver,
      );
      cb(
        [{ isIntersecting: false, target: domTarget } as unknown as IntersectionObserverEntry],
        {} as IntersectionObserver,
      );
    }
    fireEvent.click(screen.getByRole('button', { name: /A very long/i }));
    expect(domScrollSpy).toHaveBeenCalled();
    vi.unstubAllGlobals();

    // WelcomePrompts with description and icon + FeedbackBar controlled value + empty negative comment
    render(
      <HopeProvider>
        <WelcomePrompts
          title="Custom Welcome"
          description="Pick one"
          prompts={[
            {
              id: 'w-icon',
              title: 'With Icon',
              description: 'Desc',
              prompt: 'Go',
              icon: <span>*</span>,
            },
          ]}
          onSelectPrompt={vi.fn()}
        />
        <FeedbackBar messageId="ctrl-1" value="helpful" onSubmitFeedback={vi.fn()} />
      </HopeProvider>,
    );
    expect(screen.getByText('Custom Welcome')).toBeInTheDocument();
    expect(screen.getByText('Pick one')).toBeInTheDocument();
  });

  it('covers audit regressions: citation backslash guard, ArtifactPane pointercancel/unmount cleanup, ToolCallCard approval auto-expand, TokenUsageMeter clamping, FeedbackBar controlled active state, localized AgentPlanCards fallback, and CopilotDrawer default trigger', () => {
    // 1. CitationList blocks /\ protocol-relative bypass
    expect(
      isHopeUIError(sanitizeCitationUrl('/\\evil.example/doc').violation, 'HUI-AI-XSS-001'),
    ).toBe(true);

    // 2. ArtifactPane cleans up window listeners on pointercancel and unmount
    const onWidthChange = vi.fn();
    const { unmount: unmountPane } = render(
      <HopeProvider>
        <ArtifactPane kind="code" source="x" defaultWidth={400} onWidthChange={onWidthChange} />
      </HopeProvider>,
    );
    const sep = screen.getByRole('separator', { name: 'Resize artifact pane' });
    fireEvent.pointerDown(sep, { clientX: 500 });
    fireEvent.pointerCancel(window);
    fireEvent.pointerMove(window, { clientX: 400 });
    expect(onWidthChange).not.toHaveBeenCalled();

    fireEvent.pointerDown(sep, { clientX: 500 });
    unmountPane();
    fireEvent.pointerMove(window, { clientX: 400 });
    expect(onWidthChange).not.toHaveBeenCalled();

    // 3. ToolCallCard auto-expands uncontrolled card when transitioning streaming -> awaiting-approval
    const { rerender: rerenderTool } = render(
      <HopeProvider>
        <ToolCallCard
          toolCall={{
            id: 'tc-auto',
            name: 'deploy',
            argsText: '{}',
            args: {},
            status: 'streaming',
          }}
        />
      </HopeProvider>,
    );
    expect(screen.queryByRole('button', { name: 'Approve' })).not.toBeInTheDocument();
    rerenderTool(
      <HopeProvider>
        <ToolCallCard
          toolCall={{
            id: 'tc-auto',
            name: 'deploy',
            argsText: '{}',
            args: {},
            status: 'awaiting-approval',
          }}
          interrupt={{ id: 'i-auto', reason: 'approval', message: 'Approve?' }}
          onApprove={vi.fn()}
        />
      </HopeProvider>,
    );
    expect(screen.getByRole('button', { name: 'Approve' })).toBeInTheDocument();

    // 4. TokenUsageMeter clamps negative/NaN values and percent within [0, 100]
    render(
      <HopeProvider>
        <TokenUsageMeter
          contextLimit={100}
          usage={[{ inputTokens: -20, outputTokens: Number.NaN, totalTokens: -50 }]}
        />
      </HopeProvider>,
    );
    const meter = screen.getByRole('meter', { name: 'Token usage' });
    expect(meter).toHaveAttribute('aria-valuenow', '0');
    expect(screen.getByText('0% of context window')).toBeInTheDocument();

    // 5. Controlled FeedbackBar keeps aria-pressed="true" while comment form is open
    render(
      <HopeProvider>
        <FeedbackBar messageId="ctrl-fb" value={undefined} onSubmitFeedback={vi.fn()} />
      </HopeProvider>,
    );
    const unhelpfulBtn = screen.getByRole('button', { name: 'Unhelpful response' });
    fireEvent.click(unhelpfulBtn);
    expect(unhelpfulBtn).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Send feedback' })).toBeInTheDocument();

    // 6. AgentPlanCards uses localized messages.ai.step fallback & CopilotDrawer showDefaultTrigger uses messages.ai.openCopilot
    render(
      <HopeProvider locale="zh-CN" messages={zhMessages}>
        <AgentPlanCards
          activities={{
            plan1: {
              messageId: 'plan1',
              activityType: 'plan',
              updatedAt: 1,
              content: { steps: [{ id: 's-untitled', status: 'pending' }] },
            },
          }}
        />
        <CopilotDrawer showDefaultTrigger messages={[]} onSend={vi.fn()} />
      </HopeProvider>,
    );
    expect(screen.getByText(`${zhMessages.ai.step} 1`)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: zhMessages.ai.openCopilot })).toBeInTheDocument();

    // 7. TokenUsageMeter guards NaN/Infinity contextLimit and negative/NaN per-model totals
    render(
      <HopeProvider>
        <TokenUsageMeter
          contextLimit={Number.NaN}
          usage={[
            { provider: 'p1', model: 'm1', inputTokens: -10, outputTokens: Number.NaN },
            { provider: 'p2', model: 'm2', totalTokens: -99 },
          ]}
        />
      </HopeProvider>,
    );
    expect(screen.getByText('0 Total tokens')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Token usage: 0 Total tokens/i }));
    expect(screen.getByText('p1 / m1')).toBeInTheDocument();
    expect(screen.getByText('p2 / m2')).toBeInTheDocument();
    expect(screen.queryByText('-99')).not.toBeInTheDocument();
    expect(screen.queryByText('NaN')).not.toBeInTheDocument();

    // 8. FeedbackBar supports Cancel button and Escape key to dismiss comment form cleanly
    const onSubmitFb = vi.fn();
    const { container: fbContainer } = render(
      <HopeProvider>
        <FeedbackBar messageId="cancel-fb" onSubmitFeedback={onSubmitFb} />
      </HopeProvider>,
    );
    const fbNotHelpful = fbContainer.querySelector(
      'button[aria-label="Unhelpful response"]',
    ) as HTMLButtonElement;
    fireEvent.click(fbNotHelpful);
    expect(fbContainer.querySelector('form')).toBeInTheDocument();
    const cancelBtn = fbContainer.querySelector('form button[type="button"]') as HTMLButtonElement;
    fireEvent.click(cancelBtn);
    expect(fbContainer.querySelector('form')).not.toBeInTheDocument();
    expect(fbNotHelpful).toHaveAttribute('aria-pressed', 'false');

    fireEvent.click(fbNotHelpful);
    const fbInput = fbContainer.querySelector('form input') as HTMLInputElement;
    fireEvent.keyDown(fbInput, { key: 'Escape' });
    expect(fbContainer.querySelector('form')).not.toBeInTheDocument();
    expect(onSubmitFb).not.toHaveBeenCalled();

    // 9. ArtifactPane kind="html" defaults source CodeBlock language to "html"
    const { container: htmlPane } = render(
      <HopeProvider>
        <ArtifactPane kind="html" source="<div>Hello</div>" />
      </HopeProvider>,
    );
    expect(htmlPane.textContent).toContain('html');

    // 10. ArtifactPane kind="diagram" uses dynamic backtick fence length so triple backticks cannot escape
    const maliciousDiagram = 'graph TD\nA-->B\n```\n[Injected Link](https://evil.example)';
    const { container: diagramPane } = render(
      <HopeProvider>
        <ArtifactPane kind="diagram" source={maliciousDiagram} />
      </HopeProvider>,
    );
    expect(diagramPane.querySelector('a[href="https://evil.example"]')).toBeNull();
    expect(diagramPane.textContent).toContain('[Injected Link]');
  });
});
