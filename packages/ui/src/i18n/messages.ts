// SPDX-License-Identifier: MIT

/** Recursively makes all properties of an object type optional. */
export type DeepPartial<T> = {
  [K in keyof T]?: T[K] extends Record<string, unknown> ? DeepPartial<T[K]> : T[K];
};

/** Typed UI message dictionary consumed by HopeProvider and every interactive primitive. */
export interface HopeMessages {
  common: {
    close: string;
    cancel: string;
    confirm: string;
    loading: string;
    noData: string;
    copy: string;
    copied: string;
    retry: string;
    clear: string;
    dismiss: string;
  };
  alert: {
    dismiss: string;
  };
  toast: {
    region: string;
    close: string;
  };
  progress: {
    label: string;
  };
  columnChooser: {
    button: string;
    hiddenCount: string;
    ariaLabel: string;
    heading: string;
    reset: string;
    mobileHint: string;
  };
  tabBar: {
    label: string;
  };
  select: {
    placeholder: string;
  };
  breadcrumb: {
    label: string;
  };
  pagination: {
    label: string;
    previous: string;
    next: string;
    page: string;
    pageOf: string;
    pageSize: string;
    loadMore: string;
  };
  combobox: {
    empty: string;
  };
  commandPalette: {
    title: string;
    placeholder: string;
    empty: string;
  };
  datePicker: {
    placeholder: string;
    rangePlaceholder: string;
    previousMonth: string;
    nextMonth: string;
  };
  passwordInput: {
    show: string;
    hide: string;
  };
  otpInput: {
    label: string;
    digit: string;
  };
  numberInput: {
    increment: string;
    decrement: string;
  };
  slider: {
    label: string;
  };
  themeSwitcher: {
    label: string;
    dark: string;
    light: string;
    system: string;
    accent: string;
    crimson: string;
    violet: string;
    gold: string;
    green: string;
    density: string;
    compact: string;
    default: string;
    comfortable: string;
  };
  localeSwitcher: {
    label: string;
  };
  skipLink: {
    label: string;
  };
  emptyState: {
    title: string;
  };
  ai: {
    messageList: string;
    placeholder: string;
    send: string;
    stop: string;
    regenerate: string;
    attach: string;
    thinking: string;
    thoughtFor: string;
    showReasoning: string;
    hideReasoning: string;
    copyCode: string;
    reconnecting: string;
    interrupted: string;
    approve: string;
    reject: string;
    toolRunning: string;
    truncated: string;
    cancelled: string;
  };
}

/** Built-in English (en-US) default message dictionary for HopeUI components. */
export const enUS: HopeMessages = {
  common: {
    close: 'Close',
    cancel: 'Cancel',
    confirm: 'Confirm',
    loading: 'Loading',
    noData: 'No data',
    copy: 'Copy',
    copied: 'Copied',
    retry: 'Retry',
    clear: 'Clear',
    dismiss: 'Dismiss',
  },
  alert: {
    dismiss: 'Dismiss alert',
  },
  toast: {
    region: 'Notifications',
    close: 'Close notification',
  },
  progress: {
    label: 'Progress',
  },
  columnChooser: {
    button: 'Columns',
    hiddenCount: '({count} hidden)',
    ariaLabel: 'Column visibility settings',
    heading: 'Visible columns',
    reset: 'Reset to default',
    mobileHint: 'Secondary columns are hidden by default on compact screens.',
  },
  tabBar: {
    label: 'Section tabs',
  },
  select: {
    placeholder: 'Select an option',
  },
  breadcrumb: {
    label: 'Breadcrumb',
  },
  pagination: {
    label: 'Pagination',
    previous: 'Previous',
    next: 'Next',
    page: 'Page {page}',
    pageOf: 'Page {page} of {total}',
    pageSize: 'Rows per page',
    loadMore: 'Load more',
  },
  combobox: {
    empty: 'No results',
  },
  commandPalette: {
    title: 'Command palette',
    placeholder: 'Type a command or search\u2026',
    empty: 'No results found',
  },
  datePicker: {
    placeholder: 'Pick a date',
    rangePlaceholder: 'Pick a date range',
    previousMonth: 'Previous month',
    nextMonth: 'Next month',
  },
  passwordInput: {
    show: 'Show password',
    hide: 'Hide password',
  },
  otpInput: {
    label: 'Verification code',
    digit: 'Digit {index} of {total}',
  },
  numberInput: {
    increment: 'Increase',
    decrement: 'Decrease',
  },
  slider: {
    label: 'Slider',
  },
  themeSwitcher: {
    label: 'Theme',
    dark: 'Dark',
    light: 'Light',
    system: 'System',
    accent: 'Accent color',
    crimson: 'Crimson',
    violet: 'Violet',
    gold: 'Gold',
    green: 'Green',
    density: 'Density',
    compact: 'Compact',
    default: 'Default',
    comfortable: 'Comfortable',
  },
  localeSwitcher: {
    label: 'Language',
  },
  skipLink: {
    label: 'Skip to main content',
  },
  emptyState: {
    title: 'Nothing here yet',
  },
  ai: {
    messageList: 'Conversation',
    placeholder: 'Ask anything\u2026',
    send: 'Send',
    stop: 'Stop generating',
    regenerate: 'Regenerate',
    attach: 'Attach files',
    thinking: 'Thinking\u2026',
    thoughtFor: 'Thought for {seconds}s',
    showReasoning: 'Show reasoning',
    hideReasoning: 'Hide reasoning',
    copyCode: 'Copy code',
    reconnecting: 'Reconnecting\u2026',
    interrupted: 'The response was interrupted.',
    approve: 'Approve',
    reject: 'Reject',
    toolRunning: 'Running {name}\u2026',
    truncated: 'Message truncated at 2 MiB limit.',
    cancelled: 'Generation stopped.',
  },
};

/**
 * Replace `{key}` placeholders in a message template with values from `vars`.
 * Unmatched placeholders are left intact so missing variables remain obvious.
 */
export function formatMessage(
  template: string,
  vars?: Readonly<Record<string, string | number>>,
): string {
  if (!vars) {
    return template;
  }
  return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (match, key: string) => {
    const value = vars[key];
    return value === undefined ? match : String(value);
  });
}

function asPlainRecord(value: unknown): Record<string, unknown> | null {
  if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return null;
}

/**
 * Deeply merge a partial locale override dictionary onto a base {@link HopeMessages} object.
 * Missing keys automatically fall back to the base dictionary.
 */
export function mergeMessages(
  base: HopeMessages,
  overrides?: DeepPartial<HopeMessages>,
): HopeMessages {
  if (!overrides) {
    return base;
  }
  const result = {} as Record<string, Record<string, string>>;
  for (const namespace of Object.keys(base) as Array<keyof HopeMessages>) {
    const baseGroup = base[namespace] as Record<string, string>;
    const overrideRecord = asPlainRecord(overrides[namespace]);
    const merged: Record<string, string> = { ...baseGroup };
    if (overrideRecord) {
      for (const key of Object.keys(baseGroup)) {
        const candidate = overrideRecord[key];
        if (typeof candidate === 'string') {
          merged[key] = candidate;
        }
      }
    }
    result[namespace] = merged;
  }
  return result as unknown as HopeMessages;
}
