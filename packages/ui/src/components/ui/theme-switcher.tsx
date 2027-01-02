// SPDX-License-Identifier: MIT
'use client';

import {
  ACCENT_PRESETS,
  DENSITY_PRESETS,
  applyTheme,
  getThemeState,
  setAccent,
  setDensity,
  setThemeMode,
  type AccentPreset,
  type ThemeDensity,
  type ThemeMode,
} from '@hopeui/tokens';
import { Monitor, Moon, Sun } from 'lucide-react';
import * as React from 'react';
import { useHope } from '../../provider.js';
import { Button } from './button.js';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroupLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from './dropdown-menu.js';

type ThemeModeChoice = ThemeMode | 'system';

const COLOR_SCHEME_LIGHT_QUERY = '(prefers-color-scheme: light)';
const THEME_CHANGE_EVENT = 'hopeui:theme-change';

/** Props for the {@link ThemeSwitcher} theme, accent, and density menu control. */
export interface ThemeSwitcherProps {
  showAccent?: boolean;
  showDensity?: boolean;
  accents?: readonly string[];
  className?: string;
  label?: string;
}

function resolveSystemThemeMode(): ThemeMode {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return 'dark';
  }
  try {
    return window.matchMedia(COLOR_SCHEME_LIGHT_QUERY).matches ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
}

function resolveAccentLabel(accentId: string, presetLabels: Record<AccentPreset, string>): string {
  if (Object.prototype.hasOwnProperty.call(presetLabels, accentId)) {
    return presetLabels[accentId as AccentPreset];
  }
  return accentId.charAt(0).toUpperCase() + accentId.slice(1);
}

/**
 * Accessible dropdown control for switching color mode, accent preset, and interface density
 * backed by `@hopeui/tokens` persistence utilities.
 */
export function ThemeSwitcher({
  showAccent = true,
  showDensity = true,
  accents,
  className,
  label,
}: ThemeSwitcherProps) {
  const { messages, theme: themeOptions } = useHope();
  const labels = messages.themeSwitcher;
  const resolvedLabel = label ?? labels.label;
  const accentOptions = accents ?? ACCENT_PRESETS;

  // Deterministic defaults prevent SSR/client hydration mismatches; client state syncs in useEffect.
  const [mode, setMode] = React.useState<ThemeModeChoice>(themeOptions?.defaultTheme ?? 'dark');
  const [accent, setAccentState] = React.useState<string>(themeOptions?.defaultAccent ?? 'crimson');
  const [density, setDensityState] = React.useState<ThemeDensity>('default');

  React.useEffect(() => {
    const syncFromExternal = () => {
      const current = getThemeState(themeOptions);
      setMode(current.followSystem ? 'system' : current.theme);
      setAccentState(current.accent);
      setDensityState(current.density ?? 'default');
    };

    syncFromExternal();

    let observer: MutationObserver | undefined;
    if (
      typeof MutationObserver !== 'undefined' &&
      typeof document !== 'undefined' &&
      document.documentElement
    ) {
      observer = new MutationObserver(() => {
        syncFromExternal();
      });
      observer.observe(document.documentElement, {
        attributes: true,
        attributeFilter: ['data-theme', 'data-accent', 'data-density', 'data-theme-preference'],
      });
    }

    const handleThemeEvent = () => {
      syncFromExternal();
    };

    if (typeof window !== 'undefined') {
      window.addEventListener(THEME_CHANGE_EVENT, handleThemeEvent);
    }

    return () => {
      observer?.disconnect();
      if (typeof window !== 'undefined') {
        window.removeEventListener(THEME_CHANGE_EVENT, handleThemeEvent);
      }
    };
  }, [themeOptions]);

  React.useEffect(() => {
    if (mode !== 'system') {
      return undefined;
    }
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return undefined;
    }
    let mediaQuery: MediaQueryList | undefined;
    try {
      mediaQuery = window.matchMedia(COLOR_SCHEME_LIGHT_QUERY);
    } catch {
      return undefined;
    }
    if (!mediaQuery) {
      return undefined;
    }

    const resolvedNow: ThemeMode = mediaQuery.matches ? 'light' : 'dark';
    const current = getThemeState(themeOptions);
    const domTheme =
      typeof document !== 'undefined' ? document.documentElement?.getAttribute('data-theme') : null;
    if (current.theme !== resolvedNow || !current.followSystem || domTheme !== resolvedNow) {
      applyTheme({ ...current, theme: resolvedNow, followSystem: true }, themeOptions);
    }

    const handleSchemeChange = (event: MediaQueryListEvent) => {
      const nextTheme: ThemeMode = event.matches ? 'light' : 'dark';
      const latest = getThemeState(themeOptions);
      applyTheme({ ...latest, theme: nextTheme, followSystem: true }, themeOptions);
    };

    if (typeof mediaQuery.addEventListener === 'function') {
      mediaQuery.addEventListener('change', handleSchemeChange);
      return () => {
        mediaQuery.removeEventListener('change', handleSchemeChange);
      };
    }
    if (typeof mediaQuery.addListener === 'function') {
      mediaQuery.addListener(handleSchemeChange);
      return () => {
        mediaQuery.removeListener(handleSchemeChange);
      };
    }
    return undefined;
  }, [mode, themeOptions]);

  const handleModeChange = React.useCallback(
    (nextMode: ThemeModeChoice) => {
      setMode(nextMode);
      if (nextMode === 'system') {
        const resolved = resolveSystemThemeMode();
        const current = getThemeState(themeOptions);
        applyTheme({ ...current, theme: resolved, followSystem: true }, themeOptions);
      } else {
        setThemeMode(nextMode, themeOptions);
      }
    },
    [themeOptions],
  );

  const handleAccentChange = React.useCallback(
    (nextAccent: string) => {
      setAccentState(nextAccent);
      setAccent(nextAccent, themeOptions);
    },
    [themeOptions],
  );

  const handleDensityChange = React.useCallback(
    (nextDensity: ThemeDensity) => {
      setDensityState(nextDensity);
      setDensity(nextDensity, themeOptions);
    },
    [themeOptions],
  );

  const accentLabels: Record<AccentPreset, string> = {
    crimson: labels.crimson,
    violet: labels.violet,
    gold: labels.gold,
    green: labels.green,
  };

  const densityLabels: Record<ThemeDensity, string> = {
    compact: labels.compact,
    default: labels.default,
    comfortable: labels.comfortable,
  };

  let triggerIcon: React.ReactNode;
  if (mode === 'light') {
    triggerIcon = <Sun className="h-4 w-4 shrink-0" aria-hidden="true" />;
  } else if (mode === 'system') {
    triggerIcon = <Monitor className="h-4 w-4 shrink-0" aria-hidden="true" />;
  } else {
    triggerIcon = <Moon className="h-4 w-4 shrink-0" aria-hidden="true" />;
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="outline" size="sm" className={className}>
          {triggerIcon}
          <span>{resolvedLabel}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuRadioGroup value={mode} onValueChange={handleModeChange}>
          <DropdownMenuGroupLabel>{resolvedLabel}</DropdownMenuGroupLabel>
          <DropdownMenuRadioItem value="dark">{labels.dark}</DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="light">{labels.light}</DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="system">{labels.system}</DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>

        {showAccent && accentOptions.length > 0 ? (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuRadioGroup value={accent} onValueChange={handleAccentChange}>
              <DropdownMenuGroupLabel>{labels.accent}</DropdownMenuGroupLabel>
              {accentOptions.map((preset) => (
                <DropdownMenuRadioItem key={preset} value={preset}>
                  {resolveAccentLabel(preset, accentLabels)}
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          </>
        ) : null}

        {showDensity ? (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuRadioGroup value={density} onValueChange={handleDensityChange}>
              <DropdownMenuGroupLabel>{labels.density}</DropdownMenuGroupLabel>
              {DENSITY_PRESETS.map((tier) => (
                <DropdownMenuRadioItem key={tier} value={tier}>
                  {densityLabels[tier]}
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          </>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
