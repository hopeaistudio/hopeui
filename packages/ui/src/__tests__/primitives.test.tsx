import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import {
  Alert,
  AlertDescription,
  AlertTitle,
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  Input,
  Label,
  NativeSelect,
  Progress,
  Skeleton,
  Spinner,
  Switch,
  Textarea,
  cn,
} from '../index.js';

describe('core primitives and feedback components', () => {
  it('merges Tailwind classes via cn', () => {
    const includeHidden = false;
    expect(cn('px-2 py-1', 'px-4', includeHidden && 'hidden')).toBe('py-1 px-4');
  });

  it('renders Button variants, sizes, asChild, and disabled state without axe violations', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    const { container } = render(
      <div>
        <Button onClick={onClick}>Primary</Button>
        <Button variant="outline" size="sm">
          Outline
        </Button>
        <Button variant="ghost" size="lg">
          Ghost
        </Button>
        <Button variant="link">Learn more</Button>
        <Button variant="destructive">Delete</Button>
        <Button disabled onClick={onClick}>
          Disabled
        </Button>
        <Button asChild>
          <a href="#docs">Link button</a>
        </Button>
      </div>,
    );

    const linkBtn = screen.getByRole('button', { name: 'Learn more' });
    expect(linkBtn.className).toContain('text-primary-text');
    expect(screen.getByRole('link', { name: 'Link button' })).toHaveAttribute('href', '#docs');

    await user.click(screen.getByRole('button', { name: 'Primary' }));
    expect(onClick).toHaveBeenCalledTimes(1);

    const disabledBtn = screen.getByRole('button', { name: 'Disabled' });
    expect(disabledBtn).toBeDisabled();
    await user.click(disabledBtn);
    expect(onClick).toHaveBeenCalledTimes(1);

    expect(await axe(container)).toHaveNoViolations();
  });

  it('renders all Badge variants without axe violations', async () => {
    const { container } = render(
      <div>
        <Badge>Default</Badge>
        <Badge variant="ok">Healthy</Badge>
        <Badge variant="danger">Failed</Badge>
        <Badge variant="warn">Pending</Badge>
      </div>,
    );
    expect(screen.getByText('Healthy')).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it('renders Card family including asChild without axe violations', async () => {
    const { container } = render(
      <>
        <Card>
          <CardHeader>
            <CardTitle>Overview</CardTitle>
            <CardDescription>Summary details</CardDescription>
          </CardHeader>
          <CardContent>Body text</CardContent>
          <CardFooter>Footer text</CardFooter>
        </Card>
        <Card asChild>
          <section aria-label="Section card">Section content</section>
        </Card>
      </>,
    );
    expect(screen.getByRole('heading', { name: 'Overview' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Section card' })).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it('renders Input, NativeSelect, Textarea, and Label with accessible association and disabled states', async () => {
    const { container } = render(
      <form>
        <Label>
          Email
          <Input type="email" placeholder="user@example.com" />
        </Label>
        <Label>
          Role
          <NativeSelect defaultValue="viewer">
            <option value="viewer">Viewer</option>
            <option value="editor">Editor</option>
          </NativeSelect>
        </Label>
        <Label>
          Notes
          <Textarea placeholder="Add notes" disabled />
        </Label>
      </form>,
    );

    expect(screen.getByLabelText('Email')).toBeInTheDocument();
    const nativeSelect = screen.getByLabelText('Role');
    expect(nativeSelect.tagName).toBe('SELECT');
    expect(screen.getByLabelText('Notes')).toBeDisabled();
    expect(await axe(container)).toHaveNoViolations();
  });

  it('toggles Switch via click and keyboard and respects disabled', async () => {
    const user = userEvent.setup();
    const onCheckedChange = vi.fn();

    const { container, rerender } = render(
      <Switch
        checked={false}
        onCheckedChange={onCheckedChange}
        aria-label="Enable notifications"
      />,
    );

    const toggle = screen.getByRole('switch', { name: 'Enable notifications' });
    expect(toggle).toHaveAttribute('aria-checked', 'false');
    await user.click(toggle);
    expect(onCheckedChange).toHaveBeenCalledWith(true);

    toggle.focus();
    await user.keyboard(' ');
    expect(onCheckedChange).toHaveBeenCalledTimes(2);

    rerender(
      <Switch
        checked
        disabled
        onCheckedChange={onCheckedChange}
        aria-label="Enable notifications"
      />,
    );
    expect(toggle).toHaveAttribute('aria-checked', 'true');
    expect(toggle).toBeDisabled();
    await user.click(toggle);
    expect(onCheckedChange).toHaveBeenCalledTimes(2);

    expect(await axe(container)).toHaveNoViolations();
  });

  it('supports uncontrolled Switch with defaultChecked, Space key, form props, and passes axe', async () => {
    const user = userEvent.setup();
    const onCheckedChange = vi.fn();

    const { container } = render(
      <form>
        <label htmlFor="auto-save-switch">Auto-save drafts</label>
        <Switch
          id="auto-save-switch"
          defaultChecked
          name="autoSave"
          value="enabled"
          required
          onCheckedChange={onCheckedChange}
        />
      </form>,
    );

    const toggle = screen.getByRole('switch', { name: 'Auto-save drafts' });
    expect(toggle).toHaveAttribute('aria-checked', 'true');
    expect(toggle).toHaveAttribute('data-checked', '');

    toggle.focus();
    await user.keyboard(' ');
    expect(toggle).toHaveAttribute('aria-checked', 'false');
    expect(onCheckedChange).toHaveBeenLastCalledWith(false);

    await user.click(toggle);
    expect(toggle).toHaveAttribute('aria-checked', 'true');
    expect(onCheckedChange).toHaveBeenLastCalledWith(true);

    expect(await axe(container)).toHaveNoViolations();
  });

  it('renders Spinner with status role, default and custom labels, and reduced-motion classes', async () => {
    const { container } = render(
      <div>
        <Spinner size="sm" />
        <Spinner size="lg" aria-label="Saving changes" />
      </div>,
    );
    const statuses = screen.getAllByRole('status');
    expect(statuses[0]).toHaveAttribute('aria-label', 'Loading');
    expect(statuses[1]).toHaveAttribute('aria-label', 'Saving changes');
    expect(container.innerHTML).toContain('motion-reduce:animate-none');
    expect(await axe(container)).toHaveNoViolations();
  });

  it('renders Skeleton as aria-hidden with reduced-motion handling', async () => {
    const { container } = render(<Skeleton data-testid="skel" className="h-4 w-32" />);
    const el = screen.getByTestId('skel');
    expect(el).toHaveAttribute('aria-hidden', 'true');
    expect(el.className).toContain('motion-reduce:animate-none');
    expect(await axe(container)).toHaveNoViolations();
  });

  it('renders Alert with all 5 variants, appropriate roles, role override, icon, and dismiss button', async () => {
    const user = userEvent.setup();
    const onDismiss = vi.fn();

    const { container } = render(
      <div className="space-y-2">
        <Alert variant="default">
          <AlertTitle>Default</AlertTitle>
          <AlertDescription>Neutral message</AlertDescription>
        </Alert>
        <Alert variant="info" icon={<span>i</span>}>
          <AlertTitle>Info</AlertTitle>
          <AlertDescription>Informational message</AlertDescription>
        </Alert>
        <Alert variant="success">
          <AlertTitle>Success</AlertTitle>
          <AlertDescription>Saved cleanly</AlertDescription>
        </Alert>
        <Alert variant="warning">
          <AlertTitle>Warning</AlertTitle>
          <AlertDescription>Check quota</AlertDescription>
        </Alert>
        <Alert variant="destructive" onDismiss={onDismiss}>
          <AlertTitle>Error</AlertTitle>
          <AlertDescription>Action failed</AlertDescription>
        </Alert>
        <Alert variant="destructive" role="status">
          <AlertTitle>Overridden role</AlertTitle>
        </Alert>
      </div>,
    );

    expect(screen.getAllByRole('status')).toHaveLength(4);
    expect(screen.getAllByRole('alert')).toHaveLength(2);

    await user.click(screen.getByRole('button', { name: 'Dismiss alert' }));
    expect(onDismiss).toHaveBeenCalledTimes(1);

    expect(await axe(container)).toHaveNoViolations();
  });

  it('renders Progress with determinate values, 4 tones, accessible names, and indeterminate mode', async () => {
    const { container } = render(
      <div>
        <span id="budget-label">Monthly budget</span>
        <Progress value={42} tone="default" aria-label="Storage quota" />
        <Progress value={80} tone="success" aria-labelledby="budget-label" />
        <Progress value={90} tone="warning" min={0} max={100} aria-label="API limit" />
        <Progress value={120} tone="destructive" min={0} max={100} aria-label="Exceeded" />
        <Progress aria-label="Loading usage" />
        <Progress value={30} />
      </div>,
    );

    const bars = screen.getAllByRole('progressbar');
    expect(bars[0]).toHaveAttribute('aria-valuenow', '42');
    expect(bars[0]).toHaveAttribute('aria-valuemin', '0');
    expect(bars[0]).toHaveAttribute('aria-valuemax', '100');
    expect(bars[3]).toHaveAttribute('aria-valuenow', '100');
    expect(bars[4]).not.toHaveAttribute('aria-valuenow');
    expect(bars[5]).toHaveAttribute('aria-label', 'Progress');

    expect(await axe(container)).toHaveNoViolations();
  });
});
