// SPDX-License-Identifier: MIT
'use client';

import { Button, Textarea, cn, useHope } from '@hopeui/ui';
import * as React from 'react';

/** Props for {@link PromptComposer}. */
export interface PromptComposerProps {
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  onSend: (content: string) => void;
  onStop?: () => void;
  onAttach?: () => void;
  running?: boolean;
  disabled?: boolean;
  placeholder?: string;
  className?: string;
}

/**
 * Accessible multiline prompt input that submits on `Enter` (while preserving `Shift+Enter`
 * newlines and ignoring IME composition) and switches the primary control to a Stop action
 * while an agent run is active.
 */
export function PromptComposer({
  value,
  defaultValue = '',
  onValueChange,
  onSend,
  onStop,
  onAttach,
  running = false,
  disabled = false,
  placeholder,
  className,
}: PromptComposerProps) {
  const { messages } = useHope();
  const [internalValue, setInternalValue] = React.useState(defaultValue);

  const isControlled = value !== undefined;
  const currentValue = isControlled ? value : internalValue;
  const resolvedPlaceholder = placeholder ?? messages.ai.placeholder;
  const trimmed = currentValue.trim();

  const updateValue = (next: string) => {
    if (!isControlled) {
      setInternalValue(next);
    }
    onValueChange?.(next);
  };

  const submitCurrent = () => {
    if (running || disabled || trimmed.length === 0) {
      return;
    }
    onSend(trimmed);
    updateValue('');
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key !== 'Enter' || event.shiftKey) {
      return;
    }
    if (event.nativeEvent.isComposing || event.keyCode === 229) {
      return;
    }
    event.preventDefault();
    submitCurrent();
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    submitCurrent();
  };

  return (
    <form
      onSubmit={handleSubmit}
      className={cn('flex flex-col gap-2 rounded-md border border-line bg-panel p-3', className)}
    >
      <Textarea
        aria-label={resolvedPlaceholder}
        placeholder={resolvedPlaceholder}
        value={currentValue}
        disabled={disabled}
        rows={2}
        onChange={(event) => updateValue(event.target.value)}
        onKeyDown={handleKeyDown}
        className="min-h-16 resize-y"
      />
      <div className="flex items-center justify-end gap-2">
        {onAttach ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={disabled || running}
            onClick={onAttach}
          >
            {messages.ai.attach}
          </Button>
        ) : null}
        {running ? (
          <Button type="button" variant="destructive" size="sm" onClick={onStop}>
            {messages.ai.stop}
          </Button>
        ) : (
          <Button
            type="submit"
            variant="default"
            size="sm"
            disabled={disabled || trimmed.length === 0}
          >
            {messages.ai.send}
          </Button>
        )}
      </div>
    </form>
  );
}
PromptComposer.displayName = 'PromptComposer';
