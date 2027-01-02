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

/** Alias for {@link HopeLocaleMessages} matching the HopeProvider message dictionary contract. */
export type HopeMessages = HopeLocaleMessages;
