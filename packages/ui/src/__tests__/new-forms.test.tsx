// SPDX-License-Identifier: MIT

import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { format } from 'date-fns';
import { enUS as enUSLocale } from 'date-fns/locale';
import * as React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import {
  Checkbox,
  Combobox,
  DatePicker,
  DateRangePicker,
  Field,
  FieldControl,
  FieldDescription,
  FieldError,
  FieldLabel,
  HopeProvider,
  NumberInput,
  OTPInput,
  PasswordInput,
  RadioGroup,
  RadioGroupItem,
  SegmentedControl,
  Slider,
  type ComboboxOption,
  type DateRange,
  type HopeMessages,
  type SegmentedControlItem,
} from '../index.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const zhCN = JSON.parse(
  readFileSync(resolve(__dirname, '../../../locales/src/messages/zh-CN.json'), 'utf8'),
) as HopeMessages;

const FRUIT_OPTIONS: readonly ComboboxOption[] = [
  { value: 'apple', label: 'Apple' },
  { value: 'banana', label: 'Banana' },
  { value: 'cherry', label: 'Cherry' },
  { value: 'durian', label: 'Durian', disabled: true },
];

const VIEW_SEGMENTS: readonly SegmentedControlItem[] = [
  { value: 'list', label: 'List', icon: <span data-testid="list-icon">L</span> },
  { value: 'grid', label: 'Grid', icon: <span data-testid="grid-icon">G</span> },
  { value: 'board', label: 'Board', ariaLabel: 'Board view' },
];

function PortalMain({ children }: { children: React.ReactNode }) {
  const [portalEl, setPortalEl] = React.useState<HTMLDivElement | null>(null);
  return (
    <main>
      <HopeProvider portalContainer={portalEl ?? undefined}>{children}</HopeProvider>
      <div ref={setPortalEl} />
    </main>
  );
}

function getDayButton(root: HTMLElement, day: number): HTMLButtonElement {
  const buttons = within(root).getAllByRole('button');
  const match = buttons.find((button) => {
    const cell = button.closest('td');
    return (
      cell !== null &&
      !cell.hasAttribute('data-outside') &&
      button.textContent?.trim() === String(day)
    );
  });
  if (!match) {
    throw new Error(`Could not find active day button for day ${day}`);
  }
  return match as HTMLButtonElement;
}

describe('Checkbox', () => {
  it('toggles uncontrolled via click and Space key with zero axe violations', async () => {
    const user = userEvent.setup();
    const { container } = render(
      <div>
        <Checkbox id="terms-cb" defaultChecked={false} name="terms" value="yes" required />
        <label htmlFor="terms-cb">Accept terms</label>
      </div>,
    );

    const checkbox = screen.getByRole('checkbox', { name: 'Accept terms' });
    expect(checkbox).toHaveAttribute('aria-checked', 'false');

    await user.click(checkbox);
    expect(checkbox).toHaveAttribute('aria-checked', 'true');

    checkbox.focus();
    await user.keyboard(' ');
    expect(checkbox).toHaveAttribute('aria-checked', 'false');

    expect(await axe(container)).toHaveNoViolations();
  });

  it('supports controlled mode via click and Space key', async () => {
    const user = userEvent.setup();
    const onCheckedChange = vi.fn();

    function ControlledCheckbox() {
      const [checked, setChecked] = React.useState(false);
      return (
        <div>
          <Checkbox
            id="newsletter-cb"
            checked={checked}
            onCheckedChange={(next) => {
              onCheckedChange(next);
              setChecked(next);
            }}
          />
          <label htmlFor="newsletter-cb">Subscribe</label>
        </div>
      );
    }

    const { container } = render(<ControlledCheckbox />);
    const checkbox = screen.getByRole('checkbox', { name: 'Subscribe' });
    expect(checkbox).toHaveAttribute('aria-checked', 'false');

    await user.click(checkbox);
    expect(onCheckedChange).toHaveBeenLastCalledWith(true);
    expect(checkbox).toHaveAttribute('aria-checked', 'true');

    checkbox.focus();
    await user.keyboard(' ');
    expect(onCheckedChange).toHaveBeenLastCalledWith(false);
    expect(checkbox).toHaveAttribute('aria-checked', 'false');

    expect(await axe(container)).toHaveNoViolations();
  });

  it('renders indeterminate and disabled states cleanly with zero axe violations', async () => {
    const user = userEvent.setup();
    const onCheckedChange = vi.fn();

    const { container } = render(
      <div>
        <div>
          <Checkbox id="select-all" indeterminate aria-label="Select all rows" />
        </div>
        <div>
          <Checkbox
            id="locked-cb"
            disabled
            defaultChecked
            onCheckedChange={onCheckedChange}
            aria-label="Locked option"
          />
        </div>
      </div>,
    );

    const indeterminateBox = screen.getByRole('checkbox', { name: 'Select all rows' });
    expect(indeterminateBox).toHaveAttribute('aria-checked', 'mixed');
    expect(indeterminateBox).toHaveAttribute('data-indeterminate');

    const disabledBox = screen.getByRole('checkbox', { name: 'Locked option' });
    expect(disabledBox).toHaveAttribute('aria-disabled', 'true');
    expect(disabledBox).toHaveAttribute('aria-checked', 'true');

    await user.click(disabledBox);
    disabledBox.focus();
    await user.keyboard(' ');
    expect(onCheckedChange).not.toHaveBeenCalled();

    expect(await axe(container)).toHaveNoViolations();
  });
});

describe('RadioGroup and RadioGroupItem', () => {
  it('supports click and arrow-key selection in vertical orientation with zero axe violations', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();

    const { container } = render(
      <RadioGroup
        aria-label="Delivery speed"
        defaultValue="standard"
        name="delivery"
        onValueChange={onValueChange}
      >
        <div>
          <RadioGroupItem id="opt-standard" value="standard" />
          <label htmlFor="opt-standard">Standard</label>
        </div>
        <div>
          <RadioGroupItem id="opt-express" value="express" />
          <label htmlFor="opt-express">Express</label>
        </div>
        <div>
          <RadioGroupItem id="opt-overnight" value="overnight" />
          <label htmlFor="opt-overnight">Overnight</label>
        </div>
      </RadioGroup>,
    );

    const group = screen.getByRole('radiogroup', { name: 'Delivery speed' });
    expect(group).toHaveAttribute('aria-orientation', 'vertical');
    expect(group.className).toContain('flex-col');

    const standard = screen.getByRole('radio', { name: 'Standard' });
    const express = screen.getByRole('radio', { name: 'Express' });
    const overnight = screen.getByRole('radio', { name: 'Overnight' });

    expect(standard).toHaveAttribute('aria-checked', 'true');

    await user.click(express);
    expect(express).toHaveAttribute('aria-checked', 'true');
    expect(onValueChange).toHaveBeenLastCalledWith('express');

    express.focus();
    await user.keyboard('{ArrowDown}');
    expect(overnight).toHaveAttribute('aria-checked', 'true');
    expect(onValueChange).toHaveBeenLastCalledWith('overnight');

    expect(await axe(container)).toHaveNoViolations();
  });

  it('supports horizontal orientation, controlled value, disabled group, and disabled item', async () => {
    const user = userEvent.setup();
    const onGroupChange = vi.fn();

    function ControlledRadios() {
      const [plan, setPlan] = React.useState('free');
      return (
        <div>
          <RadioGroup
            aria-label="Billing plan"
            orientation="horizontal"
            value={plan}
            onValueChange={setPlan}
          >
            <div>
              <RadioGroupItem id="plan-free" value="free" />
              <label htmlFor="plan-free">Free</label>
            </div>
            <div>
              <RadioGroupItem id="plan-pro" value="pro" />
              <label htmlFor="plan-pro">Pro</label>
            </div>
            <div>
              <RadioGroupItem id="plan-enterprise" value="enterprise" disabled />
              <label htmlFor="plan-enterprise">Enterprise</label>
            </div>
          </RadioGroup>

          <RadioGroup
            aria-label="Locked options"
            defaultValue="a"
            disabled
            onValueChange={onGroupChange}
          >
            <div>
              <RadioGroupItem id="locked-a" value="a" />
              <label htmlFor="locked-a">Alpha</label>
            </div>
            <div>
              <RadioGroupItem id="locked-b" value="b" />
              <label htmlFor="locked-b">Beta</label>
            </div>
          </RadioGroup>
        </div>
      );
    }

    const { container } = render(<ControlledRadios />);

    const planGroup = screen.getByRole('radiogroup', { name: 'Billing plan' });
    expect(planGroup).toHaveAttribute('aria-orientation', 'horizontal');
    expect(planGroup.className).toContain('flex-row');

    const free = screen.getByRole('radio', { name: 'Free' });
    const pro = screen.getByRole('radio', { name: 'Pro' });
    const enterprise = screen.getByRole('radio', { name: 'Enterprise' });

    expect(free).toHaveAttribute('aria-checked', 'true');
    expect(enterprise).toHaveAttribute('aria-disabled', 'true');

    await user.click(enterprise);
    expect(free).toHaveAttribute('aria-checked', 'true');

    free.focus();
    await user.keyboard('{ArrowRight}');
    expect(pro).toHaveAttribute('aria-checked', 'true');

    const beta = screen.getByRole('radio', { name: 'Beta' });
    expect(beta).toHaveAttribute('aria-disabled', 'true');
    await user.click(beta);
    expect(onGroupChange).not.toHaveBeenCalled();

    expect(await axe(container)).toHaveNoViolations();
  });

  it('works uncontrolled without an onValueChange callback', async () => {
    const user = userEvent.setup();
    render(
      <RadioGroup aria-label="Theme choice" defaultValue="light">
        <RadioGroupItem value="light" aria-label="Light" />
        <RadioGroupItem value="dark" aria-label="Dark" />
      </RadioGroup>,
    );

    const dark = screen.getByRole('radio', { name: 'Dark' });
    await user.click(dark);
    expect(dark).toHaveAttribute('aria-checked', 'true');
  });
});

describe('Combobox', () => {
  it('filters options, selects an item, shows empty state, and closes on Escape', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();

    const { container } = render(
      <PortalMain>
        <Combobox
          items={FRUIT_OPTIONS}
          placeholder="Choose a fruit"
          ariaLabel="Favorite fruit"
          onValueChange={onValueChange}
        />
      </PortalMain>,
    );

    const input = screen.getByRole('combobox', { name: 'Favorite fruit' });
    expect(input).toHaveAttribute('placeholder', 'Choose a fruit');
    expect(await axe(container)).toHaveNoViolations();

    await user.click(input);
    await user.type(input, 'ban');

    const bananaOption = await screen.findByRole('option', { name: 'Banana' });
    expect(screen.queryByRole('option', { name: 'Apple' })).not.toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();

    await user.click(bananaOption);
    expect(onValueChange).toHaveBeenCalledWith('banana');
    await waitFor(() => {
      expect(input).toHaveValue('Banana');
    });

    await user.clear(input);
    await user.type(input, 'zzzzz');
    expect(await screen.findByText('No results')).toBeInTheDocument();

    await user.keyboard('{Escape}');
    await waitFor(() => {
      expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    });
  });

  it('supports disabled state, custom emptyText, id-linked label, and value normalization branches', async () => {
    const user = userEvent.setup();

    const { container, unmount } = render(
      <PortalMain>
        <label htmlFor="fruit-id">Fruit label</label>
        <Combobox
          id="fruit-id"
          items={FRUIT_OPTIONS}
          defaultValue={['apple']}
          emptyText="Nothing matched"
        />
      </PortalMain>,
    );

    const input = screen.getByLabelText('Fruit label');
    expect(input).toHaveValue('Apple');

    await user.clear(input);
    await user.type(input, 'nope');
    expect(await screen.findByText('Nothing matched')).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(await axe(container)).toHaveNoViolations();
    unmount();

    const { container: controlledContainer, rerender } = render(
      <PortalMain>
        <label htmlFor="fruit-controlled">Controlled fruit</label>
        <Combobox id="fruit-controlled" items={FRUIT_OPTIONS} value={[]} />
      </PortalMain>,
    );
    expect(screen.getByLabelText('Controlled fruit')).toHaveValue('');

    rerender(
      <PortalMain>
        <label htmlFor="fruit-controlled">Controlled fruit</label>
        <Combobox id="fruit-controlled" items={FRUIT_OPTIONS} value="banana" />
      </PortalMain>,
    );
    expect(screen.getByLabelText('Controlled fruit')).toHaveValue('Banana');

    rerender(
      <PortalMain>
        <label htmlFor="fruit-controlled">Controlled fruit</label>
        <Combobox id="fruit-controlled" items={FRUIT_OPTIONS} value={null} disabled />
      </PortalMain>,
    );
    const disabledInput = screen.getByLabelText('Controlled fruit');
    expect(disabledInput).toBeDisabled();
    const trigger = screen.getByRole('button', { name: 'Select an option' });
    expect(trigger).toBeDisabled();
    expect(await axe(controlledContainer)).toHaveNoViolations();
  });

  it('supports multiple-select mode with controlled and uncontrolled values', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();

    const { container } = render(
      <PortalMain>
        <Combobox
          multiple
          items={FRUIT_OPTIONS}
          ariaLabel="Select fruits"
          defaultValue="apple"
          onValueChange={onValueChange}
        />
      </PortalMain>,
    );

    const trigger = screen.getByRole('button', { name: 'Select fruits' });
    await user.click(trigger);

    const banana = await screen.findByRole('option', { name: 'Banana' });
    await user.click(banana);
    expect(onValueChange).toHaveBeenLastCalledWith(['apple', 'banana']);

    const cherry = await screen.findByRole('option', { name: 'Cherry' });
    await user.click(cherry);
    expect(onValueChange).toHaveBeenLastCalledWith(['apple', 'banana', 'cherry']);

    const durian = screen.getByRole('option', { name: 'Durian' });
    expect(durian).toHaveAttribute('aria-disabled', 'true');
    await user.click(durian);
    expect(onValueChange).toHaveBeenLastCalledWith(['apple', 'banana', 'cherry']);

    expect(await axe(container)).toHaveNoViolations();

    await user.keyboard('{Escape}');
    await waitFor(() => {
      expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    });
    expect(await axe(container)).toHaveNoViolations();
  });

  it('supports multiple-select with null/array value and omitted onValueChange', () => {
    const { rerender } = render(
      <div>
        <Combobox items={FRUIT_OPTIONS} />
        <Combobox multiple items={FRUIT_OPTIONS} ariaLabel="Multi fruits" value={null} />
      </div>,
    );
    expect(screen.getByRole('combobox', { name: 'Select an option' })).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Multi fruits' })).toBeInTheDocument();

    rerender(
      <div>
        <Combobox items={FRUIT_OPTIONS} />
        <Combobox multiple items={FRUIT_OPTIONS} ariaLabel="Multi fruits" value={['apple']} />
      </div>,
    );
    expect(screen.getByRole('combobox', { name: 'Multi fruits' })).toBeInTheDocument();
  });

  it('supports clearable single and multiple Combobox with localized zhCN clear label', async () => {
    const user = userEvent.setup();
    const onSingleChange = vi.fn();
    const onMultiChange = vi.fn();

    const { container } = render(
      <main>
        <HopeProvider locale="zh-CN" messages={zhCN}>
          <Combobox
            clearable
            items={FRUIT_OPTIONS}
            ariaLabel="Single fruit"
            defaultValue="banana"
            onValueChange={onSingleChange}
          />
          <Combobox
            clearable
            multiple
            clearLabel="Clear fruits"
            items={FRUIT_OPTIONS}
            ariaLabel="Multi fruit"
            defaultValue={['apple', 'cherry']}
            onValueChange={onMultiChange}
          />
        </HopeProvider>
      </main>,
    );

    const singleInput = screen.getByRole('combobox', { name: 'Single fruit' });
    expect(singleInput).toHaveValue('Banana');

    const clearSingleBtn = screen.getByRole('button', { name: zhCN.common.clear });
    await user.click(clearSingleBtn);
    expect(onSingleChange).toHaveBeenLastCalledWith(null);
    expect(singleInput).toHaveValue('');

    const clearMultiBtn = screen.getByRole('button', { name: 'Clear fruits' });
    await user.click(clearMultiBtn);
    expect(onMultiChange).toHaveBeenLastCalledWith([]);

    expect(await axe(container)).toHaveNoViolations();
  });
});

describe('DatePicker and DateRangePicker', () => {
  it('opens DatePicker, selects a date, navigates months, handles keyboard, and passes axe closed and open', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    const now = new Date();
    const targetDate = new Date(now.getFullYear(), now.getMonth(), 15);
    const disabledDay = new Date(now.getFullYear(), now.getMonth(), 12);

    const { container } = render(
      <PortalMain>
        <DatePicker
          ariaLabel="Start date"
          onValueChange={onValueChange}
          disabled={disabledDay}
          locale={enUSLocale}
        />
      </PortalMain>,
    );

    const trigger = screen.getByRole('button', { name: 'Start date' });
    expect(trigger).toHaveTextContent('Pick a date');
    expect(await axe(container)).toHaveNoViolations();

    await user.click(trigger);
    const nextMonthBtn = await screen.findByRole('button', { name: 'Next month' });
    const prevMonthBtn = screen.getByRole('button', { name: 'Previous month' });
    expect(nextMonthBtn).toBeInTheDocument();
    expect(prevMonthBtn).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();

    await user.click(nextMonthBtn);
    await user.click(prevMonthBtn);

    const disabledBtn = getDayButton(container, 12);
    expect(disabledBtn).toBeDisabled();

    const day15 = getDayButton(container, 15);
    await user.click(day15);

    expect(onValueChange).toHaveBeenCalledTimes(1);
    const picked = onValueChange.mock.calls[0]?.[0] as Date;
    expect(picked.getDate()).toBe(15);
    expect(trigger).toHaveTextContent(format(targetDate, 'PPP', { locale: enUSLocale }));

    await waitFor(() => {
      expect(screen.queryByRole('button', { name: 'Next month' })).not.toBeInTheDocument();
    });

    await user.click(trigger);
    const activeDay = getDayButton(container, 15);
    activeDay.focus();
    await user.keyboard('{ArrowRight}');
    const day16 = getDayButton(container, 16);
    expect(day16).toHaveFocus();
    await user.keyboard('{Escape}');
    await waitFor(() => {
      expect(screen.queryByRole('button', { name: 'Next month' })).not.toBeInTheDocument();
    });
  });

  it('supports controlled DatePicker, custom dateFormat/placeholder, deselecting, and isDisabled', async () => {
    const user = userEvent.setup();
    const now = new Date();
    const initialDate = new Date(now.getFullYear(), now.getMonth(), 10);
    const onValueChange = vi.fn();

    function ControlledDatePicker() {
      const [date, setDate] = React.useState<Date | undefined>(initialDate);
      return (
        <PortalMain>
          <DatePicker
            ariaLabel="Controlled date"
            value={date}
            dateFormat="yyyy-MM-dd"
            placeholder="Custom date"
            onValueChange={(next) => {
              onValueChange(next);
              setDate(next);
            }}
          />
          <DatePicker ariaLabel="Disabled date" isDisabled placeholder="Unavailable" />
        </PortalMain>
      );
    }

    const { container } = render(<ControlledDatePicker />);

    const controlledTrigger = screen.getByRole('button', { name: 'Controlled date' });
    expect(controlledTrigger).toHaveTextContent(format(initialDate, 'yyyy-MM-dd'));

    await user.click(controlledTrigger);
    const day10 = getDayButton(container, 10);
    await user.click(day10);
    expect(onValueChange).toHaveBeenCalledWith(undefined);
    expect(controlledTrigger).toHaveTextContent('Custom date');
    expect(screen.getByRole('button', { name: 'Next month' })).toBeInTheDocument();

    await user.keyboard('{Escape}');
    await waitFor(() => {
      expect(screen.queryByRole('button', { name: 'Next month' })).not.toBeInTheDocument();
    });

    const disabledTrigger = screen.getByRole('button', { name: 'Disabled date' });
    expect(disabledTrigger).toBeDisabled();
    expect(disabledTrigger).toHaveTextContent('Unavailable');
    await user.click(disabledTrigger);
    expect(screen.queryByRole('button', { name: 'Next month' })).not.toBeInTheDocument();

    expect(await axe(container)).toHaveNoViolations();
  });

  it('opens DateRangePicker, selects a range, respects disabled/isDisabled, and passes axe closed and open', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    const now = new Date();
    const startDate = new Date(now.getFullYear(), now.getMonth(), 10);
    const endDate = new Date(now.getFullYear(), now.getMonth(), 14);
    const blockedDate = new Date(now.getFullYear(), now.getMonth(), 18);

    const { container } = render(
      <PortalMain>
        <DateRangePicker
          ariaLabel="Booking range"
          onValueChange={onValueChange}
          disabled={blockedDate}
          locale={enUSLocale}
        />
        <DateRangePicker ariaLabel="Locked range" isDisabled />
      </PortalMain>,
    );

    const trigger = screen.getByRole('button', { name: 'Booking range' });
    expect(trigger).toHaveTextContent('Pick a date range');
    expect(await axe(container)).toHaveNoViolations();

    await user.click(trigger);
    expect(await screen.findByRole('button', { name: 'Next month' })).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();

    const blockedBtn = getDayButton(container, 18);
    expect(blockedBtn).toBeDisabled();

    await user.click(getDayButton(container, 10));
    expect(screen.getByRole('button', { name: 'Next month' })).toBeInTheDocument();

    await user.click(getDayButton(container, 14));
    const expectedText = `${format(startDate, 'PPP', { locale: enUSLocale })} - ${format(endDate, 'PPP', { locale: enUSLocale })}`;
    expect(trigger).toHaveTextContent(expectedText);

    await waitFor(() => {
      expect(screen.queryByRole('button', { name: 'Next month' })).not.toBeInTheDocument();
    });
    expect(onValueChange).toHaveBeenCalled();

    const lockedTrigger = screen.getByRole('button', { name: 'Locked range' });
    expect(lockedTrigger).toBeDisabled();
  });

  it('supports controlled DateRangePicker with partial from-only value and keyboard Escape', async () => {
    const user = userEvent.setup();
    const now = new Date();
    const fromOnly = new Date(now.getFullYear(), now.getMonth(), 8);
    const onValueChange = vi.fn();

    function ControlledRange() {
      const [range, setRange] = React.useState<DateRange | undefined>({ from: fromOnly });
      return (
        <PortalMain>
          <DateRangePicker
            ariaLabel="Controlled range"
            value={range}
            dateFormat="yyyy-MM-dd"
            placeholder="Select span"
            onValueChange={(next) => {
              onValueChange(next);
              setRange(next);
            }}
          />
        </PortalMain>
      );
    }

    const { container } = render(<ControlledRange />);
    const trigger = screen.getByRole('button', { name: 'Controlled range' });
    expect(trigger).toHaveTextContent(format(fromOnly, 'yyyy-MM-dd'));

    await user.click(trigger);
    const day8 = getDayButton(container, 8);
    day8.focus();
    await user.keyboard('{ArrowRight}');
    expect(getDayButton(container, 9)).toHaveFocus();
    await user.keyboard('{Escape}');

    await waitFor(() => {
      expect(screen.queryByRole('button', { name: 'Previous month' })).not.toBeInTheDocument();
    });

    await user.click(trigger);
    await user.click(getDayButton(container, 11));
    expect(onValueChange).toHaveBeenCalled();
    expect(trigger).toHaveTextContent(
      `${format(fromOnly, 'yyyy-MM-dd')} - ${format(new Date(now.getFullYear(), now.getMonth(), 11), 'yyyy-MM-dd')}`,
    );
  });

  it('resets controlled DatePicker and DateRangePicker to placeholder when value returns to undefined', async () => {
    const user = userEvent.setup();
    const now = new Date();
    const pickedDate = new Date(now.getFullYear(), now.getMonth(), 15);
    const rangeStart = new Date(now.getFullYear(), now.getMonth(), 10);
    const rangeEnd = new Date(now.getFullYear(), now.getMonth(), 14);

    function ResettablePickers() {
      const [date, setDate] = React.useState<Date | undefined>(undefined);
      const [range, setRange] = React.useState<DateRange | undefined>(undefined);

      return (
        <PortalMain>
          <DatePicker
            ariaLabel="Resettable date"
            value={date}
            onValueChange={setDate}
            dateFormat="yyyy-MM-dd"
            placeholder="No date selected"
          />
          <button type="button" onClick={() => setDate(undefined)}>
            Reset date
          </button>

          <DateRangePicker
            ariaLabel="Resettable range"
            value={range}
            onValueChange={setRange}
            dateFormat="yyyy-MM-dd"
            placeholder="No range selected"
          />
          <button type="button" onClick={() => setRange(undefined)}>
            Reset range
          </button>
        </PortalMain>
      );
    }

    const { container } = render(<ResettablePickers />);

    const dateTrigger = screen.getByRole('button', { name: 'Resettable date' });
    expect(dateTrigger).toHaveTextContent('No date selected');

    await user.click(dateTrigger);
    await user.click(getDayButton(container, 15));
    expect(dateTrigger).toHaveTextContent(format(pickedDate, 'yyyy-MM-dd'));

    await user.click(screen.getByRole('button', { name: 'Reset date' }));
    expect(dateTrigger).toHaveTextContent('No date selected');

    const rangeTrigger = screen.getByRole('button', { name: 'Resettable range' });
    expect(rangeTrigger).toHaveTextContent('No range selected');

    await user.click(rangeTrigger);
    await user.click(getDayButton(container, 10));
    await user.click(getDayButton(container, 14));
    expect(rangeTrigger).toHaveTextContent(
      `${format(rangeStart, 'yyyy-MM-dd')} - ${format(rangeEnd, 'yyyy-MM-dd')}`,
    );

    await user.click(screen.getByRole('button', { name: 'Reset range' }));
    expect(rangeTrigger).toHaveTextContent('No range selected');
  });

  it('forwards FormField ARIA attributes, id, and name on DatePicker, DateRangePicker, and Slider', async () => {
    const { container } = render(
      <div>
        <label htmlFor="dp-start">Start Date</label>
        <DatePicker
          id="dp-start"
          name="startDate"
          aria-describedby="dp-err"
          aria-invalid
          aria-required
        />
        <label htmlFor="drp-span">Span</label>
        <DateRangePicker
          id="drp-span"
          name="dateSpan"
          aria-describedby="drp-err"
          aria-invalid
          aria-required
        />
        <label htmlFor="slider-budget">Budget limit</label>
        <Slider
          id="slider-budget"
          name="budget"
          aria-describedby="slider-err"
          aria-invalid
          aria-required
          defaultValue={50}
        />
        <span id="range-label">Budget range</span>
        <Slider
          id="slider-range"
          name="budgetRange"
          aria-labelledby="range-label"
          defaultValue={[20, 80]}
        />
        <span id="dp-err">Start date required</span>
        <span id="drp-err">Range required</span>
        <span id="slider-err">Budget out of range</span>
      </div>,
    );

    const dpBtn = screen.getByRole('button', { name: 'Start Date' });
    expect(dpBtn).toHaveAttribute('id', 'dp-start');
    expect(dpBtn).toHaveAttribute('name', 'startDate');
    expect(dpBtn).toHaveAttribute('aria-describedby', 'dp-err');
    expect(dpBtn).toHaveAttribute('aria-invalid', 'true');
    expect(dpBtn).toHaveAttribute('data-required', '');

    const drpBtn = screen.getByRole('button', { name: 'Span' });
    expect(drpBtn).toHaveAttribute('id', 'drp-span');
    expect(drpBtn).toHaveAttribute('name', 'dateSpan');
    expect(drpBtn).toHaveAttribute('aria-describedby', 'drp-err');
    expect(drpBtn).toHaveAttribute('aria-invalid', 'true');
    expect(drpBtn).toHaveAttribute('data-required', '');

    // Single-thumb Slider syncs id directly onto input[type="range"] and suppresses fallback "Slider" label
    // so <label htmlFor> supplies the W3C AccName 1.2 accessible name ("Budget limit")
    const sliderInput = screen.getByRole('slider', { name: 'Budget limit' });
    expect(sliderInput).toHaveAttribute('type', 'range');
    expect(sliderInput).toHaveAttribute('id', 'slider-budget');
    expect(sliderInput).toHaveAttribute('name', 'budget');
    expect(sliderInput).toHaveAttribute('aria-describedby', 'slider-err');
    expect(sliderInput).toHaveAttribute('aria-invalid', 'true');
    expect(sliderInput).not.toHaveAttribute('aria-label');
    expect(container.querySelectorAll('#slider-budget')).toHaveLength(1);

    // Multi-thumb range Slider preserves id on role="group" root (no duplicate IDs) and uses aria-labelledby
    const rangeGroup = container.querySelector('#slider-range');
    expect(rangeGroup).toHaveAttribute('role', 'group');
    expect(rangeGroup).toHaveAttribute('aria-labelledby', 'range-label');
    expect(await axe(container)).toHaveNoViolations();
  });
});

describe('NumberInput', () => {
  it('steps via increment/decrement buttons and ArrowUp/ArrowDown within min, max, and step', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();

    const { container } = render(
      <NumberInput
        aria-label="Quantity"
        defaultValue={4}
        min={2}
        max={8}
        step={2}
        onValueChange={onValueChange}
      />,
    );

    const input = screen.getByRole('textbox', { name: 'Quantity' });
    const increment = screen.getByRole('button', { name: 'Increase' });
    const decrement = screen.getByRole('button', { name: 'Decrease' });

    expect(input).toHaveValue('4');

    await user.click(increment);
    expect(input).toHaveValue('6');
    expect(onValueChange).toHaveBeenLastCalledWith(6);

    await user.click(increment);
    expect(input).toHaveValue('8');
    expect(onValueChange).toHaveBeenLastCalledWith(8);

    await user.click(increment);
    expect(input).toHaveValue('8');

    await user.click(decrement);
    expect(input).toHaveValue('6');
    expect(onValueChange).toHaveBeenLastCalledWith(6);

    input.focus();
    await user.keyboard('{ArrowUp}');
    expect(input).toHaveValue('8');

    await user.keyboard('{ArrowDown}{ArrowDown}{ArrowDown}{ArrowDown}');
    expect(input).toHaveValue('2');

    expect(await axe(container)).toHaveNoViolations();
  });

  it('supports Intl format options, aria references, and disabled state with zero axe violations', async () => {
    const user = userEvent.setup();
    const onDisabledChange = vi.fn();

    const { container } = render(
      <div>
        <span id="price-label">Unit price</span>
        <span id="price-help">Billed in US dollars</span>
        <NumberInput
          id="price-input"
          name="price"
          defaultValue={12.5}
          step={0.5}
          format={{ style: 'currency', currency: 'USD', minimumFractionDigits: 2 }}
          aria-labelledby="price-label"
          aria-describedby="price-help"
        />
        <NumberInput
          aria-label="Disabled count"
          defaultValue={5}
          disabled
          onValueChange={onDisabledChange}
        />
      </div>,
    );

    const priceInput = screen.getByRole('textbox', { name: 'Unit price' });
    expect(priceInput).toHaveAttribute('aria-describedby', 'price-help');
    expect(priceInput.getAttribute('value') ?? (priceInput as HTMLInputElement).value).toContain(
      '12.50',
    );

    const disabledInput = screen.getByRole('textbox', { name: 'Disabled count' });
    expect(disabledInput).toBeDisabled();
    const disabledButtons = within(disabledInput.parentElement as HTMLElement).getAllByRole(
      'button',
    );
    for (const button of disabledButtons) {
      expect(button).toBeDisabled();
    }
    await user.click(disabledButtons[0] as HTMLElement);
    expect(onDisabledChange).not.toHaveBeenCalled();

    expect(await axe(container)).toHaveNoViolations();
  });
});

describe('OTPInput', () => {
  it('renders 6 slots by default and clamps invalid length to 1 with zero axe violations', async () => {
    const { container, unmount } = render(
      <div>
        <label htmlFor="otp-default">Verification code</label>
        <OTPInput id="otp-default" />
      </div>,
    );
    const inputs = screen.getAllByRole('textbox');
    expect(inputs).toHaveLength(6);
    expect(screen.getByRole('group', { name: 'Verification code' })).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Verification code' })).toBe(inputs[0]);
    expect(screen.getByLabelText('Digit 2 of 6')).toBe(inputs[1]);
    expect(screen.getByLabelText('Digit 6 of 6')).toBe(inputs[5]);
    expect(await axe(container)).toHaveNoViolations();
    unmount();

    const { container: clampedContainer } = render(
      <div>
        <label htmlFor="otp-clamped">Single code</label>
        <OTPInput id="otp-clamped" length={0} label="Single code" />
      </div>,
    );
    expect(screen.getAllByRole('textbox')).toHaveLength(1);
    expect(await axe(clampedContainer)).toHaveNoViolations();
  });

  it('supports custom length, fires onValueChange and onComplete on typing, and respects disabled', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    const onComplete = vi.fn();
    const onDisabledChange = vi.fn();

    const { container } = render(
      <div>
        <label htmlFor="otp-2fa">Two-factor code</label>
        <OTPInput
          id="otp-2fa"
          length={4}
          label="Two-factor code"
          name="otp"
          onValueChange={onValueChange}
          onComplete={onComplete}
        />
        <label htmlFor="otp-disabled">Disabled code</label>
        <OTPInput
          id="otp-disabled"
          length={4}
          label="Disabled code"
          defaultValue="1234"
          disabled
          onValueChange={onDisabledChange}
        />
      </div>,
    );

    const activeGroup = screen.getByRole('group', { name: 'Two-factor code' });
    const activeSlots = within(activeGroup).getAllByRole('textbox');
    expect(activeSlots).toHaveLength(4);
    expect(within(activeGroup).getByLabelText('Digit 2 of 4')).toBe(activeSlots[1]);
    expect(within(activeGroup).getByLabelText('Digit 3 of 4')).toBe(activeSlots[2]);
    expect(within(activeGroup).getByLabelText('Digit 4 of 4')).toBe(activeSlots[3]);

    await user.click(activeSlots[0] as HTMLElement);
    await user.keyboard('4829');

    expect(onValueChange).toHaveBeenLastCalledWith('4829');
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(onComplete).toHaveBeenCalledWith('4829');

    const disabledGroup = screen.getByRole('group', { name: 'Disabled code' });
    const disabledSlots = within(disabledGroup).getAllByRole('textbox');
    expect(disabledSlots).toHaveLength(4);
    for (const slot of disabledSlots) {
      expect(slot).toBeDisabled();
    }
    await user.click(disabledSlots[0] as HTMLElement);
    await user.keyboard('9');
    expect(onDisabledChange).not.toHaveBeenCalled();

    expect(await axe(container)).toHaveNoViolations();
  });
});

describe('PasswordInput', () => {
  it('defaults to password type, toggles visibility button, hides toggle when revealable is false, and respects disabled', async () => {
    const user = userEvent.setup();

    const { container } = render(
      <div>
        <div>
          <label htmlFor="pw-main">Account password</label>
          <PasswordInput id="pw-main" defaultValue="secret-123" />
        </div>
        <div>
          <label htmlFor="pw-static">Pin code</label>
          <PasswordInput id="pw-static" revealable={false} autoComplete="new-password" />
        </div>
        <div>
          <label htmlFor="pw-disabled">Locked password</label>
          <PasswordInput id="pw-disabled" disabled defaultValue="locked" />
        </div>
      </div>,
    );

    const mainInput = screen.getByLabelText('Account password');
    expect(mainInput).toHaveAttribute('type', 'password');
    expect(mainInput).toHaveAttribute('autocomplete', 'current-password');

    const mainContainer = mainInput.parentElement as HTMLElement;
    const toggleBtn = within(mainContainer).getByRole('button', { name: 'Show password' });
    expect(toggleBtn).toHaveAttribute('aria-pressed', 'false');

    await user.click(toggleBtn);
    expect(mainInput).toHaveAttribute('type', 'text');
    expect(toggleBtn).toHaveAttribute('aria-pressed', 'true');
    expect(toggleBtn).toHaveAccessibleName('Hide password');
    expect(await axe(container)).toHaveNoViolations();

    await user.click(toggleBtn);
    expect(mainInput).toHaveAttribute('type', 'password');
    expect(toggleBtn).toHaveAttribute('aria-pressed', 'false');
    expect(toggleBtn).toHaveAccessibleName('Show password');

    const staticInput = screen.getByLabelText('Pin code');
    expect(staticInput).toHaveAttribute('type', 'password');
    expect(staticInput).toHaveAttribute('autocomplete', 'new-password');
    expect(within(staticInput.parentElement as HTMLElement).queryByRole('button')).toBeNull();

    const disabledInput = screen.getByLabelText('Locked password');
    expect(disabledInput).toBeDisabled();
    const disabledToggle = within(disabledInput.parentElement as HTMLElement).getByRole('button', {
      name: 'Show password',
    });
    expect(disabledToggle).toBeDisabled();
    await user.click(disabledToggle);
    expect(disabledInput).toHaveAttribute('type', 'password');

    expect(await axe(container)).toHaveNoViolations();
  });
});

describe('Slider', () => {
  it('supports single-thumb keyboard stepping with ArrowRight, Home, and End', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();

    const { container } = render(
      <Slider
        aria-label="Volume"
        defaultValue={40}
        min={0}
        max={100}
        step={5}
        onValueChange={onValueChange}
      />,
    );

    const thumb = screen.getByRole('slider', { name: 'Volume' });
    expect(thumb).toHaveAttribute('aria-valuenow', '40');

    thumb.focus();
    await user.keyboard('{ArrowRight}');
    expect(thumb).toHaveAttribute('aria-valuenow', '45');
    expect(onValueChange).toHaveBeenLastCalledWith(45);

    await user.keyboard('{Home}');
    expect(thumb).toHaveAttribute('aria-valuenow', '0');
    expect(onValueChange).toHaveBeenLastCalledWith(0);

    await user.keyboard('{End}');
    expect(thumb).toHaveAttribute('aria-valuenow', '100');
    expect(onValueChange).toHaveBeenLastCalledWith(100);

    expect(await axe(container)).toHaveNoViolations();
  });

  it('supports two-thumb range mode with thumbLabels, labelledby fallback, default label, and disabled state', async () => {
    const user = userEvent.setup();
    const onRangeChange = vi.fn();
    const onDisabledChange = vi.fn();

    const { container } = render(
      <div>
        <Slider
          defaultValue={[20, 80]}
          min={0}
          max={100}
          step={5}
          thumbLabels={['Minimum price', 'Maximum price']}
          onValueChange={onRangeChange}
        />
        <span id="brightness-heading">Brightness</span>
        <Slider defaultValue={50} aria-labelledby="brightness-heading" />
        <Slider defaultValue={10} />
        <Slider
          aria-label="Disabled slider"
          defaultValue={30}
          disabled
          onValueChange={onDisabledChange}
        />
      </div>,
    );

    const minThumb = screen.getByRole('slider', { name: 'Minimum price' });
    const maxThumb = screen.getByRole('slider', { name: 'Maximum price' });
    expect(minThumb).toHaveAttribute('aria-valuenow', '20');
    expect(maxThumb).toHaveAttribute('aria-valuenow', '80');

    minThumb.focus();
    await user.keyboard('{ArrowRight}');
    expect(minThumb).toHaveAttribute('aria-valuenow', '25');
    expect(onRangeChange).toHaveBeenLastCalledWith([25, 80]);

    maxThumb.focus();
    await user.keyboard('{ArrowLeft}');
    expect(maxThumb).toHaveAttribute('aria-valuenow', '75');
    expect(onRangeChange).toHaveBeenLastCalledWith([25, 75]);

    expect(screen.getByRole('slider', { name: 'Brightness' })).toHaveAttribute(
      'aria-valuenow',
      '50',
    );
    expect(screen.getByRole('slider', { name: 'Slider' })).toHaveAttribute('aria-valuenow', '10');

    const disabledThumb = screen.getByRole('slider', { name: 'Disabled slider' });
    expect(disabledThumb).toBeDisabled();
    disabledThumb.focus();
    await user.keyboard('{ArrowRight}');
    expect(onDisabledChange).not.toHaveBeenCalled();

    expect(await axe(container)).toHaveNoViolations();
  });

  it('uses HopeMessages slider.label as the localized default thumb label', async () => {
    const { container } = render(
      <HopeProvider locale="zh-CN" messages={zhCN}>
        <Slider defaultValue={25} />
      </HopeProvider>,
    );

    expect(screen.getByRole('slider', { name: zhCN.slider.label })).toHaveAttribute(
      'aria-valuenow',
      '25',
    );
    expect(await axe(container)).toHaveNoViolations();
  });
});

describe('SegmentedControl', () => {
  it('switches via click and keyboard, prevents deselecting active item, and renders icons', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();

    const { container } = render(
      <SegmentedControl
        aria-label="Layout mode"
        items={VIEW_SEGMENTS}
        defaultValue="list"
        onValueChange={onValueChange}
      />,
    );

    expect(screen.getByTestId('list-icon')).toBeInTheDocument();
    expect(screen.getByTestId('grid-icon')).toBeInTheDocument();

    const listBtn = screen.getByRole('button', { name: 'List' });
    const gridBtn = screen.getByRole('button', { name: 'Grid' });
    const boardBtn = screen.getByRole('button', { name: 'Board view' });

    expect(listBtn).toHaveAttribute('aria-pressed', 'true');
    expect(gridBtn).toHaveAttribute('aria-pressed', 'false');

    await user.click(listBtn);
    expect(listBtn).toHaveAttribute('aria-pressed', 'true');
    expect(onValueChange).not.toHaveBeenCalled();

    await user.click(gridBtn);
    expect(gridBtn).toHaveAttribute('aria-pressed', 'true');
    expect(listBtn).toHaveAttribute('aria-pressed', 'false');
    expect(onValueChange).toHaveBeenLastCalledWith('grid');

    gridBtn.focus();
    await user.keyboard('{ArrowRight}');
    expect(boardBtn).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(boardBtn).toHaveAttribute('aria-pressed', 'true');
    expect(onValueChange).toHaveBeenLastCalledWith('board');

    expect(await axe(container)).toHaveNoViolations();
  });

  it('supports controlled mode, disabled item, and disabled group with zero axe violations', async () => {
    const user = userEvent.setup();
    const onDisabledGroupChange = vi.fn();

    function ControlledSegments() {
      const [mode, setMode] = React.useState('day');
      return (
        <div>
          <SegmentedControl
            aria-label="Timeframe"
            value={mode}
            onValueChange={setMode}
            items={[
              { value: 'day', label: 'Day' },
              { value: 'week', label: 'Week' },
              { value: 'year', label: 'Year', disabled: true },
            ]}
          />
          <SegmentedControl
            aria-label="Disabled segments"
            defaultValue="a"
            disabled
            onValueChange={onDisabledGroupChange}
            items={[
              { value: 'a', label: 'First' },
              { value: 'b', label: 'Second' },
            ]}
          />
        </div>
      );
    }

    const { container } = render(<ControlledSegments />);

    const dayBtn = screen.getByRole('button', { name: 'Day' });
    const weekBtn = screen.getByRole('button', { name: 'Week' });
    const yearBtn = screen.getByRole('button', { name: 'Year' });

    expect(yearBtn).toBeDisabled();
    await user.click(yearBtn);
    expect(dayBtn).toHaveAttribute('aria-pressed', 'true');

    await user.click(weekBtn);
    expect(weekBtn).toHaveAttribute('aria-pressed', 'true');

    const secondBtn = screen.getByRole('button', { name: 'Second' });
    expect(secondBtn).toBeDisabled();
    await user.click(secondBtn);
    expect(onDisabledGroupChange).not.toHaveBeenCalled();

    expect(await axe(container)).toHaveNoViolations();
  });

  it('works uncontrolled without aria-label or onValueChange callback', async () => {
    const user = userEvent.setup();
    render(
      <SegmentedControl
        defaultValue="one"
        items={[
          { value: 'one', label: 'One' },
          { value: 'two', label: 'Two' },
        ]}
      />,
    );

    const twoBtn = screen.getByRole('button', { name: 'Two' });
    await user.click(twoBtn);
    expect(twoBtn).toHaveAttribute('aria-pressed', 'true');
  });
});

describe('Field', () => {
  it('supports shorthand mode with label, description, error, invalid, and disabled states', async () => {
    const { container } = render(
      <form>
        <Field
          name="email"
          label="Email address"
          description="We never share your email."
          error="Please enter a valid email address."
        >
          <FieldControl type="email" placeholder="you@example.com" />
        </Field>
        <Field name="readonly-user" label="Organization" description="Managed by admin" disabled>
          <FieldControl defaultValue="Acme Corp" />
        </Field>
        <Field name="bare" label={null} description={false} invalid={false}>
          <FieldControl aria-label="Bare field" />
        </Field>
      </form>,
    );

    const emailInput = screen.getByLabelText('Email address');
    expect(emailInput).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByText('We never share your email.')).toBeInTheDocument();
    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('Please enter a valid email address.');

    const orgInput = screen.getByLabelText('Organization');
    expect(orgInput).toBeDisabled();

    expect(screen.getByLabelText('Bare field')).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it('supports compound mode with functional className callbacks and zero axe violations', async () => {
    const { container } = render(
      <form>
        <Field name="username" invalid>
          <FieldLabel
            className={(state) => (state.valid === false ? 'label-invalid' : 'label-valid')}
          >
            Username
          </FieldLabel>
          <FieldControl
            placeholder="alice"
            className={(state) => (state.valid === false ? 'control-invalid' : 'control-valid')}
          />
          <FieldDescription
            className={(state) => (state.valid === false ? 'desc-invalid' : 'desc-valid')}
          >
            Choose a unique handle.
          </FieldDescription>
          <FieldError
            match
            role="status"
            className={(state) => (state.valid === false ? 'err-invalid' : 'err-valid')}
          >
            Username is already taken.
          </FieldError>
        </Field>
      </form>,
    );

    const label = screen.getByText('Username');
    const control = screen.getByLabelText('Username');
    const description = screen.getByText('Choose a unique handle.');
    const error = screen.getByRole('status');

    expect(label.className).toContain('label-invalid');
    expect(control.className).toContain('control-invalid');
    expect(description.className).toContain('desc-invalid');
    expect(error.className).toContain('err-invalid');
    expect(error).toHaveTextContent('Username is already taken.');

    expect(await axe(container)).toHaveNoViolations();
  });
});
