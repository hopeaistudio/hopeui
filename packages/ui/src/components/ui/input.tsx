// SPDX-License-Identifier: MIT

import * as React from 'react';
import { cn } from '../../lib/utils.js';

const fieldBase =
  'w-full rounded-sm border border-line bg-field px-3 py-2 text-sm text-fg placeholder:text-fg-faint transition-colors focus-visible:border-primary focus-visible:bg-field-focus focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-50';

/** Styled native HTML text input field. */
export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(function Input({ className, ...props }, ref) {
  return <input ref={ref} className={cn(fieldBase, className)} {...props} />;
});
Input.displayName = 'Input';

/** Styled native HTML select element distinct from the custom Select component. */
export const NativeSelect = React.forwardRef<
  HTMLSelectElement,
  React.SelectHTMLAttributes<HTMLSelectElement>
>(function NativeSelect({ className, ...props }, ref) {
  return <select ref={ref} className={cn(fieldBase, className)} {...props} />;
});
NativeSelect.displayName = 'NativeSelect';

/** Styled native HTML multiline textarea field. */
export const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(function Textarea({ className, ...props }, ref) {
  return (
    <textarea ref={ref} className={cn(fieldBase, 'min-h-24 resize-y', className)} {...props} />
  );
});
Textarea.displayName = 'Textarea';
