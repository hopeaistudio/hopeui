// SPDX-License-Identifier: MIT
'use client';

import { Popover as BasePopover } from '@base-ui/react/popover';
import { format, type Locale } from 'date-fns';
import { Calendar } from 'lucide-react';
import * as React from 'react';
import {
  DayFlag,
  DayPicker,
  SelectionState,
  UI,
  type DateRange,
  type Matcher,
} from 'react-day-picker';
import { cn } from '../../lib/utils.js';
import { useHope } from '../../provider.js';

/** Re-exported inclusive date range type from react-day-picker. */
export type { DateRange };

const calendarClassNames = {
  [UI.Root]: 'relative text-sm text-fg',
  [UI.Months]: 'relative flex flex-col gap-4 sm:flex-row',
  [UI.Month]: 'space-y-3',
  [UI.MonthCaption]: 'relative flex h-8 items-center justify-center px-8',
  [UI.CaptionLabel]: 'text-sm font-semibold text-fg',
  [UI.Nav]: 'pointer-events-none absolute inset-x-0 top-0 flex h-8 items-center justify-between',
  [UI.PreviousMonthButton]:
    'pointer-events-auto inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-sm border border-line bg-panel text-fg transition-colors hover:bg-panel-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:pointer-events-none disabled:opacity-50',
  [UI.NextMonthButton]:
    'pointer-events-auto inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-sm border border-line bg-panel text-fg transition-colors hover:bg-panel-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:pointer-events-none disabled:opacity-50',
  [UI.Chevron]: 'h-4 w-4 fill-current',
  [UI.MonthGrid]: 'w-full border-collapse',
  [UI.Weekdays]: 'flex',
  [UI.Weekday]: 'w-9 text-center text-xs font-medium text-fg-muted',
  [UI.Weeks]: 'mt-1 flex flex-col gap-1',
  [UI.Week]: 'flex w-full',
  [UI.Day]: 'relative h-9 w-9 p-0 text-center text-sm',
  [UI.DayButton]:
    'inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-sm text-sm font-normal transition-colors hover:bg-panel-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:pointer-events-none disabled:opacity-50',
  [SelectionState.selected]:
    'rounded-sm bg-primary text-on-primary [&>button]:bg-primary [&>button]:text-on-primary [&>button]:hover:bg-primary-hover',
  [SelectionState.range_start]:
    'rounded-l-sm bg-primary text-on-primary [&>button]:bg-primary [&>button]:text-on-primary [&>button]:hover:bg-primary-hover',
  [SelectionState.range_middle]:
    'rounded-none bg-panel-2 text-fg [&>button]:rounded-none [&>button]:bg-panel-2 [&>button]:text-fg',
  [SelectionState.range_end]:
    'rounded-r-sm bg-primary text-on-primary [&>button]:bg-primary [&>button]:text-on-primary [&>button]:hover:bg-primary-hover',
  [DayFlag.today]: 'font-semibold text-primary-text [&>button]:border [&>button]:border-primary',
  [DayFlag.outside]: 'text-fg-faint opacity-50',
  [DayFlag.disabled]: 'text-fg-faint opacity-50',
};

const triggerClassName =
  'inline-flex h-9 w-full cursor-pointer items-center justify-start gap-2 rounded-sm border border-line bg-field px-3 py-2 text-left text-sm text-fg transition-colors hover:bg-field-focus focus-visible:border-primary focus-visible:bg-field-focus focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-50';

/** Props for the single-date DatePicker control. */
export interface DatePickerProps {
  /** Controlled selected date. */
  value?: Date;
  /** Initial selected date when uncontrolled. */
  defaultValue?: Date;
  /** Callback invoked when the selected date changes. */
  onValueChange?: (date: Date | undefined) => void;
  /** Optional date-fns locale used for calendar headings and formatted output. */
  locale?: Locale;
  /** DayPicker matcher or list of matchers identifying unselectable calendar days. */
  disabled?: Matcher | Matcher[];
  /** Disables the trigger button and prevents opening the calendar when true. */
  isDisabled?: boolean;
  /** Placeholder text displayed when no date is selected. */
  placeholder?: string;
  /** Date-fns format pattern used to render the selected date in the trigger. */
  dateFormat?: string;
  /** Optional trigger element id for associating an external `<Label htmlFor>`. */
  id?: string;
  /** Optional form control name metadata. */
  name?: string;
  /** Accessible label applied to the trigger button. */
  ariaLabel?: string;
  /** Standard ARIA label applied to the trigger button (falls back to `ariaLabel`). */
  'aria-label'?: string;
  /** Element ID reference naming the trigger button. */
  'aria-labelledby'?: string;
  /** Space-separated IDs of descriptive or error elements associated with the control. */
  'aria-describedby'?: string;
  /** Marks the control as invalid for assistive technologies. */
  'aria-invalid'?: boolean;
  /** Marks the control as required for assistive technologies. */
  'aria-required'?: boolean;
  /** Additional CSS classes merged onto the trigger button. */
  className?: string;
}

/** Accessible single-date picker combining Base UI Popover and react-day-picker. */
export const DatePicker = React.forwardRef<HTMLButtonElement, DatePickerProps>(
  function DatePicker(props, ref) {
    const {
      value,
      defaultValue,
      onValueChange,
      locale,
      disabled,
      isDisabled = false,
      placeholder,
      dateFormat = 'PPP',
      id,
      name,
      ariaLabel,
      'aria-label': ariaLabelAttr,
      'aria-labelledby': ariaLabelledBy,
      'aria-describedby': ariaDescribedBy,
      'aria-invalid': ariaInvalid,
      'aria-required': ariaRequired,
      className,
    } = props;
    const isControlled = 'value' in props;
    const { messages, portalContainer } = useHope();
    const [open, setOpen] = React.useState(false);
    const [uncontrolledValue, setUncontrolledValue] = React.useState<Date | undefined>(
      defaultValue,
    );

    const selected = isControlled ? value : uncontrolledValue;
    const resolvedPlaceholder = placeholder ?? messages.datePicker.placeholder;
    const resolvedAriaLabel = ariaLabelAttr ?? ariaLabel;
    const formattedLabel = selected
      ? format(selected, dateFormat, locale ? { locale } : undefined)
      : resolvedPlaceholder;

    const handleSelect = (nextDate: Date | undefined) => {
      if (!isControlled) {
        setUncontrolledValue(nextDate);
      }
      onValueChange?.(nextDate);
      if (nextDate !== undefined) {
        setOpen(false);
      }
    };

    return (
      <BasePopover.Root open={open} onOpenChange={(nextOpen) => setOpen(nextOpen)}>
        <BasePopover.Trigger
          ref={ref}
          id={id}
          name={name}
          type="button"
          disabled={isDisabled}
          aria-label={resolvedAriaLabel}
          aria-labelledby={ariaLabelledBy}
          aria-describedby={ariaDescribedBy}
          aria-invalid={ariaInvalid}
          data-required={ariaRequired ? '' : undefined}
          className={cn(triggerClassName, className)}
        >
          <Calendar className="h-4 w-4 shrink-0 text-fg-muted" aria-hidden="true" />
          <span className={cn('truncate', !selected && 'text-fg-faint')}>{formattedLabel}</span>
        </BasePopover.Trigger>
        <BasePopover.Portal container={portalContainer}>
          <BasePopover.Positioner sideOffset={4} align="start" className="z-(--token-z-popover)">
            <BasePopover.Popup
              aria-label={resolvedAriaLabel ?? resolvedPlaceholder}
              className="rounded-md border border-line bg-panel p-3 text-fg shadow-overlay focus-visible:outline-none"
            >
              <DayPicker
                mode="single"
                selected={selected}
                onSelect={handleSelect}
                locale={locale}
                disabled={disabled}
                labels={{
                  labelPrevious: () => messages.datePicker.previousMonth,
                  labelNext: () => messages.datePicker.nextMonth,
                }}
                classNames={calendarClassNames}
              />
            </BasePopover.Popup>
          </BasePopover.Positioner>
        </BasePopover.Portal>
      </BasePopover.Root>
    );
  },
);
DatePicker.displayName = 'DatePicker';

/** Props for the inclusive DateRangePicker control. */
export interface DateRangePickerProps {
  /** Controlled selected date range. */
  value?: DateRange;
  /** Initial selected date range when uncontrolled. */
  defaultValue?: DateRange;
  /** Callback invoked when the selected date range changes. */
  onValueChange?: (range: DateRange | undefined) => void;
  /** Optional date-fns locale used for calendar headings and formatted output. */
  locale?: Locale;
  /** DayPicker matcher or list of matchers identifying unselectable calendar days. */
  disabled?: Matcher | Matcher[];
  /** Disables the trigger button and prevents opening the calendar when true. */
  isDisabled?: boolean;
  /** Placeholder text displayed when no date range is selected. */
  placeholder?: string;
  /** Date-fns format pattern used to render each bound of the selected range. */
  dateFormat?: string;
  /** Optional trigger element id for associating an external `<Label htmlFor>`. */
  id?: string;
  /** Optional form control name metadata. */
  name?: string;
  /** Accessible label applied to the trigger button. */
  ariaLabel?: string;
  /** Standard ARIA label applied to the trigger button (falls back to `ariaLabel`). */
  'aria-label'?: string;
  /** Element ID reference naming the trigger button. */
  'aria-labelledby'?: string;
  /** Space-separated IDs of descriptive or error elements associated with the control. */
  'aria-describedby'?: string;
  /** Marks the control as invalid for assistive technologies. */
  'aria-invalid'?: boolean;
  /** Marks the control as required for assistive technologies. */
  'aria-required'?: boolean;
  /** Additional CSS classes merged onto the trigger button. */
  className?: string;
}

/** Accessible date-range picker combining Base UI Popover and react-day-picker. */
export const DateRangePicker = React.forwardRef<HTMLButtonElement, DateRangePickerProps>(
  function DateRangePicker(props, ref) {
    const {
      value,
      defaultValue,
      onValueChange,
      locale,
      disabled,
      isDisabled = false,
      placeholder,
      dateFormat = 'PPP',
      id,
      name,
      ariaLabel,
      'aria-label': ariaLabelAttr,
      'aria-labelledby': ariaLabelledBy,
      'aria-describedby': ariaDescribedBy,
      'aria-invalid': ariaInvalid,
      'aria-required': ariaRequired,
      className,
    } = props;
    const isControlled = 'value' in props;
    const { messages, portalContainer } = useHope();
    const [open, setOpen] = React.useState(false);
    const [uncontrolledValue, setUncontrolledValue] = React.useState<DateRange | undefined>(
      defaultValue,
    );

    const selected = isControlled ? value : uncontrolledValue;
    const resolvedPlaceholder = placeholder ?? messages.datePicker.rangePlaceholder;
    const resolvedAriaLabel = ariaLabelAttr ?? ariaLabel;
    const formatOptions = locale ? { locale } : undefined;

    let formattedLabel = resolvedPlaceholder;
    if (selected?.from && selected?.to) {
      formattedLabel = `${format(selected.from, dateFormat, formatOptions)} - ${format(selected.to, dateFormat, formatOptions)}`;
    } else if (selected?.from) {
      formattedLabel = format(selected.from, dateFormat, formatOptions);
    }

    const handleSelect = (nextRange: DateRange | undefined) => {
      if (!isControlled) {
        setUncontrolledValue(nextRange);
      }
      onValueChange?.(nextRange);
      if (nextRange?.from && nextRange?.to && nextRange.from.getTime() !== nextRange.to.getTime()) {
        setOpen(false);
      }
    };

    return (
      <BasePopover.Root open={open} onOpenChange={(nextOpen) => setOpen(nextOpen)}>
        <BasePopover.Trigger
          ref={ref}
          id={id}
          name={name}
          type="button"
          disabled={isDisabled}
          aria-label={resolvedAriaLabel}
          aria-labelledby={ariaLabelledBy}
          aria-describedby={ariaDescribedBy}
          aria-invalid={ariaInvalid}
          data-required={ariaRequired ? '' : undefined}
          className={cn(triggerClassName, className)}
        >
          <Calendar className="h-4 w-4 shrink-0 text-fg-muted" aria-hidden="true" />
          <span className={cn('truncate', !selected?.from && 'text-fg-faint')}>
            {formattedLabel}
          </span>
        </BasePopover.Trigger>
        <BasePopover.Portal container={portalContainer}>
          <BasePopover.Positioner sideOffset={4} align="start" className="z-(--token-z-popover)">
            <BasePopover.Popup
              aria-label={resolvedAriaLabel ?? resolvedPlaceholder}
              className="rounded-md border border-line bg-panel p-3 text-fg shadow-overlay focus-visible:outline-none"
            >
              <DayPicker
                mode="range"
                selected={selected}
                onSelect={handleSelect}
                locale={locale}
                disabled={disabled}
                labels={{
                  labelPrevious: () => messages.datePicker.previousMonth,
                  labelNext: () => messages.datePicker.nextMonth,
                }}
                classNames={calendarClassNames}
              />
            </BasePopover.Popup>
          </BasePopover.Positioner>
        </BasePopover.Portal>
      </BasePopover.Root>
    );
  },
);
DateRangePicker.displayName = 'DateRangePicker';
