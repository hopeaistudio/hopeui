// SPDX-License-Identifier: MIT

/** Self-contained structural message dictionary contract for HopeUI locale bundles. */
export interface HopeLocaleMessages {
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

/** Alias for {@link HopeLocaleMessages} matching the HopeProvider message dictionary contract. */
export type HopeMessages = HopeLocaleMessages;
