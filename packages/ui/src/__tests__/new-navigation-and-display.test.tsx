// SPDX-License-Identifier: MIT

import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
  Banner,
  Breadcrumb,
  Button,
  Code,
  CopyButton,
  CursorPagination,
  EmptyState,
  Heading,
  Kbd,
  Pagination,
  ScrollArea,
  ScrollAreaScrollbar,
  Separator,
  SkipLink,
  StatusPill,
  Text,
} from '../index.js';

describe('Breadcrumb', () => {
  it('renders links, non-link items, current item with aria-current="page", custom separator, and passes axe', async () => {
    const { container } = render(
      <div>
        <Breadcrumb
          items={[
            { label: 'Home', href: '/' },
            { label: 'Workspace' },
            { label: 'Projects', href: '/projects' },
            { label: 'Settings' },
          ]}
        />
        <Breadcrumb
          ariaLabel="Document path"
          separator="/"
          items={[
            { label: 'Docs', href: '/docs' },
            { label: 'Components', current: true },
            { label: 'Draft', current: false },
          ]}
        />
      </div>,
    );

    const homeLink = screen.getByRole('link', { name: 'Home' });
    expect(homeLink).toHaveAttribute('href', '/');
    expect(screen.getByRole('link', { name: 'Projects' })).toHaveAttribute('href', '/projects');

    // Non-link intermediate item is plain text without aria-current.
    const workspace = screen.getByText('Workspace');
    expect(workspace.tagName).toBe('SPAN');
    expect(workspace).not.toHaveAttribute('aria-current');

    // Implicit current last item without href.
    const settings = screen.getByText('Settings');
    expect(settings).toHaveAttribute('aria-current', 'page');

    // Explicit current item and custom separator.
    expect(screen.getByRole('navigation', { name: 'Document path' })).toBeInTheDocument();
    expect(screen.getByText('Components')).toHaveAttribute('aria-current', 'page');
    expect(screen.getByText('Draft')).not.toHaveAttribute('aria-current');
    expect(screen.getAllByText('/')).toHaveLength(2);

    expect(await axe(container)).toHaveNoViolations();
  });
});

describe('Pagination', () => {
  it('handles single page, zero pages, small range, and ellipses at start, middle, and end', async () => {
    const user = userEvent.setup();
    const onPageChange = vi.fn();

    const { container, rerender } = render(
      <Pagination page={1} pageCount={1} onPageChange={onPageChange} />,
    );

    expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();
    const page1Btn = screen.getByRole('button', { name: 'Page 1' });
    expect(page1Btn).toHaveAttribute('aria-current', 'page');
    await user.click(page1Btn);
    expect(onPageChange).not.toHaveBeenCalled();
    expect(await axe(container)).toHaveNoViolations();

    // Zero page count renders no page number buttons and disables bounds.
    rerender(<Pagination page={1} pageCount={0} onPageChange={onPageChange} />);
    expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();

    // Small count renders all pages without ellipsis.
    rerender(<Pagination page={2} pageCount={5} onPageChange={onPageChange} />);
    expect(screen.queryByText('\u2026')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Page 5' })).toBeInTheDocument();

    // Start of many pages (page 1 of 10): right ellipsis only.
    rerender(<Pagination page={1} pageCount={10} onPageChange={onPageChange} />);
    expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Next' })).toBeEnabled();
    expect(screen.getAllByText('\u2026')).toHaveLength(1);
    await user.click(screen.getByRole('button', { name: 'Next' }));
    expect(onPageChange).toHaveBeenLastCalledWith(2);

    // Middle of many pages (page 5 of 10): left and right ellipses.
    rerender(<Pagination page={5} pageCount={10} onPageChange={onPageChange} />);
    expect(screen.getAllByText('\u2026')).toHaveLength(2);
    expect(screen.getByRole('button', { name: 'Page 5' })).toHaveAttribute('aria-current', 'page');
    await user.click(screen.getByRole('button', { name: 'Previous' }));
    expect(onPageChange).toHaveBeenLastCalledWith(4);
    await user.click(screen.getByRole('button', { name: 'Page 6' }));
    expect(onPageChange).toHaveBeenLastCalledWith(6);
    expect(await axe(container)).toHaveNoViolations();

    // End of many pages (page 10 of 10): left ellipsis only, Next disabled.
    rerender(<Pagination page={10} pageCount={10} onPageChange={onPageChange} />);
    expect(screen.getByRole('button', { name: 'Previous' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();
    expect(screen.getAllByText('\u2026')).toHaveLength(1);
    await user.click(screen.getByRole('button', { name: 'Previous' }));
    expect(onPageChange).toHaveBeenLastCalledWith(9);
  });

  it('supports pageSize selector with pageSizeOptions and onPageSizeChange', async () => {
    const user = userEvent.setup();
    const onPageChange = vi.fn();
    const onPageSizeChange = vi.fn();

    const { container } = render(
      <Pagination
        page={1}
        pageCount={4}
        onPageChange={onPageChange}
        pageSize={10}
        pageSizeOptions={[10, 25, 50]}
        onPageSizeChange={onPageSizeChange}
        ariaLabel="Results pagination"
      />,
    );

    const nav = screen.getByRole('navigation', { name: 'Results pagination' });
    expect(nav).toBeInTheDocument();

    const select = screen.getByRole('combobox', { name: 'Rows per page' });
    expect(select).toHaveValue('10');
    await user.selectOptions(select, '25');
    expect(onPageSizeChange).toHaveBeenCalledWith(25);
    expect(await axe(container)).toHaveNoViolations();
  });

  it('renders sr-only pageOf summary by default and visible summary when showPageSummary is true', async () => {
    const { container, rerender } = render(
      <Pagination page={2} pageCount={8} onPageChange={vi.fn()} />,
    );

    const srSummary = screen.getByText('Page 2 of 8');
    expect(srSummary).toHaveClass('sr-only');

    rerender(<Pagination page={3} pageCount={8} showPageSummary onPageChange={vi.fn()} />);
    const visibleSummary = screen.getByText('Page 3 of 8');
    expect(visibleSummary).not.toHaveClass('sr-only');
    expect(await axe(container)).toHaveNoViolations();

    rerender(<Pagination page={1} pageCount={0} showPageSummary onPageChange={vi.fn()} />);
    expect(screen.queryByText(/Page \d+ of/)).not.toBeInTheDocument();
  });
});

describe('CursorPagination', () => {
  it('supports buttons mode with enabled/disabled previous and next states and passes axe', async () => {
    const user = userEvent.setup();
    const onPrevious = vi.fn();
    const onNext = vi.fn();

    const { container, rerender } = render(
      <CursorPagination hasPrevious={false} hasNext onPrevious={onPrevious} onNext={onNext} />,
    );

    expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled();
    const nextBtn = screen.getByRole('button', { name: 'Next' });
    expect(nextBtn).toBeEnabled();
    await user.click(nextBtn);
    expect(onNext).toHaveBeenCalledTimes(1);
    expect(await axe(container)).toHaveNoViolations();

    rerender(
      <CursorPagination hasPrevious hasNext={false} onPrevious={onPrevious} onNext={onNext} />,
    );
    const prevBtn = screen.getByRole('button', { name: 'Previous' });
    expect(prevBtn).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();
    await user.click(prevBtn);
    expect(onPrevious).toHaveBeenCalledTimes(1);

    // Loading state sets aria-busy and disables controls.
    rerender(
      <CursorPagination hasPrevious hasNext loading onPrevious={onPrevious} onNext={onNext} />,
    );
    expect(screen.getByRole('navigation', { name: 'Pagination' })).toHaveAttribute(
      'aria-busy',
      'true',
    );
    expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();
  });

  it('supports load-more mode including loading aria-busy and disabled when !hasNext', async () => {
    const user = userEvent.setup();
    const onNext = vi.fn();

    const { container, rerender } = render(
      <CursorPagination mode="load-more" hasNext onNext={onNext} ariaLabel="Feed pagination" />,
    );

    const loadMoreBtn = screen.getByRole('button', { name: 'Load more' });
    expect(loadMoreBtn).toBeEnabled();
    await user.click(loadMoreBtn);
    expect(onNext).toHaveBeenCalledTimes(1);
    expect(await axe(container)).toHaveNoViolations();

    rerender(
      <CursorPagination
        mode="load-more"
        hasNext
        loading
        onNext={onNext}
        ariaLabel="Feed pagination"
      />,
    );
    expect(screen.getByRole('navigation', { name: 'Feed pagination' })).toHaveAttribute(
      'aria-busy',
      'true',
    );
    expect(screen.getByRole('button', { name: 'Loading' })).toBeDisabled();

    rerender(
      <CursorPagination
        mode="load-more"
        hasNext={false}
        onNext={onNext}
        ariaLabel="Feed pagination"
      />,
    );
    expect(screen.getByRole('button', { name: 'Load more' })).toBeDisabled();
    expect(await axe(container)).toHaveNoViolations();
  });
});

describe('SkipLink', () => {
  it('renders default #main-content target and custom targetId and label without axe violations', async () => {
    const { container } = render(
      <div>
        <SkipLink />
        <SkipLink targetId="editor-workspace" label="Skip to editor" />
        <main id="main-content">Primary content</main>
        <section id="editor-workspace">Editor content</section>
      </div>,
    );

    const defaultSkip = screen.getByRole('link', { name: 'Skip to main content' });
    expect(defaultSkip).toHaveAttribute('href', '#main-content');
    expect(defaultSkip).toHaveClass('sr-only');

    const customSkip = screen.getByRole('link', { name: 'Skip to editor' });
    expect(customSkip).toHaveAttribute('href', '#editor-workspace');

    expect(await axe(container)).toHaveNoViolations();
  });
});

describe('Avatar', () => {
  it('renders shorthand sizes, default initials fallback, custom fallback, and explicit children mode without axe violations', async () => {
    const OriginalImage = window.Image;
    class LoadedImageMock {
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      crossOrigin: string | null = null;
      referrerPolicy = '';
      private currentSrc = '';

      get src(): string {
        return this.currentSrc;
      }

      set src(value: string) {
        this.currentSrc = value;
        queueMicrotask(() => {
          this.onload?.();
        });
      }
    }

    try {
      Object.defineProperty(window, 'Image', {
        writable: true,
        configurable: true,
        value: LoadedImageMock,
      });

      const { container } = render(
        <div>
          <Avatar size="sm" src="https://example.com/ada.png" alt="Ada Lovelace" fallback="AL" />
          <Avatar size="md" alt="Grace Hopper" />
          <Avatar size="lg" alt="Alan Turing" fallback="AT" />
          <Avatar alt="Katherine Johnson" size="md">
            <AvatarImage
              src="https://example.com/kj.png"
              alt="Katherine Johnson"
              className={() => 'custom-avatar-image'}
            />
            <AvatarFallback className={() => 'custom-avatar-fallback'}>KJ</AvatarFallback>
          </Avatar>
        </div>,
      );

      // Default initials derived from alt when fallback is omitted.
      expect(screen.getByText('GR')).toBeInTheDocument();
      expect(screen.getByText('AT')).toBeInTheDocument();
      expect(screen.getByText('GR').parentElement).toHaveClass('h-9', 'w-9');
      expect(screen.getByText('AT').parentElement).toHaveClass('h-12', 'w-12');

      const loadedImage = await screen.findByRole('img', { name: 'Katherine Johnson' });
      expect(loadedImage).toHaveClass('custom-avatar-image');

      const adaImage = await screen.findByRole('img', { name: 'Ada Lovelace' });
      expect(adaImage.parentElement).toHaveClass('h-7', 'w-7');

      expect(await axe(container)).toHaveNoViolations();
    } finally {
      Object.defineProperty(window, 'Image', {
        writable: true,
        configurable: true,
        value: OriginalImage,
      });
    }
  });

  it('renders custom fallback function className when image is absent', async () => {
    const { container } = render(
      <Avatar alt="Margaret Hamilton" size="md">
        <AvatarFallback className={() => 'custom-avatar-fallback'}>MH</AvatarFallback>
      </Avatar>,
    );

    expect(screen.getByText('MH')).toHaveClass('custom-avatar-fallback');
    expect(await axe(container)).toHaveNoViolations();
  });
});

describe('ScrollArea', () => {
  it('renders vertical, horizontal, and both orientations with and without aria-label and passes axe', async () => {
    const { container } = render(
      <div>
        <ScrollArea orientation="vertical" aria-label="Activity log" className="h-32">
          <p>Vertical scroll content</p>
        </ScrollArea>
        <ScrollArea orientation="horizontal" className="w-40">
          <p>Horizontal scroll content</p>
        </ScrollArea>
        <ScrollArea orientation="both" aria-label="Matrix grid" className="h-32 w-40">
          <p>Bidirectional scroll content</p>
          <ScrollAreaScrollbar orientation="vertical" className={() => 'custom-scrollbar'} />
        </ScrollArea>
      </div>,
    );

    const activityRegion = screen.getByRole('region', { name: 'Activity log' });
    expect(activityRegion).toHaveAttribute('tabindex', '0');

    const matrixRegion = screen.getByRole('region', { name: 'Matrix grid' });
    expect(matrixRegion).toBeInTheDocument();

    // Without aria-label, viewport does not receive role="region".
    const horizontalText = screen.getByText('Horizontal scroll content');
    expect(horizontalText.closest('[role="region"]')).toBeNull();

    expect(await axe(container)).toHaveNoViolations();
  });
});

describe('Separator', () => {
  it('renders decorative and non-decorative horizontal and vertical separators without axe violations', async () => {
    const { container } = render(
      <div>
        <Separator data-testid="dec-h" />
        <Separator orientation="vertical" data-testid="dec-v" />
        <Separator decorative={false} orientation="horizontal" />
        <Separator decorative={false} orientation="vertical" />
      </div>,
    );

    const decH = screen.getByTestId('dec-h');
    expect(decH).toHaveAttribute('role', 'none');
    expect(decH).toHaveAttribute('data-orientation', 'horizontal');

    const decV = screen.getByTestId('dec-v');
    expect(decV).toHaveAttribute('role', 'none');
    expect(decV).toHaveAttribute('data-orientation', 'vertical');

    const separators = screen.getAllByRole('separator');
    expect(separators).toHaveLength(2);
    expect(separators[0]).toHaveAttribute('aria-orientation', 'horizontal');
    expect(separators[1]).toHaveAttribute('aria-orientation', 'vertical');

    expect(await axe(container)).toHaveNoViolations();
  });
});

describe('EmptyState', () => {
  it('renders default title, custom icon/title/description/action, heading levels 2-4, and passes axe', async () => {
    const { container } = render(
      <div>
        <EmptyState />
        <EmptyState
          headingLevel={2}
          icon={<span data-testid="empty-icon">!</span>}
          title="No deployments found"
          description="Create a deployment pipeline to get started."
          action={<Button type="button">New deployment</Button>}
        />
        <EmptyState headingLevel={3} title="No logs available" />
        <EmptyState headingLevel={4} title="No alerts configured" />
      </div>,
    );

    expect(screen.getByRole('heading', { level: 2, name: 'Nothing here yet' })).toBeInTheDocument();
    expect(screen.getByTestId('empty-icon')).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 2, name: 'No deployments found' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Create a deployment pipeline to get started.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'New deployment' })).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 3, name: 'No logs available' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 4, name: 'No alerts configured' }),
    ).toBeInTheDocument();

    expect(await axe(container)).toHaveNoViolations();
  });
});

describe('Banner', () => {
  it('renders all 4 semantic variants with expected ARIA roles, supports icon, action, and dismissal, and passes axe', async () => {
    const user = userEvent.setup();
    const onDismissControlled = vi.fn();
    const onDismissUncontrolled = vi.fn();

    const { container } = render(
      <div>
        <Banner variant="info" icon={<span data-testid="info-icon">i</span>}>
          Scheduled maintenance tonight.
        </Banner>
        <Banner variant={null}>Default banner fallback.</Banner>
        <Banner
          variant="success"
          action={
            <Button type="button" size="sm">
              View report
            </Button>
          }
        >
          Backup completed successfully.
        </Banner>
        <Banner
          variant="warning"
          dismissible
          onDismiss={onDismissUncontrolled}
          dismissLabel="Dismiss warning"
        >
          Storage usage exceeds 85%.
        </Banner>
        <Banner variant="danger" onDismiss={onDismissControlled} dismissLabel="Dismiss error">
          Payment method declined.
        </Banner>
      </div>,
    );

    const statusBanners = screen.getAllByRole('status');
    expect(statusBanners).toHaveLength(3);
    expect(statusBanners[0]).toHaveTextContent('Scheduled maintenance tonight.');
    expect(statusBanners[1]).toHaveTextContent('Default banner fallback.');
    expect(statusBanners[2]).toHaveTextContent('Backup completed successfully.');
    expect(screen.getByTestId('info-icon')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'View report' })).toBeInTheDocument();

    const alertBanners = screen.getAllByRole('alert');
    expect(alertBanners).toHaveLength(2);
    expect(alertBanners[0]).toHaveTextContent('Storage usage exceeds 85%.');
    expect(alertBanners[1]).toHaveTextContent('Payment method declined.');

    expect(await axe(container)).toHaveNoViolations();

    // Uncontrolled dismissible banner removes itself and notifies onDismiss.
    await user.click(screen.getByRole('button', { name: 'Dismiss warning' }));
    expect(onDismissUncontrolled).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('Storage usage exceeds 85%.')).not.toBeInTheDocument();

    // Controlled banner (onDismiss without dismissible) notifies callback while remaining rendered.
    await user.click(screen.getByRole('button', { name: 'Dismiss error' }));
    expect(onDismissControlled).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Payment method declined.')).toBeInTheDocument();
  });
});

describe('StatusPill', () => {
  it('renders all 5 tones with dot and pulse combinations without axe violations', async () => {
    const { container } = render(
      <div>
        <StatusPill tone="neutral">Idle</StatusPill>
        <StatusPill tone={null}>Pending</StatusPill>
        <StatusPill tone="info" pulse>
          Syncing
        </StatusPill>
        <StatusPill tone="success" dot>
          Healthy
        </StatusPill>
        <StatusPill tone="warning" dot={false}>
          Degraded
        </StatusPill>
        <StatusPill tone="danger" dot pulse>
          Offline
        </StatusPill>
      </div>,
    );

    expect(screen.getByText('Idle')).toBeInTheDocument();
    expect(screen.getByText('Syncing')).toBeInTheDocument();
    expect(screen.getByText('Healthy')).toBeInTheDocument();
    expect(screen.getByText('Degraded')).toBeInTheDocument();
    expect(screen.getByText('Offline')).toBeInTheDocument();

    // Degraded has dot={false}, so its parent pill has no aria-hidden dot wrapper.
    const degradedPill = screen.getByText('Degraded').parentElement;
    expect(degradedPill?.querySelector('[aria-hidden="true"]')).toBeNull();

    // Syncing has dot={true} and pulse={true}, rendering a ping span.
    const syncingPill = screen.getByText('Syncing').parentElement;
    expect(syncingPill?.querySelector('.motion-safe\\:animate-ping')).not.toBeNull();

    expect(await axe(container)).toHaveNoViolations();
  });
});

describe('CopyButton', () => {
  it('copies text via clipboard API, invokes onCopied, announces via sr-only status, and respects disabled/preventDefault', async () => {
    const user = userEvent.setup();
    const writeText = vi.fn<(text: string) => Promise<void>>().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
      writable: true,
    });

    const onCopied = vi.fn();
    const onBlockedCopied = vi.fn();

    const { container } = render(
      <div>
        <CopyButton value="npm install @hopeui/ui" onCopied={onCopied} />
        <CopyButton value="secret-token" disabled onCopied={onBlockedCopied} copyLabel="Copy key" />
        <CopyButton
          value="prevented-value"
          copyLabel="Blocked copy"
          onClick={(event) => event.preventDefault()}
          onCopied={onBlockedCopied}
        />
      </div>,
    );

    const copyBtn = screen.getByRole('button', { name: 'Copy' });
    const disabledBtn = screen.getByRole('button', { name: 'Copy key' });
    expect(disabledBtn).toBeDisabled();
    expect(await axe(container)).toHaveNoViolations();

    await user.click(copyBtn);

    await waitFor(() => {
      expect(writeText).toHaveBeenCalledWith('npm install @hopeui/ui');
      expect(onCopied).toHaveBeenCalledWith('npm install @hopeui/ui');
    });

    // Live region announces Copied.
    const statusRegions = screen.getAllByRole('status');
    expect(statusRegions.some((region) => region.textContent === 'Copied')).toBe(true);
    expect(screen.getByRole('button', { name: 'Copied' })).toBeInTheDocument();

    // Prevented click does not copy.
    await user.click(screen.getByRole('button', { name: 'Blocked copy' }));
    expect(onBlockedCopied).not.toHaveBeenCalled();

    // Clipboard failure does not invoke onCopied.
    writeText.mockRejectedValueOnce(new Error('Clipboard denied'));
    const onFailedCopied = vi.fn();
    render(<CopyButton value="fail-value" copyLabel="Try copy" onCopied={onFailedCopied} />);
    await user.click(screen.getByRole('button', { name: 'Try copy' }));
    await waitFor(() => {
      expect(writeText).toHaveBeenCalledWith('fail-value');
    });
    expect(onFailedCopied).not.toHaveBeenCalled();
  });
});

describe('Typography', () => {
  it('renders Heading levels 1-6 with default and custom sizes, Text variants, Code, and Kbd without axe violations', async () => {
    const { container } = render(
      <div>
        <Heading level={1}>Level 1 heading</Heading>
        <Heading level={2}>Level 2 heading</Heading>
        <Heading level={3}>Level 3 heading</Heading>
        <Heading level={4}>Level 4 heading</Heading>
        <Heading level={5}>Level 5 heading</Heading>
        <Heading level={6} size="xs">
          Level 6 heading
        </Heading>

        <Text>Default paragraph</Text>
        <Text as="span" size="xs" tone="muted">
          Muted inline text
        </Text>
        <Text as="div" size="lg" tone="primary">
          Primary block text
        </Text>
        <Text size="md" tone="success">
          Success text
        </Text>
        <Text tone="warning">Warning text</Text>
        <Text tone="danger">Danger text</Text>
        <Text tone="faint">Faint text</Text>

        <Code>pnpm test</Code>
        <Kbd>Ctrl+K</Kbd>
      </div>,
    );

    expect(screen.getByRole('heading', { level: 1, name: 'Level 1 heading' })).toHaveClass(
      'text-3xl',
    );
    expect(screen.getByRole('heading', { level: 2, name: 'Level 2 heading' })).toHaveClass(
      'text-2xl',
    );
    expect(screen.getByRole('heading', { level: 3, name: 'Level 3 heading' })).toHaveClass(
      'text-xl',
    );
    expect(screen.getByRole('heading', { level: 4, name: 'Level 4 heading' })).toHaveClass(
      'text-lg',
    );
    expect(screen.getByRole('heading', { level: 5, name: 'Level 5 heading' })).toHaveClass(
      'text-base',
    );
    expect(screen.getByRole('heading', { level: 6, name: 'Level 6 heading' })).toHaveClass(
      'text-xs',
    );

    expect(screen.getByText('Default paragraph').tagName).toBe('P');
    expect(screen.getByText('Muted inline text').tagName).toBe('SPAN');
    expect(screen.getByText('Primary block text').tagName).toBe('DIV');
    expect(screen.getByText('Success text')).toHaveClass('text-ok');
    expect(screen.getByText('Warning text')).toHaveClass('text-warning');
    expect(screen.getByText('Danger text')).toHaveClass('text-destructive');
    expect(screen.getByText('Faint text')).toHaveClass('text-fg-faint');

    const codeEl = screen.getByText('pnpm test');
    expect(codeEl.tagName).toBe('CODE');

    const kbdEl = screen.getByText('Ctrl+K');
    expect(kbdEl.tagName).toBe('KBD');

    expect(await axe(container)).toHaveNoViolations();
  });
});
