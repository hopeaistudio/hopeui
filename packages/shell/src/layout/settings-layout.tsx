'use client';
// SPDX-License-Identifier: MIT

import { useMediaQuery, useUnsavedChanges } from '@hopeui/hooks';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  cn,
  useHope,
} from '@hopeui/ui';
import * as React from 'react';

const MOBILE_MEDIA_QUERY = '(max-width: 1023px)';

/** Descriptor for a settings category item rendered in {@link SettingsLayout}. */
export interface SettingsSection {
  /** Stable identifier matching `activeSection`. */
  id: string;
  /** Visible section label. */
  label: string;
  /** Optional leading icon rendered beside the label. */
  icon?: React.ReactNode;
  /** Optional route path rendered using the configured router `Link`. */
  href?: string;
  /** Optional trailing badge. */
  badge?: React.ReactNode;
  /** Disables selecting this section when true. */
  disabled?: boolean;
}

/** Props for the responsive {@link SettingsLayout} container. */
export interface SettingsLayoutProps {
  /** Ordered settings navigation sections. */
  sections: readonly SettingsSection[];
  /** Identifier of the currently active section. */
  activeSection: string;
  /** Callback invoked when the user switches sections. */
  onSectionChange?: (sectionId: string) => void;
  /** Activates browser unsaved-changes leave protection when true. Defaults to `false`. */
  dirty?: boolean;
  /** Optional page or section header rendered above the settings body. */
  header?: React.ReactNode;
  /** Accessible label for the settings navigation region; defaults to `messages.shell.settingsNav`. */
  navLabel?: string;
  /** Additional CSS classes merged onto the root container. */
  className?: string;
  /** Active section body content. */
  children: React.ReactNode;
}

/**
 * Responsive settings workspace featuring a sticky desktop section sidebar, compact mobile
 * Select switcher, and integrated unsaved-changes protection when `dirty` is true.
 */
export function SettingsLayout({
  sections,
  activeSection,
  onSectionChange,
  dirty = false,
  header,
  navLabel,
  className,
  children,
}: SettingsLayoutProps) {
  const { messages, router } = useHope();
  const navigate = router.useNavigate();
  const LinkComponent = router.Link;
  const isMobile = useMediaQuery(MOBILE_MEDIA_QUERY, false);
  const resolvedNavLabel = navLabel ?? messages.shell.settingsNav;

  useUnsavedChanges(Boolean(dirty));

  const selectItems = React.useMemo(
    () => sections.map((section) => ({ value: section.id, label: section.label })),
    [sections],
  );

  const handleMobileChange = (nextId: string) => {
    onSectionChange?.(nextId);
    const target = sections.find((section) => section.id === nextId);
    if (target?.href) {
      navigate(target.href);
    }
  };

  return (
    <div className={cn('flex flex-col gap-6', className)}>
      {dirty ? (
        <div role="status" aria-live="polite" className="sr-only">
          {messages.form.unsavedChangesWarning}
        </div>
      ) : null}

      {header ? <div>{header}</div> : null}

      <div className="flex flex-col gap-6 lg:flex-row">
        {isMobile ? (
          <div className="w-full">
            <Select value={activeSection} onValueChange={handleMobileChange} items={selectItems}>
              <SelectTrigger aria-label={resolvedNavLabel} className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {sections.map((section) => (
                  <SelectItem key={section.id} value={section.id} disabled={section.disabled}>
                    {section.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        ) : (
          <nav
            aria-label={resolvedNavLabel}
            className="w-60 shrink-0 self-start lg:sticky lg:top-6"
          >
            <ul className="flex flex-col gap-1">
              {sections.map((section) => {
                const isActive = section.id === activeSection;
                const itemClass = cn(
                  'flex min-h-9 w-full items-center gap-2.5 rounded-sm px-3 py-1.5 text-left text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary',
                  isActive
                    ? 'bg-primary text-on-primary'
                    : 'text-fg-muted hover:bg-panel-2 hover:text-fg',
                  section.disabled && 'cursor-not-allowed opacity-50',
                );

                return (
                  <li key={section.id}>
                    {section.href && !section.disabled ? (
                      <LinkComponent
                        to={section.href}
                        aria-current={isActive ? 'page' : undefined}
                        onClick={() => onSectionChange?.(section.id)}
                        className={itemClass}
                      >
                        {section.icon ? (
                          <span aria-hidden="true" className="shrink-0">
                            {section.icon}
                          </span>
                        ) : null}
                        <span className="truncate">{section.label}</span>
                        {section.badge ? (
                          <span className="ml-auto shrink-0">{section.badge}</span>
                        ) : null}
                      </LinkComponent>
                    ) : (
                      <button
                        type="button"
                        disabled={section.disabled}
                        aria-current={isActive ? 'page' : undefined}
                        onClick={() => onSectionChange?.(section.id)}
                        className={itemClass}
                      >
                        {section.icon ? (
                          <span aria-hidden="true" className="shrink-0">
                            {section.icon}
                          </span>
                        ) : null}
                        <span className="truncate">{section.label}</span>
                        {section.badge ? (
                          <span className="ml-auto shrink-0">{section.badge}</span>
                        ) : null}
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          </nav>
        )}

        <div className="min-w-0 flex-1">{children}</div>
      </div>
    </div>
  );
}
SettingsLayout.displayName = 'SettingsLayout';
