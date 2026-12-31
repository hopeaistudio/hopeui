// SPDX-License-Identifier: MIT

export {
  ACCENT_PRESETS,
  DEFAULT_STORAGE_KEY,
  DENSITY_PRESETS,
  THEME_MODES,
  applyTheme,
  getStoredTheme,
  getThemeState,
  initTheme,
  registerAccent,
  setAccent,
  setDensity,
  setThemeMode,
} from './theme.js';

export type {
  AccentPreset,
  RegisterAccentOptions,
  ThemeAccent,
  ThemeDensity,
  ThemeMode,
  ThemeOptions,
  ThemeState,
} from './theme.js';

export { accentThemeToCss, createAccentTheme, validateContrast } from './accent.js';

export type {
  AccentModeTokens,
  AccentScaleStep,
  AccentTheme,
  ColorInput,
  ContrastKind,
  ContrastResult,
  CreateAccentThemeOptions,
  RgbTriplet,
} from './accent.js';
