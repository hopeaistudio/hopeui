'use client';
// SPDX-License-Identifier: MIT

import { Button, cn, useHope } from '@hopeui/ui';
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import * as React from 'react';
import {
  useFieldArray,
  type Control,
  type FieldArray as RhfFieldArray,
  type FieldArrayPath,
  type FieldArrayWithId,
  type FieldValues,
} from 'react-hook-form';
import { useRequireFormContext } from './form-context.js';

/** Per-item mutation actions passed to {@link FieldArray}'s `renderItem` callback. */
export interface FieldArrayItemActions {
  /** Removes the current item from the array. */
  remove: () => void;
  /** Moves the current item one position upward. */
  moveUp: () => void;
  /** Moves the current item one position downward. */
  moveDown: () => void;
  /** Whether moving upward is currently permitted. */
  canMoveUp: boolean;
  /** Whether moving downward is currently permitted. */
  canMoveDown: boolean;
  /** Whether removing this item is currently permitted. */
  canRemove: boolean;
}

/** Props for the dynamic {@link FieldArray} list field component. */
export interface FieldArrayProps<
  TFieldValues extends FieldValues,
  TFieldArrayName extends FieldArrayPath<TFieldValues>,
> {
  /** Array field path registered on the enclosing `<Form>`. */
  name: TFieldArrayName;
  /** Optional explicit `control` overriding the enclosing `FormProvider` control. */
  control?: Control<TFieldValues>;
  /** Optional `<legend>` heading describing the repeatable group. */
  label?: React.ReactNode;
  /** Optional supporting helper text displayed below the legend. */
  description?: React.ReactNode;
  /** Factory returning a new default item appended when the user clicks Add Item. */
  createDefaultItem: () => RhfFieldArray<TFieldValues, TFieldArrayName>;
  /** Minimum number of items retained in the list. Defaults to `0`. */
  minItems?: number;
  /** Optional maximum number of items permitted in the list. */
  maxItems?: number;
  /** Custom label for the add button; defaults to `messages.form.addItem`. */
  addLabel?: string;
  /** Custom accessible label for remove buttons; defaults to `messages.form.removeItem`. */
  removeLabel?: string;
  /** Custom accessible label for move-up buttons; defaults to `messages.form.moveUp`. */
  moveUpLabel?: string;
  /** Custom accessible label for move-down buttons; defaults to `messages.form.moveDown`. */
  moveDownLabel?: string;
  /** Hides the built-in reorder and remove controls when custom controls are rendered inside `renderItem`. */
  hideDefaultItemControls?: boolean;
  /** Disables adding, removing, and reordering items when true. */
  disabled?: boolean;
  /** Additional CSS classes merged onto the outer `<fieldset>`. */
  className?: string;
  /** Render callback rendering inputs for each array item. */
  renderItem: (
    item: FieldArrayWithId<TFieldValues, TFieldArrayName, 'id'>,
    index: number,
    actions: FieldArrayItemActions,
  ) => React.ReactNode;
}

/**
 * Repeatable field list built on `react-hook-form`'s `useFieldArray` with localized add,
 * remove, move-up, and move-down controls. Throws `HopeUIError('HUI-SHELL-FORM-001')` when
 * rendered outside `<Form>`.
 */
export function FieldArray<
  TFieldValues extends FieldValues,
  TFieldArrayName extends FieldArrayPath<TFieldValues>,
>({
  name,
  control,
  label,
  description,
  createDefaultItem,
  minItems = 0,
  maxItems,
  addLabel,
  removeLabel,
  moveUpLabel,
  moveDownLabel,
  hideDefaultItemControls = false,
  disabled = false,
  className,
  renderItem,
}: FieldArrayProps<TFieldValues, TFieldArrayName>) {
  const form = useRequireFormContext<TFieldValues>('FieldArray');
  const { messages } = useHope();
  const resolvedControl = control ?? form.control;

  const { fields, append, remove, move } = useFieldArray({
    control: resolvedControl,
    name,
  });

  const canAdd = !disabled && (maxItems === undefined || fields.length < maxItems);
  const resolvedAddLabel = addLabel ?? messages.form.addItem;
  const resolvedRemoveLabel = removeLabel ?? messages.form.removeItem;
  const resolvedMoveUpLabel = moveUpLabel ?? messages.form.moveUp;
  const resolvedMoveDownLabel = moveDownLabel ?? messages.form.moveDown;

  return (
    <fieldset className={cn('flex flex-col gap-3', className)} disabled={disabled}>
      {label ? <legend className="text-sm font-medium text-fg">{label}</legend> : null}
      {description ? <p className="text-xs text-fg-muted">{description}</p> : null}

      <div className="flex flex-col gap-2.5">
        {fields.map((item, index) => {
          const canMoveUp = !disabled && index > 0;
          const canMoveDown = !disabled && index < fields.length - 1;
          const canRemove = !disabled && fields.length > minItems;

          const itemActions: FieldArrayItemActions = {
            remove: () => {
              if (canRemove) {
                remove(index);
              }
            },
            moveUp: () => {
              if (canMoveUp) {
                move(index, index - 1);
              }
            },
            moveDown: () => {
              if (canMoveDown) {
                move(index, index + 1);
              }
            },
            canMoveUp,
            canMoveDown,
            canRemove,
          };

          return (
            <div
              key={item.id}
              className="flex items-start gap-2 rounded-sm border border-line bg-panel p-3"
            >
              <div className="min-w-0 flex-1">{renderItem(item, index, itemActions)}</div>
              {!hideDefaultItemControls ? (
                <div className="flex shrink-0 items-center gap-1 pt-1">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={!canMoveUp}
                    aria-label={resolvedMoveUpLabel}
                    onClick={itemActions.moveUp}
                    className="h-8 w-8 p-0"
                  >
                    <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={!canMoveDown}
                    aria-label={resolvedMoveDownLabel}
                    onClick={itemActions.moveDown}
                    className="h-8 w-8 p-0"
                  >
                    <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={!canRemove}
                    aria-label={resolvedRemoveLabel}
                    onClick={itemActions.remove}
                    className="h-8 w-8 p-0 text-destructive hover:text-destructive"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </Button>
                </div>
              ) : null}
            </div>
          );
        })}
      </div>

      <div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={!canAdd}
          onClick={() => append(createDefaultItem())}
          className="gap-1.5"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>{resolvedAddLabel}</span>
        </Button>
      </div>
    </fieldset>
  );
}
FieldArray.displayName = 'FieldArray';
