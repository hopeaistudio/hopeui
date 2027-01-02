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
    threads: string;
    newThread: string;
    searchThreads: string;
    emptyThreads: string;
    deleteThread: string;
    renameThread: string;
    pinThread: string;
    toolPending: string;
    toolAwaitingApproval: string;
    toolCompleted: string;
    toolFailed: string;
    toolArguments: string;
    toolResult: string;
    approvalCommentPlaceholder: string;
    citations: string;
    citationCount: string;
    openSource: string;
    artifact: string;
    artifactPreview: string;
    artifactSource: string;
    downloadArtifact: string;
    resizePane: string;
    copilotTitle: string;
    openCopilot: string;
    planTitle: string;
    planProgress: string;
    stepPending: string;
    stepInProgress: string;
    stepCompleted: string;
    stepFailed: string;
    stepSkipped: string;
    timeline: string;
    subagent: string;
    step: string;
    activity: string;
    outline: string;
    jumpToMessage: string;
    tokenUsage: string;
    inputTokens: string;
    outputTokens: string;
    reasoningTokens: string;
    cachedTokens: string;
    totalTokens: string;
    contextUsage: string;
    welcomeTitle: string;
    welcomePrompts: string;
    feedbackHelpful: string;
    feedbackNotHelpful: string;
    feedbackSubmit: string;
    feedbackPlaceholder: string;
    feedbackThanks: string;
    mcpFrameTitle: string;
    mcpFrameError: string;
    diagramRenderError: string;
    diagramCode: string;
  };
  shell: {
    navigation: string;
    openMenu: string;
    closeMenu: string;
    collapseSidebar: string;
    expandSidebar: string;
    searchTrigger: string;
    back: string;
    switchWorkspace: string;
    searchWorkspaces: string;
    createWorkspace: string;
    noWorkspaces: string;
    resizeHandle: string;
    settingsNav: string;
    backToList: string;
    selectItem: string;
    status403Title: string;
    status403Description: string;
    status404Title: string;
    status404Description: string;
    status500Title: string;
    status500Description: string;
    statusMaintenanceTitle: string;
    statusMaintenanceDescription: string;
    goHome: string;
    goBack: string;
    errorBoundaryTitle: string;
    errorBoundaryDescription: string;
    reloadPage: string;
    notifications: string;
    notificationsAll: string;
    notificationsUnread: string;
    unreadCount: string;
    markAllRead: string;
    markAsRead: string;
    noNotifications: string;
    viewAllNotifications: string;
  };
  proTable: {
    searchPlaceholder: string;
    selectedCount: string;
    selectAll: string;
    selectRow: string;
    clearSelection: string;
    sortAscending: string;
    sortDescending: string;
    clearSort: string;
    density: string;
    refresh: string;
    loadingRows: string;
    errorTitle: string;
  };
  form: {
    submit: string;
    submitting: string;
    reset: string;
    addItem: string;
    removeItem: string;
    moveUp: string;
    moveDown: string;
    previousStep: string;
    nextStep: string;
    finish: string;
    stepOf: string;
    unsavedChangesWarning: string;
    requiredIndicator: string;
    errorSummary: string;
  };
  marketing: {
    primaryNav: string;
    openMenu: string;
    closeMenu: string;
    mobileNav: string;
    homeLink: string;
    billingPeriod: string;
    monthly: string;
    annual: string;
    recommended: string;
    includedFeatures: string;
    faqHeading: string;
    footerNav: string;
  };
  docs: {
    sidebarNav: string;
    openSidebar: string;
    closeSidebar: string;
    previousPage: string;
    nextPage: string;
    pageNavigation: string;
    editPage: string;
    onThisPage: string;
    backToTop: string;
  };
  security: {
    confirmNamePrompt: string;
    confirmNameMismatch: string;
    confirmNamePlaceholder: string;
    oneTimeSecretWarning: string;
    secretUnavailable: string;
    revealSecret: string;
    hideSecret: string;
    secretCopied: string;
    acknowledgeSaved: string;
    stepUpTitle: string;
    stepUpDescription: string;
    passwordLabel: string;
    verify: string;
    verifying: string;
    usePassword: string;
    useOtp: string;
    verificationFailed: string;
    revealValue: string;
    hideValue: string;
    maskedValueLabel: string;
    operationPending: string;
    operationRunning: string;
    operationSucceeded: string;
    operationFailed: string;
    operationCancelled: string;
    cancelOperation: string;
    bannerLabel: string;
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
    threads: 'Conversations',
    newThread: 'New conversation',
    searchThreads: 'Search conversations\u2026',
    emptyThreads: 'No conversations yet',
    deleteThread: 'Delete conversation',
    renameThread: 'Rename conversation',
    pinThread: 'Pin conversation',
    toolPending: 'Waiting to run {name}',
    toolAwaitingApproval: 'Approval required for {name}',
    toolCompleted: 'Completed {name}',
    toolFailed: '{name} failed',
    toolArguments: 'Arguments',
    toolResult: 'Result',
    approvalCommentPlaceholder: 'Add an optional note\u2026',
    citations: 'Sources',
    citationCount: '{count} sources',
    openSource: 'Open source {title}',
    artifact: 'Artifact',
    artifactPreview: 'Preview',
    artifactSource: 'Source',
    downloadArtifact: 'Download artifact',
    resizePane: 'Resize artifact pane',
    copilotTitle: 'AI Copilot',
    openCopilot: 'Open AI Copilot',
    planTitle: 'Execution plan',
    planProgress: '{completed} of {total} steps completed',
    stepPending: 'Pending',
    stepInProgress: 'In progress',
    stepCompleted: 'Completed',
    stepFailed: 'Failed',
    stepSkipped: 'Skipped',
    timeline: 'Execution timeline',
    subagent: 'Subagent {name}',
    step: 'Step',
    activity: 'Activity',
    outline: 'Conversation outline',
    jumpToMessage: 'Jump to message',
    tokenUsage: 'Token usage',
    inputTokens: 'Input tokens',
    outputTokens: 'Output tokens',
    reasoningTokens: 'Reasoning tokens',
    cachedTokens: 'Cached tokens',
    totalTokens: 'Total tokens',
    contextUsage: '{percent}% of context window',
    welcomeTitle: 'How can I help you today?',
    welcomePrompts: 'Suggested prompts',
    feedbackHelpful: 'Helpful response',
    feedbackNotHelpful: 'Unhelpful response',
    feedbackSubmit: 'Send feedback',
    feedbackPlaceholder: 'Tell us what could be improved\u2026',
    feedbackThanks: 'Thank you for your feedback',
    mcpFrameTitle: 'Embedded MCP application',
    mcpFrameError: 'Failed to initialize embedded MCP application.',
    diagramRenderError: 'Unable to render diagram; showing source code.',
    diagramCode: 'Mermaid diagram source',
  },
  shell: {
    navigation: 'Navigation',
    openMenu: 'Open navigation menu',
    closeMenu: 'Close navigation menu',
    collapseSidebar: 'Collapse sidebar',
    expandSidebar: 'Expand sidebar',
    searchTrigger: 'Search or run a command',
    back: 'Back',
    switchWorkspace: 'Switch workspace',
    searchWorkspaces: 'Search workspaces\u2026',
    createWorkspace: 'Create workspace',
    noWorkspaces: 'No workspaces found',
    resizeHandle: 'Resize panel',
    settingsNav: 'Settings sections',
    backToList: 'Back to list',
    selectItem: 'Select an item to view details',
    status403Title: 'Access denied',
    status403Description: 'You do not have permission to view this resource.',
    status404Title: 'Page not found',
    status404Description: 'The page you requested does not exist or has moved.',
    status500Title: 'Something went wrong',
    status500Description: 'An unexpected server error occurred. Please try again later.',
    statusMaintenanceTitle: 'Under scheduled maintenance',
    statusMaintenanceDescription: 'We are performing scheduled upgrades and will be back shortly.',
    goHome: 'Go to home',
    goBack: 'Go back',
    errorBoundaryTitle: 'Application error',
    errorBoundaryDescription: 'A rendering error occurred in this view.',
    reloadPage: 'Reload page',
    notifications: 'Notifications',
    notificationsAll: 'All',
    notificationsUnread: 'Unread',
    unreadCount: '{count} unread notifications',
    markAllRead: 'Mark all as read',
    markAsRead: 'Mark as read',
    noNotifications: 'You are all caught up',
    viewAllNotifications: 'View all notifications',
  },
  proTable: {
    searchPlaceholder: 'Filter records\u2026',
    selectedCount: '{count} selected',
    selectAll: 'Select all rows',
    selectRow: 'Select row',
    clearSelection: 'Clear selection',
    sortAscending: 'Sorted ascending',
    sortDescending: 'Sorted descending',
    clearSort: 'Clear sort',
    density: 'Row density',
    refresh: 'Refresh data',
    loadingRows: 'Loading records\u2026',
    errorTitle: 'Failed to load records',
  },
  form: {
    submit: 'Submit',
    submitting: 'Submitting\u2026',
    reset: 'Reset',
    addItem: 'Add item',
    removeItem: 'Remove item',
    moveUp: 'Move item up',
    moveDown: 'Move item down',
    previousStep: 'Previous',
    nextStep: 'Next',
    finish: 'Finish',
    stepOf: 'Step {current} of {total}',
    unsavedChangesWarning: 'You have unsaved changes. Leave without saving?',
    requiredIndicator: 'Required',
    errorSummary: 'Please resolve {count} validation errors before continuing.',
  },
  marketing: {
    primaryNav: 'Main navigation',
    openMenu: 'Open site menu',
    closeMenu: 'Close site menu',
    mobileNav: 'Mobile site navigation',
    homeLink: 'Home',
    billingPeriod: 'Billing cycle',
    monthly: 'Monthly',
    annual: 'Annual',
    recommended: 'Recommended',
    includedFeatures: 'Included features',
    faqHeading: 'Frequently asked questions',
    footerNav: 'Footer navigation',
  },
  docs: {
    sidebarNav: 'Documentation navigation',
    openSidebar: 'Open documentation menu',
    closeSidebar: 'Close documentation menu',
    previousPage: 'Previous page',
    nextPage: 'Next page',
    pageNavigation: 'Article pagination',
    editPage: 'Edit this page',
    onThisPage: 'On this page',
    backToTop: 'Back to top',
  },
  security: {
    confirmNamePrompt: 'Type {name} to confirm',
    confirmNameMismatch: 'Entered value does not match {name}.',
    confirmNamePlaceholder: 'Enter exact name',
    oneTimeSecretWarning: 'Save this secret now. It will not be shown again after closing.',
    secretUnavailable: 'This secret is no longer available.',
    revealSecret: 'Reveal secret',
    hideSecret: 'Hide secret',
    secretCopied: 'Secret copied to clipboard',
    acknowledgeSaved: 'I have stored this secret in a safe place',
    stepUpTitle: 'Verify your identity',
    stepUpDescription: 'Complete verification to continue this sensitive action.',
    passwordLabel: 'Password',
    verify: 'Verify',
    verifying: 'Verifying\u2026',
    usePassword: 'Use password instead',
    useOtp: 'Use verification code instead',
    verificationFailed: 'Verification failed. Check your credentials and try again.',
    revealValue: 'Reveal sensitive value',
    hideValue: 'Mask sensitive value',
    maskedValueLabel: 'Masked sensitive text',
    operationPending: 'Queued',
    operationRunning: 'In progress',
    operationSucceeded: 'Completed',
    operationFailed: 'Operation failed',
    operationCancelled: 'Operation cancelled',
    cancelOperation: 'Cancel operation',
    bannerLabel: 'Security notice',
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
