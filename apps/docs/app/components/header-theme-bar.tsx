// SPDX-License-Identifier: MIT
import {
  ACCENT_PRESETS,
  DENSITY_PRESETS,
  setAccent,
  setDensity,
  setThemeMode,
  type AccentPreset,
  type ThemeDensity,
  type ThemeMode,
} from '@hopeui/tokens';
import { Moon, Sun } from 'lucide-react';
import { useHopeThemeState } from '../lib/use-hope-theme';

const ACCENT_SWATCH_RGB: Record<AccentPreset, string> = {
  crimson: 'rgb(200 16 46)',
  violet: 'rgb(99 102 241)',
  gold: 'rgb(196 138 74)',
  green: 'rgb(45 141 128)',
};

const DENSITY_LABELS: Record<ThemeDensity, string> = {
  compact: 'Compact',
  default: 'Default',
  comfortable: 'Comfort',
};

export interface HeaderThemeBarProps {
  compact?: boolean;
}

export function HeaderThemeBar({ compact = false }: HeaderThemeBarProps) {
  const state = useHopeThemeState();

  const handleModeToggle = () => {
    const next: ThemeMode = state.theme === 'dark' ? 'light' : 'dark';
    setThemeMode(next);
  };

  const handleAccentSelect = (preset: AccentPreset) => {
    setAccent(preset);
  };

  const handleDensitySelect = (density: ThemeDensity) => {
    setDensity(density);
  };

  const activeDensity: ThemeDensity = state.density ?? 'default';

  return (
    <div
      className="flex flex-wrap items-center gap-2 rounded-md border border-line bg-panel px-2 py-1.5 text-xs text-fg"
      role="group"
      aria-label="Theme, accent, and density controls"
    >
      <button
        type="button"
        onClick={handleModeToggle}
        aria-label={
          state.theme === 'dark'
            ? 'Dark mode, activate to switch to light'
            : 'Light mode, activate to switch to dark'
        }
        aria-pressed={state.theme === 'dark'}
        className="inline-flex h-7 items-center gap-1.5 rounded-sm border border-line bg-panel-2 px-2 text-xs font-medium text-fg transition-colors hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
      >
        {state.theme === 'dark' ? (
          <Moon className="h-3.5 w-3.5" aria-hidden="true" />
        ) : (
          <Sun className="h-3.5 w-3.5" aria-hidden="true" />
        )}
        <span>{state.theme === 'dark' ? 'Dark' : 'Light'}</span>
      </button>

      <div className="flex items-center gap-1" role="group" aria-label="Accent presets">
        {ACCENT_PRESETS.map((preset) => {
          const active = state.accent === preset;
          return (
            <button
              key={preset}
              type="button"
              onClick={() => handleAccentSelect(preset)}
              aria-label={compact ? `${preset} accent` : undefined}
              aria-pressed={active}
              className={`inline-flex h-7 items-center gap-1 rounded-sm border px-1.5 text-xs font-medium capitalize transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                active
                  ? 'border-primary bg-primary text-on-primary'
                  : 'border-line bg-panel-2 text-fg hover:border-primary'
              }`}
            >
              <span
                className="h-2.5 w-2.5 rounded-full border border-white/40"
                style={{ backgroundColor: ACCENT_SWATCH_RGB[preset] }}
                aria-hidden="true"
              />
              {!compact ? <span>{preset}</span> : null}
            </button>
          );
        })}
      </div>

      {!compact ? (
        <div className="flex items-center gap-1" role="group" aria-label="Density tiers">
          {DENSITY_PRESETS.map((density) => {
            const active = activeDensity === density;
            return (
              <button
                key={density}
                type="button"
                onClick={() => handleDensitySelect(density)}
                aria-pressed={active}
                className={`inline-flex h-7 items-center justify-center rounded-sm border px-2 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                  active
                    ? 'border-primary bg-primary text-on-primary'
                    : 'border-line bg-panel-2 text-fg hover:border-primary'
                }`}
              >
                {DENSITY_LABELS[density]}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
