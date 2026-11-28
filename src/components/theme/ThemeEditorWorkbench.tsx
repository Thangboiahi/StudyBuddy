'use client';

import {
  useCallback,
  useMemo,
  useState,
  type ChangeEvent,
} from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Download,
  Monitor,
  Moon,
  RotateCcw,
  Sparkles,
  Sun,
  Upload,
} from 'lucide-react';
import { cn } from '@/lib/cn';
import {
  THEME_EXPORT_FILENAME,
  auditThemeContrast,
  channelsEqual,
  exportThemeJson,
  formatHslString,
  formatRgbString,
  getPresetById,
  hexToRgb,
  importThemeJson,
  normalizeHex,
  rgbToHsl,
  type BrandChannelKey,
  type BrandChannels,
  type PresetId,
  type ResolvedThemeMode,
  type ThemeMode,
} from '@/lib/theme';
import { useTheme } from './ThemeProvider';
import { ThemePreviewCanvas } from './ThemePreviewCanvas';

interface DraftThemeState {
  readonly mode: ThemeMode;
  readonly presetId: PresetId | null;
  readonly channels: BrandChannels;
  readonly hexInputs: BrandChannels;
  readonly hexErrors: Partial<Record<BrandChannelKey, string>>;
}

const CHANNEL_META: ReadonlyArray<{
  readonly key: BrandChannelKey;
  readonly label: string;
  readonly roleDescription: string;
}> = [
  {
    key: 'primary',
    label: 'Primary / Brand',
    roleDescription: 'Primary actions, selected navigation, focus emphasis.',
  },
  {
    key: 'secondary',
    label: 'Secondary / Support',
    roleDescription: 'Supporting actions, secondary nav, chart series.',
  },
  {
    key: 'accent',
    label: 'Accent / Highlight',
    roleDescription: 'Restrained indicators, callouts, priority highlights.',
  },
];

const MODE_OPTIONS: ReadonlyArray<{
  readonly value: ThemeMode;
  readonly label: string;
  readonly icon: typeof Sun;
}> = [
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
  { value: 'system', label: 'System', icon: Monitor },
];

export function ThemeEditorWorkbench() {
  const {
    preference,
    resolvedMode,
    presets,
    applyCustomTheme,
    resetToDefault,
  } = useTheme();

  const [draft, setDraft] = useState<DraftThemeState | null>(null);
  const [previewModeOverride, setPreviewModeOverride] =
    useState<ResolvedThemeMode | null>(null);
  const [importOpen, setImportOpen] = useState<boolean>(false);
  const [importText, setImportText] = useState<string>('');
  const [statusMessage, setStatusMessage] = useState<{
    readonly kind: 'success' | 'error';
    readonly text: string;
  } | null>(null);

  const draftMode = draft?.mode ?? preference.mode;
  const draftPresetId = draft ? draft.presetId : preference.presetId;
  const draftChannels = draft?.channels ?? preference.channels;
  const hexInputs = draft?.hexInputs ?? preference.channels;
  const hexErrors = useMemo(() => draft?.hexErrors ?? {}, [draft]);
  const previewMode = previewModeOverride ?? resolvedMode;

  const updateDraft = useCallback(
    (updater: (base: DraftThemeState) => DraftThemeState) => {
      setDraft((prev) => {
        const base: DraftThemeState = prev ?? {
          mode: preference.mode,
          presetId: preference.presetId,
          channels: preference.channels,
          hexInputs: preference.channels,
          hexErrors: {},
        };
        return updater(base);
      });
    },
    [preference.channels, preference.mode, preference.presetId],
  );

  const hasUnsavedDraft = useMemo(
    () =>
      draft !== null &&
      (draftMode !== preference.mode ||
        draftPresetId !== preference.presetId ||
        !channelsEqual(draftChannels, preference.channels)),
    [draft, draftChannels, draftMode, draftPresetId, preference],
  );

  const hasHexInputErrors = Boolean(
    hexErrors.primary || hexErrors.secondary || hexErrors.accent,
  );

  const lightAudit = useMemo(
    () => auditThemeContrast(draftChannels, 'light'),
    [draftChannels],
  );
  const darkAudit = useMemo(
    () => auditThemeContrast(draftChannels, 'dark'),
    [draftChannels],
  );
  const activeAudit = previewMode === 'dark' ? darkAudit : lightAudit;

  const handleSelectPreset = useCallback(
    (presetId: PresetId) => {
      const preset = getPresetById(presetId);
      updateDraft((base) => ({
        ...base,
        presetId: preset.id,
        channels: { ...preset.channels },
        hexInputs: { ...preset.channels },
        hexErrors: {},
      }));
      setStatusMessage(null);
    },
    [updateDraft],
  );

  const handlePickerChange = useCallback(
    (channel: BrandChannelKey, value: string) => {
      const normalized = normalizeHex(value);
      if (!normalized) {
        return;
      }
      updateDraft((base) => ({
        ...base,
        presetId: null,
        channels: { ...base.channels, [channel]: normalized },
        hexInputs: { ...base.hexInputs, [channel]: normalized },
        hexErrors: { ...base.hexErrors, [channel]: undefined },
      }));
      setStatusMessage(null);
    },
    [updateDraft],
  );

  const handleHexTextChange = useCallback(
    (channel: BrandChannelKey, rawValue: string) => {
      const normalized = normalizeHex(rawValue);
      if (!normalized) {
        updateDraft((base) => ({
          ...base,
          hexInputs: { ...base.hexInputs, [channel]: rawValue },
          hexErrors: {
            ...base.hexErrors,
            [channel]: `Enter a valid 6-digit HEX code (for example ${getPresetById('study-classic').channels.primary}).`,
          },
        }));
        return;
      }

      updateDraft((base) => ({
        ...base,
        presetId: null,
        channels: { ...base.channels, [channel]: normalized },
        hexInputs: { ...base.hexInputs, [channel]: rawValue },
        hexErrors: { ...base.hexErrors, [channel]: undefined },
      }));
      setStatusMessage(null);
    },
    [updateDraft],
  );

  const handleApplySuggestion = useCallback(
    (channel: BrandChannelKey, suggestedHex: string) => {
      updateDraft((base) => ({
        ...base,
        presetId: null,
        channels: { ...base.channels, [channel]: suggestedHex },
        hexInputs: { ...base.hexInputs, [channel]: suggestedHex },
        hexErrors: { ...base.hexErrors, [channel]: undefined },
      }));
      setStatusMessage({
        kind: 'success',
        text: `Updated ${channel} channel to accessible suggestion ${suggestedHex} in draft.`,
      });
    },
    [updateDraft],
  );

  const handleApplyDraft = useCallback(() => {
    if (hasHexInputErrors) {
      setStatusMessage({
        kind: 'error',
        text: 'Fix invalid HEX values before applying the theme.',
      });
      return;
    }

    applyCustomTheme(draftChannels, draftMode, draftPresetId);
    setDraft(null);
    setPreviewModeOverride(null);
    setStatusMessage({
      kind: 'success',
      text: 'Theme applied and saved to local preference storage.',
    });
  }, [
    applyCustomTheme,
    draftChannels,
    draftMode,
    draftPresetId,
    hasHexInputErrors,
  ]);

  const handleDiscardDraft = useCallback(() => {
    setDraft(null);
    setPreviewModeOverride(null);
    setStatusMessage({
      kind: 'success',
      text: 'Draft discarded. Restored active saved theme.',
    });
  }, []);

  const handleReset = useCallback(() => {
    resetToDefault();
    setDraft(null);
    setPreviewModeOverride(null);
    setStatusMessage({
      kind: 'success',
      text: 'Restored default Study Classic preset (System mode).',
    });
  }, [resetToDefault]);

  const handleExportJson = useCallback(() => {
    const json = exportThemeJson({
      schemaVersion: 1,
      mode: draftMode,
      presetId: draftPresetId,
      channels: draftChannels,
      updatedAt: new Date().toISOString(),
    });

    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = THEME_EXPORT_FILENAME;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);

    setStatusMessage({
      kind: 'success',
      text: `Exported ${THEME_EXPORT_FILENAME} (ADR-0005 schemaVersion 1).`,
    });
  }, [draftChannels, draftMode, draftPresetId]);

  const loadImportedPayload = useCallback((rawText: string) => {
    const result = importThemeJson(rawText);
    if (!result.ok) {
      setStatusMessage({ kind: 'error', text: result.error });
      return;
    }

    setDraft({
      mode: result.preference.mode,
      presetId: result.preference.presetId,
      channels: result.preference.channels,
      hexInputs: result.preference.channels,
      hexErrors: {},
    });
    if (result.preference.mode !== 'system') {
      setPreviewModeOverride(result.preference.mode);
    }
    setImportOpen(false);
    setImportText('');
    setStatusMessage({
      kind: 'success',
      text: 'Imported theme JSON into draft preview. Review WCAG checks and click Apply Theme to save.',
    });
  }, []);

  const handleFileImport = useCallback(
    async (event: ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      if (!file) {
        return;
      }
      const text = await file.text();
      loadImportedPayload(text);
      event.target.value = '';
    },
    [loadImportedPayload],
  );

  return (
    <div className="space-y-6">
      {/* Mode & Draft Action Toolbar */}
      <section
        aria-labelledby="editor-controls-heading"
        className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)] sm:p-6"
      >
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2
              id="editor-controls-heading"
              className="text-base font-semibold tracking-tight text-[var(--color-text)]"
            >
              Mode, Draft &amp; Persistence Controls
            </h2>
            <p className="mt-1 text-xs text-[var(--color-text-muted)]">
              {hasUnsavedDraft
                ? 'Unsaved draft active — preview changes below, then click Apply Theme.'
                : 'Draft matches your saved theme preference.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div
              role="group"
              aria-label="Draft theme mode"
              className="inline-flex rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-1"
            >
              {MODE_OPTIONS.map((option) => {
                const Icon = option.icon;
                const active = draftMode === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => {
                      updateDraft((base) => ({
                        ...base,
                        mode: option.value,
                      }));
                      if (option.value !== 'system') {
                        setPreviewModeOverride(option.value);
                      } else {
                        setPreviewModeOverride(null);
                      }
                    }}
                    aria-pressed={active}
                    className={cn(
                      'inline-flex min-h-10 items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors',
                      active
                        ? 'bg-[var(--color-brand-primary)] text-[var(--color-brand-primary-fg)]'
                        : 'text-[var(--color-text-muted)] hover:text-[var(--color-text)]',
                    )}
                  >
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{option.label}</span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={handleApplyDraft}
              disabled={!hasUnsavedDraft || hasHexInputErrors}
              className="inline-flex min-h-11 items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold whitespace-nowrap transition-opacity disabled:cursor-not-allowed disabled:opacity-50"
              style={{
                backgroundColor: 'var(--color-brand-primary)',
                color: 'var(--color-brand-primary-fg)',
              }}
            >
              <Check className="h-4 w-4" aria-hidden="true" />
              <span>Apply Theme</span>
            </button>

            {hasUnsavedDraft ? (
              <button
                type="button"
                onClick={handleDiscardDraft}
                className="inline-flex min-h-11 items-center rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-2 text-sm font-medium whitespace-nowrap text-[var(--color-text)] hover:bg-[var(--color-surface-raised)]"
              >
                Discard Draft
              </button>
            ) : null}

            <button
              type="button"
              onClick={handleReset}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-2 text-sm font-medium whitespace-nowrap text-[var(--color-text)] hover:bg-[var(--color-surface-raised)]"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              <span>Reset Default</span>
            </button>

            <button
              type="button"
              onClick={handleExportJson}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-2 text-sm font-medium whitespace-nowrap text-[var(--color-text)] hover:bg-[var(--color-surface-raised)]"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>Export JSON</span>
            </button>

            <button
              type="button"
              onClick={() => setImportOpen((prev) => !prev)}
              aria-expanded={importOpen}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-2 text-sm font-medium whitespace-nowrap text-[var(--color-text)] hover:bg-[var(--color-surface-raised)]"
            >
              <Upload className="h-4 w-4" aria-hidden="true" />
              <span>Import JSON</span>
            </button>
          </div>
        </div>

        {/* Live Feedback Banner */}
        <div aria-live="polite" className="mt-4">
          {statusMessage ? (
            <div
              className="flex items-start gap-2 rounded-lg border px-3.5 py-2.5 text-sm"
              style={{
                borderColor: 'var(--color-border)',
                backgroundColor:
                  statusMessage.kind === 'error'
                    ? 'var(--color-danger-subtle)'
                    : 'var(--color-success-subtle)',
                color:
                  statusMessage.kind === 'error'
                    ? 'var(--color-danger-ink)'
                    : 'var(--color-success-ink)',
              }}
            >
              {statusMessage.kind === 'error' ? (
                <AlertTriangle
                  className="mt-0.5 h-4 w-4 shrink-0"
                  aria-hidden="true"
                />
              ) : (
                <CheckCircle2
                  className="mt-0.5 h-4 w-4 shrink-0"
                  aria-hidden="true"
                />
              )}
              <span>{statusMessage.text}</span>
            </div>
          ) : null}
        </div>

        {/* Collapsible JSON Import Drawer (ADR-0005) */}
        {importOpen ? (
          <div className="mt-4 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-raised)] p-4">
            <h3 className="text-sm font-semibold text-[var(--color-text)]">
              Import Theme JSON (Schema v1)
            </h3>
            <p className="mt-1 text-xs text-[var(--color-text-muted)]">
              Validates schemaVersion 1, allowed modes, and strict 6-digit
              #RRGGBB HEX colors into a draft preview.
            </p>

            <div className="mt-3 flex flex-wrap items-center gap-3">
              <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-2 text-xs font-medium text-[var(--color-text)] hover:bg-[var(--color-bg)]">
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Choose .json file</span>
                <input
                  type="file"
                  accept="application/json,.json"
                  onChange={handleFileImport}
                  className="sr-only"
                />
              </label>
            </div>

            <div className="mt-3">
              <label
                htmlFor="theme-import-textarea"
                className="block text-xs font-medium text-[var(--color-text)]"
              >
                Or paste theme JSON
              </label>
              <textarea
                id="theme-import-textarea"
                rows={4}
                value={importText}
                onChange={(e) => setImportText(e.target.value)}
                placeholder={JSON.stringify({
                  schemaVersion: 1,
                  mode: 'light',
                  presetId: 'ocean',
                  channels: getPresetById('ocean').channels,
                })}
                className="mt-1.5 w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-2.5 font-mono text-xs text-[var(--color-text)]"
              />
              <div className="mt-2.5 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => loadImportedPayload(importText)}
                  className="min-h-10 rounded-lg px-3.5 py-2 text-xs font-semibold whitespace-nowrap"
                  style={{
                    backgroundColor: 'var(--color-brand-primary)',
                    color: 'var(--color-brand-primary-fg)',
                  }}
                >
                  Load into Draft
                </button>
                <button
                  type="button"
                  onClick={() => setImportOpen(false)}
                  className="min-h-10 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-2 text-xs font-medium whitespace-nowrap text-[var(--color-text)]"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        ) : null}
      </section>

      {/* Curated Preset Gallery */}
      <section
        aria-labelledby="presets-heading"
        className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)] sm:p-6"
      >
        <h2
          id="presets-heading"
          className="text-base font-semibold tracking-tight text-[var(--color-text)]"
        >
          Curated Presets (6 WCAG 2.2 AA Palettes)
        </h2>
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {presets.map((preset) => {
            const isSelected = draftPresetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => handleSelectPreset(preset.id)}
                aria-pressed={isSelected}
                className={cn(
                  'flex min-h-14 flex-col justify-between gap-3 rounded-lg border p-4 text-left transition-colors',
                  isSelected
                    ? 'border-[var(--color-brand-primary-ink)] bg-[var(--color-brand-primary-subtle)]'
                    : 'border-[var(--color-border)] bg-[var(--color-surface)] hover:bg-[var(--color-surface-raised)]',
                )}
              >
                <div className="flex w-full items-start justify-between gap-2">
                  <div>
                    <span className="block text-sm font-semibold text-[var(--color-text)]">
                      {preset.name}
                    </span>
                    <span className="mt-1 block text-xs text-[var(--color-text-muted)]">
                      {preset.description}
                    </span>
                  </div>
                  <div
                    className="flex shrink-0 items-center gap-1"
                    aria-hidden="true"
                  >
                    <span
                      className="h-4 w-4 rounded border border-black/15"
                      style={{ backgroundColor: preset.channels.primary }}
                    />
                    <span
                      className="h-4 w-4 rounded border border-black/15"
                      style={{ backgroundColor: preset.channels.secondary }}
                    />
                    <span
                      className="h-4 w-4 rounded border border-black/15"
                      style={{ backgroundColor: preset.channels.accent }}
                    />
                  </div>
                </div>
                <span className="text-[11px] font-medium text-[var(--color-text-muted)] tabular-nums">
                  {preset.channels.primary} · {preset.channels.secondary} ·{' '}
                  {preset.channels.accent}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Three Brand Channel Pickers + Real-Time WCAG 2.2 AA Report */}
      <section
        aria-labelledby="channel-pickers-heading"
        className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-sm)] sm:p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2
              id="channel-pickers-heading"
              className="text-base font-semibold tracking-tight text-[var(--color-text)]"
            >
              Three Primary Colour Pickers &amp; WCAG 2.2 AA Contrast Report
            </h2>
            <p className="mt-1 text-xs text-[var(--color-text-muted)]">
              Checking contrast against{' '}
              <span className="font-semibold text-[var(--color-text)]">
                {previewMode}
              </span>{' '}
              surfaces ({activeAudit.surfaceHex}) and automatically selecting
              accessible on-brand foregrounds.
            </p>
          </div>
          <div className="text-xs font-medium tabular-nums">
            {lightAudit.allUiChecksPass && darkAudit.allUiChecksPass ? (
              <span
                className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5"
                style={{
                  backgroundColor: 'var(--color-success-subtle)',
                  color: 'var(--color-success-ink)',
                }}
              >
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Passes Light &amp; Dark AA UI Checks</span>
              </span>
            ) : (
              <span
                className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5"
                style={{
                  backgroundColor: 'var(--color-warning-subtle)',
                  color: 'var(--color-warning-ink)',
                }}
              >
                <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Contrast Warning in Current Draft</span>
              </span>
            )}
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-3">
          {CHANNEL_META.map((meta) => {
            const hexValue = draftChannels[meta.key];
            const rgb = hexToRgb(hexValue);
            const hsl = rgbToHsl(rgb);
            const report = activeAudit.channels[meta.key];
            const inputError = hexErrors[meta.key];
            const hexInputId = `channel-hex-${meta.key}`;
            const pickerInputId = `channel-picker-${meta.key}`;
            const errorId = `channel-error-${meta.key}`;

            return (
              <div
                key={meta.key}
                className="flex flex-col justify-between rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] p-4"
              >
                <div>
                  <h3 className="text-sm font-semibold text-[var(--color-text)]">
                    {meta.label}
                  </h3>
                  <p className="mt-1 text-xs text-[var(--color-text-muted)]">
                    {meta.roleDescription}
                  </p>

                  <div className="mt-3.5 flex items-center gap-3">
                    <label htmlFor={pickerInputId} className="sr-only">
                      {meta.label} visual colour picker
                    </label>
                    <input
                      id={pickerInputId}
                      type="color"
                      value={hexValue}
                      onChange={(e) =>
                        handlePickerChange(meta.key, e.target.value)
                      }
                      className="h-11 w-14 shrink-0 cursor-pointer rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-1"
                    />

                    <div className="min-w-0 flex-1">
                      <label
                        htmlFor={hexInputId}
                        className="block text-xs font-medium text-[var(--color-text-muted)]"
                      >
                        HEX Value
                      </label>
                      <input
                        id={hexInputId}
                        type="text"
                        inputMode="text"
                        maxLength={7}
                        value={hexInputs[meta.key]}
                        onChange={(e) =>
                          handleHexTextChange(meta.key, e.target.value)
                        }
                        aria-invalid={Boolean(inputError)}
                        aria-describedby={inputError ? errorId : undefined}
                        className="mt-1 min-h-10 w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1.5 font-mono text-sm text-[var(--color-text)] uppercase tabular-nums"
                      />
                    </div>
                  </div>

                  {inputError ? (
                    <p
                      id={errorId}
                      className="mt-2 flex items-center gap-1.5 text-xs font-medium text-[var(--color-danger-ink)]"
                    >
                      <AlertTriangle
                        className="h-3.5 w-3.5 shrink-0"
                        aria-hidden="true"
                      />
                      <span>{inputError}</span>
                    </p>
                  ) : null}

                  <dl className="mt-3 space-y-1 text-xs text-[var(--color-text-muted)] tabular-nums">
                    <div className="flex justify-between gap-2">
                      <dt>RGB</dt>
                      <dd className="font-mono">{formatRgbString(rgb)}</dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt>HSL</dt>
                      <dd className="font-mono">{formatHslString(hsl)}</dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt>On-brand text ({report.onBrandForeground})</dt>
                      <dd className="font-mono">
                        {report.onBrandRatio.toFixed(2)}:1{' '}
                        {report.onBrandPassesAA ? 'AA Pass' : 'Fail'}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt>Vs {previewMode} surface</dt>
                      <dd className="font-mono">
                        {report.vsSurfaceRatio.toFixed(2)}:1{' '}
                        {report.vsSurfaceUiPassesAA ? 'UI Pass' : 'Low'}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt>Derived text ink ({report.derivedInkHex})</dt>
                      <dd className="font-mono">
                        {report.derivedInkRatio.toFixed(2)}:1 AA
                      </dd>
                    </div>
                  </dl>
                </div>

                {report.suggestedHex ? (
                  <div
                    className="mt-4 rounded-lg border p-3 text-xs"
                    style={{
                      borderColor: 'var(--color-border)',
                      backgroundColor: 'var(--color-warning-subtle)',
                      color: 'var(--color-warning-ink)',
                    }}
                  >
                    <p className="font-medium">
                      Contrast below WCAG AA target on {previewMode} surfaces.
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        handleApplySuggestion(meta.key, report.suggestedHex!)
                      }
                      className="mt-2 inline-flex min-h-10 items-center gap-1.5 rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1.5 font-semibold text-[var(--color-text)] hover:bg-[var(--color-surface-raised)]"
                    >
                      <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Use {report.suggestedHex}</span>
                    </button>
                  </div>
                ) : (
                  <div
                    className="mt-4 flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium"
                    style={{
                      backgroundColor: 'var(--color-success-subtle)',
                      color: 'var(--color-success-ink)',
                    }}
                  >
                    <CheckCircle2
                      className="h-3.5 w-3.5 shrink-0"
                      aria-hidden="true"
                    />
                    <span>WCAG 2.2 AA contrast verified ({previewMode})</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Live Preview Canvas */}
      <ThemePreviewCanvas
        channels={draftChannels}
        previewMode={previewMode}
        onPreviewModeChange={setPreviewModeOverride}
      />
    </div>
  );
}
