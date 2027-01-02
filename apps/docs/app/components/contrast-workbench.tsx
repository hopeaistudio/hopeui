// SPDX-License-Identifier: MIT
import { isHopeUIError } from '@hopeui/core';
import {
  ACCENT_PRESETS,
  DENSITY_PRESETS,
  THEME_MODES,
  registerAccent,
  setAccent,
  setDensity,
  setThemeMode,
  type AccentPreset,
  type ThemeDensity,
  type ThemeMode,
} from '@hopeui/tokens';
import {
  accentThemeToCss,
  createAccentTheme,
  validateContrast,
  type AccentScaleStep,
  type AccentTheme,
  type ContrastKind,
  type RgbTriplet,
} from '@hopeui/tokens/accent';
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, StatusPill } from '@hopeui/ui';
import { CopyButton } from '@hopeui/ui/copy-button';
import { AlertTriangle, CheckCircle2, Palette, RotateCcw, Sparkles, XCircle } from 'lucide-react';
import * as React from 'react';
import { useHopeThemeState } from '../lib/use-hope-theme';

const SAMPLE_COLORS: readonly { name: string; value: string }[] = [
  { name: 'Cobalt', value: '#2563EB' },
  { name: 'Amber (Strict Fail)', value: '#F59E0B' },
  { name: 'Sky (Strict Fail)', value: '#38BDF8' },
  { name: 'Rose', value: '#E11D48' },
  { name: 'Teal', value: '#0D9488' },
];

const SCALE_STEPS: readonly AccentScaleStep[] = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900];

const SURFACE_PALETTE: Record<
  ThemeMode,
  {
    surface: RgbTriplet;
    panel: RgbTriplet;
    panelSubtle: RgbTriplet;
    input: RgbTriplet;
    onAccent: RgbTriplet;
  }
> = {
  dark: {
    surface: [26, 26, 46],
    panel: [42, 42, 62],
    panelSubtle: [50, 50, 72],
    input: [53, 53, 80],
    onAccent: [18, 18, 32],
  },
  light: {
    surface: [247, 248, 250],
    panel: [255, 255, 255],
    panelSubtle: [247, 248, 250],
    input: [255, 255, 255],
    onAccent: [255, 255, 255],
  },
};

type StrictScope = 'both' | 'dark' | 'light';

interface ContrastRow {
  id: string;
  label: string;
  kind: ContrastKind;
  threshold: string;
  rawFg: RgbTriplet;
  rawBg: RgbTriplet;
  rawRatio: number;
  rawPass: boolean;
  resolvedFg: RgbTriplet;
  resolvedBg: RgbTriplet;
  resolvedRatio: number;
  resolvedPass: boolean;
}

interface WorkbenchComputation {
  theme: AccentTheme | null;
  css: string;
  parseError: { code: string; message: string } | null;
  strictDiagnostic: {
    code: string;
    message: string;
    adjusted: { light: boolean; dark: boolean };
  } | null;
}

function rgbToCss(rgb: RgbTriplet): string {
  return `rgb(${rgb[0]} ${rgb[1]} ${rgb[2]})`;
}

function rgbToHex(rgb: RgbTriplet): string {
  return (
    '#' +
    rgb
      .map((channel) =>
        Math.max(0, Math.min(255, Math.round(channel)))
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')
      .toUpperCase()
  );
}

function buildContrastRows(theme: AccentTheme, mode: ThemeMode): ContrastRow[] {
  const surfaces = SURFACE_PALETTE[mode];
  const tokens = theme[mode];
  const source = theme.source;

  const specs: Array<{
    id: string;
    label: string;
    kind: ContrastKind;
    rawFg: RgbTriplet;
    rawBg: RgbTriplet;
    resolvedFg: RgbTriplet;
    resolvedBg: RgbTriplet;
  }> = [
    {
      id: `${mode}-on-accent`,
      label: 'on-accent on accent (button text)',
      kind: 'text',
      rawFg: surfaces.onAccent,
      rawBg: source,
      resolvedFg: tokens.onAccent,
      resolvedBg: tokens.accent,
    },
    {
      id: `${mode}-text-surface`,
      label: 'accent-text on surface (canvas link)',
      kind: 'text',
      rawFg: source,
      rawBg: surfaces.surface,
      resolvedFg: tokens.accentText,
      resolvedBg: surfaces.surface,
    },
    {
      id: `${mode}-text-panel`,
      label: 'accent-text on panel-bg (card link)',
      kind: 'text',
      rawFg: source,
      rawBg: surfaces.panel,
      resolvedFg: tokens.accentText,
      resolvedBg: surfaces.panel,
    },
    {
      id: `${mode}-text-subtle`,
      label: 'accent-text on panel-bg-subtle',
      kind: 'text',
      rawFg: source,
      rawBg: surfaces.panelSubtle,
      resolvedFg: tokens.accentText,
      resolvedBg: surfaces.panelSubtle,
    },
    {
      id: `${mode}-ui-surface`,
      label: 'accent on surface (focus ring / border)',
      kind: 'ui',
      rawFg: source,
      rawBg: surfaces.surface,
      resolvedFg: tokens.accent,
      resolvedBg: surfaces.surface,
    },
    {
      id: `${mode}-ui-panel`,
      label: 'accent on panel-bg (switch / control)',
      kind: 'ui',
      rawFg: source,
      rawBg: surfaces.panel,
      resolvedFg: tokens.accent,
      resolvedBg: surfaces.panel,
    },
    {
      id: `${mode}-ui-input`,
      label: 'accent on input-bg (field highlight)',
      kind: 'ui',
      rawFg: source,
      rawBg: surfaces.input,
      resolvedFg: tokens.accent,
      resolvedBg: surfaces.input,
    },
  ];

  return specs.map((spec) => {
    const rawEval = validateContrast(spec.rawFg, spec.rawBg, spec.kind);
    const resolvedEval = validateContrast(spec.resolvedFg, spec.resolvedBg, spec.kind);
    return {
      id: spec.id,
      label: spec.label,
      kind: spec.kind,
      threshold: spec.kind === 'text' ? '>= 4.5:1' : '>= 3.0:1',
      rawFg: spec.rawFg,
      rawBg: spec.rawBg,
      rawRatio: rawEval.ratio,
      rawPass: rawEval.pass,
      resolvedFg: spec.resolvedFg,
      resolvedBg: spec.resolvedBg,
      resolvedRatio: resolvedEval.ratio,
      resolvedPass: resolvedEval.pass,
    };
  });
}

function evaluateAccent(
  colorInput: string,
  accentId: string,
  strictScope: StrictScope,
): WorkbenchComputation {
  const trimmedColor = colorInput.trim();
  const trimmedId = accentId.trim();

  let generated: AccentTheme;
  try {
    generated = createAccentTheme(trimmedColor, { id: trimmedId });
  } catch (err: unknown) {
    if (isHopeUIError(err)) {
      return {
        theme: null,
        css: '',
        parseError: { code: err.code, message: err.message },
        strictDiagnostic: null,
      };
    }
    return {
      theme: null,
      css: '',
      parseError: {
        code: 'INVALID_INPUT',
        message: err instanceof Error ? err.message : 'Unable to parse brand color or accent id.',
      },
      strictDiagnostic: null,
    };
  }

  let strictDiagnostic: WorkbenchComputation['strictDiagnostic'] = null;
  try {
    const strictOpt = strictScope === 'both' ? true : strictScope;
    createAccentTheme(trimmedColor, { id: trimmedId, strict: strictOpt });
  } catch (err: unknown) {
    if (isHopeUIError(err)) {
      strictDiagnostic = {
        code: err.code,
        message: err.message,
        adjusted: generated.adjusted,
      };
    }
  }

  return {
    theme: generated,
    css: accentThemeToCss(generated),
    parseError: null,
    strictDiagnostic,
  };
}

export function ContrastWorkbench() {
  const themeState = useHopeThemeState();
  const [colorInput, setColorInput] = React.useState('#2563EB');
  const [accentId, setAccentId] = React.useState('brand-cobalt');
  const [strictScope, setStrictScope] = React.useState<StrictScope>('both');
  const [previewModeOverride, setPreviewModeOverride] = React.useState<ThemeMode | null>(null);
  const [appliedCustomId, setAppliedCustomId] = React.useState<string | null>(null);
  const appliedCustomIdRef = React.useRef<string | null>(null);
  const previousPresetRef = React.useRef<AccentPreset>('crimson');
  const unregisterRef = React.useRef<(() => void) | null>(null);

  const colorInputId = React.useId();
  const colorPickerId = React.useId();
  const accentIdInputId = React.useId();

  React.useEffect(() => {
    const activeCustomId = appliedCustomIdRef.current;
    if (!activeCustomId || themeState.accent === activeCustomId) {
      return;
    }
    unregisterRef.current?.();
    unregisterRef.current = null;
    appliedCustomIdRef.current = null;
    if ((ACCENT_PRESETS as readonly string[]).includes(themeState.accent)) {
      previousPresetRef.current = themeState.accent as AccentPreset;
    }
    setAppliedCustomId(null);
  }, [themeState.accent]);

  React.useEffect(() => {
    return () => {
      const activeCustomId = appliedCustomIdRef.current;
      if (
        activeCustomId &&
        typeof document !== 'undefined' &&
        document.documentElement.getAttribute('data-accent') === activeCustomId
      ) {
        setAccent(previousPresetRef.current);
      }
      unregisterRef.current?.();
      unregisterRef.current = null;
      appliedCustomIdRef.current = null;
    };
  }, []);

  const previewMode: ThemeMode = previewModeOverride ?? themeState.theme;

  const result = React.useMemo(
    () => evaluateAccent(colorInput, accentId, strictScope),
    [colorInput, accentId, strictScope],
  );

  const contrastRows = React.useMemo(
    () => (result.theme ? buildContrastRows(result.theme, previewMode) : []),
    [result.theme, previewMode],
  );

  const handleModeChange = (mode: ThemeMode) => {
    setThemeMode(mode);
    setPreviewModeOverride(null);
  };

  const handlePresetAccent = (preset: AccentPreset) => {
    unregisterRef.current?.();
    unregisterRef.current = null;
    appliedCustomIdRef.current = null;
    previousPresetRef.current = preset;
    setAppliedCustomId(null);
    setAccent(preset);
  };

  const handleDensityChange = (density: ThemeDensity) => {
    setDensity(density);
  };

  const handleApplyCustomAccent = () => {
    if (!result.theme) {
      return;
    }
    if (
      !appliedCustomIdRef.current &&
      (ACCENT_PRESETS as readonly string[]).includes(themeState.accent)
    ) {
      previousPresetRef.current = themeState.accent as AccentPreset;
    }
    unregisterRef.current?.();
    unregisterRef.current = registerAccent(result.theme);
    appliedCustomIdRef.current = result.theme.id;
    setAccent(result.theme.id);
    setAppliedCustomId(result.theme.id);
  };

  const handleResetCustomAccent = () => {
    unregisterRef.current?.();
    unregisterRef.current = null;
    appliedCustomIdRef.current = null;
    setAppliedCustomId(null);
    setAccent(previousPresetRef.current);
  };

  const pickerHex = result.theme ? rgbToHex(result.theme.source) : '#2563EB';
  const activeDensity: ThemeDensity = themeState.density ?? 'default';

  return (
    <section
      aria-label="Online 8-Theme Contrast Workbench"
      className="not-prose my-6 flex flex-col gap-5 rounded-lg border border-line bg-panel p-5 text-fg shadow-raised"
      data-testid="contrast-workbench"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line pb-4">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2">
            <Palette className="h-4 w-4 text-primary-text" aria-hidden="true" />
            <h2 className="m-0 text-base font-semibold text-fg">
              Online 8-Theme &amp; Custom Accent Contrast Workbench
            </h2>
          </div>
          <p className="m-0 text-xs text-fg-muted">
            Switch the live 2x4 theme matrix and density axes, or test any HEX/RGB brand color
            against WCAG 2.1 AA thresholds using <code>@hopeui/tokens/accent</code>.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <Badge variant="default">mode: {themeState.theme}</Badge>
          <Badge variant="default">accent: {themeState.accent}</Badge>
          <Badge variant="default">density: {activeDensity}</Badge>
        </div>
      </div>

      {/* Live 2 x 4 x 3 Matrix Switcher */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="flex flex-col gap-2 rounded-md border border-line bg-panel-2 p-3">
          <span className="text-xs font-semibold uppercase tracking-wide text-fg-muted">
            1. Color Scheme (2)
          </span>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Color scheme mode">
            {THEME_MODES.map((mode) => {
              const active = themeState.theme === mode;
              return (
                <Button
                  key={mode}
                  type="button"
                  size="sm"
                  variant={active ? 'default' : 'outline'}
                  aria-pressed={active}
                  onClick={() => handleModeChange(mode)}
                  className="capitalize"
                >
                  {mode}
                </Button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col gap-2 rounded-md border border-line bg-panel-2 p-3">
          <span className="text-xs font-semibold uppercase tracking-wide text-fg-muted">
            2. Preset Accent (4)
          </span>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Preset accent">
            {ACCENT_PRESETS.map((preset) => {
              const active = themeState.accent === preset;
              return (
                <Button
                  key={preset}
                  type="button"
                  size="sm"
                  variant={active ? 'default' : 'outline'}
                  aria-pressed={active}
                  onClick={() => handlePresetAccent(preset)}
                  className="capitalize"
                >
                  {preset}
                </Button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col gap-2 rounded-md border border-line bg-panel-2 p-3">
          <span className="text-xs font-semibold uppercase tracking-wide text-fg-muted">
            3. Density Tier (3)
          </span>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Density tier">
            {DENSITY_PRESETS.map((density) => {
              const active = activeDensity === density;
              return (
                <Button
                  key={density}
                  type="button"
                  size="sm"
                  variant={active ? 'default' : 'outline'}
                  aria-pressed={active}
                  onClick={() => handleDensityChange(density)}
                  className="capitalize"
                >
                  {density}
                </Button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Custom Brand Accent Input & Strict Mode Selector */}
      <Card className="border-line bg-panel-2 shadow-none">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-sm">
            <Sparkles className="h-4 w-4 text-primary-text" aria-hidden="true" />
            <span>Custom Brand Accent Generator</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
            <div className="flex flex-col gap-1.5 md:col-span-5">
              <label htmlFor={colorInputId} className="text-xs font-medium text-fg">
                Brand Color (HEX, rgb(r g b), or r g b)
              </label>
              <div className="flex items-center gap-2">
                <label htmlFor={colorPickerId} className="sr-only">
                  Pick brand color
                </label>
                <input
                  id={colorPickerId}
                  type="color"
                  value={pickerHex}
                  onChange={(e) => setColorInput(e.target.value.toUpperCase())}
                  className="h-9 w-11 shrink-0 cursor-pointer rounded-sm border border-line bg-field p-0.5"
                />
                <input
                  id={colorInputId}
                  type="text"
                  value={colorInput}
                  onChange={(e) => setColorInput(e.target.value)}
                  placeholder="#2563EB or rgb(37 99 235)"
                  className="h-9 w-full rounded-sm border border-line bg-field px-3 font-mono text-sm text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                />
              </div>
            </div>

            <div className="flex flex-col gap-1.5 md:col-span-3">
              <label htmlFor={accentIdInputId} className="text-xs font-medium text-fg">
                Accent ID (data-accent)
              </label>
              <input
                id={accentIdInputId}
                type="text"
                value={accentId}
                onChange={(e) => setAccentId(e.target.value)}
                placeholder="brand-cobalt"
                className="h-9 w-full rounded-sm border border-line bg-field px-3 font-mono text-sm text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              />
            </div>

            <div className="flex flex-col gap-1.5 md:col-span-4">
              <span className="text-xs font-medium text-fg">Strict Check Scope</span>
              <div
                className="flex flex-wrap gap-1.5"
                role="group"
                aria-label="Strict validation mode"
              >
                {(['both', 'dark', 'light'] as const).map((scope) => (
                  <Button
                    key={scope}
                    type="button"
                    size="sm"
                    variant={strictScope === scope ? 'default' : 'outline'}
                    aria-pressed={strictScope === scope}
                    onClick={() => setStrictScope(scope)}
                    className="capitalize"
                  >
                    {scope}
                  </Button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs text-fg-muted">Samples:</span>
              {SAMPLE_COLORS.map((sample) => (
                <button
                  key={sample.value}
                  type="button"
                  onClick={() => setColorInput(sample.value)}
                  className="inline-flex items-center gap-1.5 rounded-sm border border-line bg-panel px-2 py-1 text-xs text-fg transition-colors hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  <span
                    className="h-2.5 w-2.5 rounded-full border border-line"
                    style={{ backgroundColor: sample.value }}
                    aria-hidden="true"
                  />
                  <span>{sample.name}</span>
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant="default"
                disabled={!result.theme}
                onClick={handleApplyCustomAccent}
              >
                Apply Custom Accent to Page
              </Button>
              {appliedCustomId ? (
                <Button type="button" size="sm" variant="outline" onClick={handleResetCustomAccent}>
                  <RotateCcw className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                  Reset Preset
                </Button>
              ) : null}
            </div>
          </div>

          {result.parseError ? (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-md border border-destructive bg-panel p-3 text-xs text-fg"
            >
              <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" aria-hidden="true" />
              <div className="flex flex-col gap-0.5">
                <strong className="font-mono text-destructive">{result.parseError.code}</strong>
                <span>{result.parseError.message}</span>
              </div>
            </div>
          ) : null}
        </CardContent>
      </Card>

      {/* Auto-Adjustment Status & Strict Diagnostic */}
      {result.theme ? (
        <>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <div className="flex items-center justify-between gap-2 rounded-md border border-line bg-panel-2 p-3 text-xs">
              <div className="flex flex-col gap-0.5">
                <span className="font-semibold text-fg">Dark Mode OKLCH Lightness</span>
                <span className="text-fg-muted">
                  Resolved accent {rgbToHex(result.theme.dark.accent)} / text{' '}
                  {rgbToHex(result.theme.dark.accentText)}
                </span>
              </div>
              <StatusPill tone={result.theme.adjusted.dark ? 'warning' : 'success'}>
                {result.theme.adjusted.dark ? 'Auto-adjusted' : 'Exact source'}
              </StatusPill>
            </div>

            <div className="flex items-center justify-between gap-2 rounded-md border border-line bg-panel-2 p-3 text-xs">
              <div className="flex flex-col gap-0.5">
                <span className="font-semibold text-fg">Light Mode OKLCH Lightness</span>
                <span className="text-fg-muted">
                  Resolved accent {rgbToHex(result.theme.light.accent)} / text{' '}
                  {rgbToHex(result.theme.light.accentText)}
                </span>
              </div>
              <StatusPill tone={result.theme.adjusted.light ? 'warning' : 'success'}>
                {result.theme.adjusted.light ? 'Auto-adjusted' : 'Exact source'}
              </StatusPill>
            </div>
          </div>

          {result.strictDiagnostic ? (
            <div
              role="status"
              data-testid="strict-diagnostic"
              className="flex items-start gap-2.5 rounded-md border border-warning bg-panel-2 p-3.5 text-xs text-fg"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden="true" />
              <div className="flex flex-col gap-1">
                <div className="flex flex-wrap items-center gap-2">
                  <strong className="font-mono text-warning">{result.strictDiagnostic.code}</strong>
                  <Badge variant="warn">strict: {strictScope}</Badge>
                </div>
                <p className="m-0 text-fg">{result.strictDiagnostic.message}</p>
                <p className="m-0 text-fg-muted">
                  In default mode, <code>createAccentTheme</code> preserves hue and chroma while
                  stepping OKLCH lightness until every text pair reaches &gt;= 4.5:1 and every
                  non-text UI pair reaches &gt;= 3.0:1.
                </p>
              </div>
            </div>
          ) : (
            <div
              role="status"
              className="flex items-center gap-2 rounded-md border border-ok bg-panel-2 p-3 text-xs text-fg"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0 text-ok" aria-hidden="true" />
              <span>
                Strict mode (<code>strict: {strictScope}</code>) passed with zero lightness
                adjustments required.
              </span>
            </div>
          )}

          {/* Contrast Ratio Matrix */}
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="m-0 text-sm font-semibold text-fg">
                WCAG 2.1 AA Contrast Matrix ({previewMode === 'dark' ? 'Dark' : 'Light'} Surfaces)
              </h3>
              <div className="flex items-center gap-1.5" role="group" aria-label="Matrix surface">
                {THEME_MODES.map((mode) => (
                  <Button
                    key={mode}
                    type="button"
                    size="sm"
                    variant={previewMode === mode ? 'default' : 'outline'}
                    aria-pressed={previewMode === mode}
                    onClick={() => setPreviewModeOverride(mode)}
                    className="capitalize"
                  >
                    Inspect {mode}
                  </Button>
                ))}
              </div>
            </div>

            <div className="overflow-x-auto rounded-md border border-line">
              <table className="w-full border-collapse text-left text-xs">
                <caption className="sr-only">
                  WCAG 2.1 AA contrast ratios comparing raw input and resolved HopeUI accent tokens
                </caption>
                <thead className="border-b border-line bg-panel-2 text-fg-muted">
                  <tr>
                    <th scope="col" className="px-3 py-2 font-semibold">
                      Token Pair
                    </th>
                    <th scope="col" className="px-3 py-2 font-semibold">
                      Requirement
                    </th>
                    <th scope="col" className="px-3 py-2 font-semibold">
                      Raw Input
                    </th>
                    <th scope="col" className="px-3 py-2 font-semibold">
                      Resolved AA Token
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line bg-panel">
                  {contrastRows.map((row) => (
                    <tr key={row.id}>
                      <td className="px-3 py-2.5 font-medium text-fg">{row.label}</td>
                      <td className="px-3 py-2.5 font-mono text-fg-muted">
                        {row.kind === 'text' ? 'Normal Text' : 'Non-Text UI'} ({row.threshold})
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="flex items-center gap-2">
                          <span
                            className="inline-flex h-5 w-8 items-center justify-center rounded-sm border border-line"
                            style={{ backgroundColor: rgbToCss(row.rawBg) }}
                            aria-hidden="true"
                          >
                            <span
                              className="h-2.5 w-4 rounded-[2px]"
                              style={{ backgroundColor: rgbToCss(row.rawFg) }}
                            />
                          </span>
                          <span className="font-mono text-fg">{row.rawRatio.toFixed(2)}:1</span>
                          <StatusPill tone={row.rawPass ? 'success' : 'danger'} dot={false}>
                            {row.rawPass ? 'Pass' : 'Fail'}
                          </StatusPill>
                        </div>
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="flex items-center gap-2">
                          {row.kind === 'text' ? (
                            <span
                              className="inline-flex h-5 w-8 items-center justify-center rounded-sm border border-line font-mono text-[10px] font-bold"
                              style={{
                                color: rgbToCss(row.resolvedFg),
                                backgroundColor: rgbToCss(row.resolvedBg),
                              }}
                              aria-hidden="true"
                            >
                              Aa
                            </span>
                          ) : (
                            <span
                              className="inline-flex h-5 w-8 items-center justify-center rounded-sm border border-line"
                              style={{ backgroundColor: rgbToCss(row.resolvedBg) }}
                              aria-hidden="true"
                            >
                              <span
                                className="h-2.5 w-4 rounded-[2px]"
                                style={{ backgroundColor: rgbToCss(row.resolvedFg) }}
                              />
                            </span>
                          )}
                          <span className="font-mono text-fg">
                            {row.resolvedRatio.toFixed(2)}:1
                          </span>
                          <StatusPill tone={row.resolvedPass ? 'success' : 'danger'} dot={false}>
                            {row.resolvedPass ? 'Pass' : 'Fail'}
                          </StatusPill>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* 50-900 Tonal Scale */}
          <div className="flex flex-col gap-2">
            <h3 className="m-0 text-sm font-semibold text-fg">Generated 50-900 Tonal Scale</h3>
            <div className="grid grid-cols-5 gap-2 sm:grid-cols-10">
              {SCALE_STEPS.map((step) => {
                const rgb = result.theme ? result.theme.scale[step] : ([0, 0, 0] as RgbTriplet);
                const hex = rgbToHex(rgb);
                return (
                  <div
                    key={step}
                    className="flex flex-col overflow-hidden rounded-sm border border-line bg-panel-2"
                  >
                    <div
                      className="h-8 w-full"
                      style={{ backgroundColor: rgbToCss(rgb) }}
                      aria-hidden="true"
                    />
                    <div className="flex flex-col px-1.5 py-1 text-[10px]">
                      <span className="font-semibold text-fg">{step}</span>
                      <span className="font-mono text-fg-muted">{hex}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Generated CSS with One-Click CopyButton */}
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <h3 className="m-0 text-sm font-semibold text-fg">
                Generated Theme CSS (<code>accentThemeToCss</code>)
              </h3>
              <CopyButton value={result.css} copyLabel="Copy CSS" copiedLabel="CSS Copied" />
            </div>
            <textarea
              readOnly
              rows={12}
              aria-label="Generated custom accent CSS"
              value={result.css}
              className="w-full resize-y rounded-md border border-line bg-code p-3 font-mono text-xs leading-relaxed text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            />
          </div>
        </>
      ) : null}
    </section>
  );
}
