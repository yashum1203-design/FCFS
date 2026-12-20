import { Plus, RotateCcw, Trash2 } from 'lucide-react';
import {
  MAX_PROCESSES,
  MIN_PROCESSES,
  PRESET_SCENARIOS,
  PROCESS_PALETTES,
  PresetScenario,
  ProcessDraft,
  ValidationResult,
} from '../utils/fcfs';

interface ProcessInputPanelProps {
  drafts: ProcessDraft[];
  activePresetId: string | null;
  validation: ValidationResult;
  onUpdateRow: (id: string, field: 'name' | 'arrivalTime' | 'burstTime', value: string) => void;
  onAddProcess: () => void;
  onRemoveProcess: (id: string) => void;
  onSelectPreset: (preset: PresetScenario) => void;
  onReset: () => void;
}

export function ProcessInputPanel({
  drafts,
  activePresetId,
  validation,
  onUpdateRow,
  onAddProcess,
  onRemoveProcess,
  onSelectPreset,
  onReset,
}: ProcessInputPanelProps) {
  const canAdd = drafts.length < MAX_PROCESSES;
  const canRemove = drafts.length > MIN_PROCESSES;
  const activePreset = PRESET_SCENARIOS.find((p) => p.id === activePresetId);

  return (
    <section
      aria-labelledby="process-input-heading"
      className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6"
    >
      <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
        <div>
          <h2
            id="process-input-heading"
            className="font-display text-lg font-semibold tracking-tight text-slate-900"
          >
            Process Queue Input
          </h2>
          <p className="mt-1 text-xs text-slate-600">
            Configure {MIN_PROCESSES} to {MAX_PROCESSES} processes with arrival and burst times.
          </p>
        </div>

        <button
          type="button"
          onClick={onReset}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 whitespace-nowrap shrink-0 transition-colors hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-700"
          aria-label="Reset processes to classic example"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Reset</span>
        </button>
      </div>

      {/* Presets segmented selector */}
      <div className="mt-4">
        <p className="text-xs font-medium text-slate-700">Example scenarios</p>
        <div
          className="mt-2 grid grid-cols-2 gap-1.5"
          role="group"
          aria-label="Example scheduling scenarios"
        >
          {PRESET_SCENARIOS.map((preset) => {
            const isActive = preset.id === activePresetId;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => onSelectPreset(preset)}
                className={`min-h-[40px] rounded-lg px-2.5 py-2 text-left text-xs font-medium transition-colors whitespace-nowrap truncate focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-sky-700 ${
                  isActive
                    ? 'bg-sky-700 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200 hover:text-slate-900'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
        {activePreset && (
          <p className="mt-2 text-xs leading-relaxed text-slate-600">{activePreset.summary}</p>
        )}
      </div>

      {validation.globalError && (
        <div
          role="alert"
          className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800"
        >
          {validation.globalError}
        </div>
      )}

      {/* Column headers */}
      <div className="mt-5 grid grid-cols-[20px_minmax(0,1.2fr)_minmax(0,0.9fr)_minmax(0,0.9fr)_36px] items-center gap-2 text-xs font-medium text-slate-600">
        <span aria-hidden="true" />
        <span>Name</span>
        <span>Arrival</span>
        <span>Burst</span>
        <span aria-hidden="true" />
      </div>

      {/* Editable process rows */}
      <div className="mt-2 space-y-2.5">
        {drafts.map((draft, index) => {
          const palette = PROCESS_PALETTES[index % PROCESS_PALETTES.length];
          const err = validation.rowErrors[draft.id];
          const rowLabel = draft.name.trim() || `Row ${index + 1}`;

          return (
            <div key={draft.id} className="space-y-1">
              <div className="grid grid-cols-[20px_minmax(0,1.2fr)_minmax(0,0.9fr)_minmax(0,0.9fr)_36px] items-center gap-2">
                <span
                  aria-hidden="true"
                  className="h-4 w-4 rounded"
                  style={{ backgroundColor: palette.bg }}
                  title={palette.label}
                />

                <input
                  type="text"
                  value={draft.name}
                  onChange={(e) => onUpdateRow(draft.id, 'name', e.target.value)}
                  maxLength={10}
                  aria-label={`Process name for row ${index + 1}`}
                  aria-invalid={Boolean(err?.name)}
                  placeholder={`P${index + 1}`}
                  className={`min-h-[40px] w-full rounded-lg border px-2.5 font-mono text-sm text-slate-900 tabular-nums transition-colors focus-visible:outline-2 focus-visible:outline-offset-0 ${
                    err?.name
                      ? 'border-rose-400 bg-rose-50/40 focus-visible:outline-rose-600'
                      : 'border-slate-300 bg-white focus-visible:border-sky-600 focus-visible:outline-sky-600'
                  }`}
                />

                <input
                  type="text"
                  inputMode="numeric"
                  value={draft.arrivalTime}
                  onChange={(e) => onUpdateRow(draft.id, 'arrivalTime', e.target.value)}
                  aria-label={`Arrival time for ${rowLabel}`}
                  aria-invalid={Boolean(err?.arrivalTime)}
                  placeholder="0"
                  className={`min-h-[40px] w-full rounded-lg border px-2.5 font-mono text-sm text-slate-900 tabular-nums transition-colors focus-visible:outline-2 focus-visible:outline-offset-0 ${
                    err?.arrivalTime
                      ? 'border-rose-400 bg-rose-50/40 focus-visible:outline-rose-600'
                      : 'border-slate-300 bg-white focus-visible:border-sky-600 focus-visible:outline-sky-600'
                  }`}
                />

                <input
                  type="text"
                  inputMode="numeric"
                  value={draft.burstTime}
                  onChange={(e) => onUpdateRow(draft.id, 'burstTime', e.target.value)}
                  aria-label={`Burst time for ${rowLabel}`}
                  aria-invalid={Boolean(err?.burstTime)}
                  placeholder="1"
                  className={`min-h-[40px] w-full rounded-lg border px-2.5 font-mono text-sm text-slate-900 tabular-nums transition-colors focus-visible:outline-2 focus-visible:outline-offset-0 ${
                    err?.burstTime
                      ? 'border-rose-400 bg-rose-50/40 focus-visible:outline-rose-600'
                      : 'border-slate-300 bg-white focus-visible:border-sky-600 focus-visible:outline-sky-600'
                  }`}
                />

                <button
                  type="button"
                  onClick={() => onRemoveProcess(draft.id)}
                  disabled={!canRemove}
                  aria-label={`Remove ${rowLabel}`}
                  className="inline-flex h-10 w-9 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-rose-50 hover:text-rose-700 disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:bg-transparent disabled:hover:text-slate-500 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-sky-700"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              {err && (
                <div
                  role="alert"
                  className="grid grid-cols-[20px_minmax(0,1.2fr)_minmax(0,0.9fr)_minmax(0,0.9fr)_36px] gap-2 text-[11px] font-medium text-rose-700"
                >
                  <span />
                  <span>{err.name ?? ''}</span>
                  <span>{err.arrivalTime ?? ''}</span>
                  <span>{err.burstTime ?? ''}</span>
                  <span />
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Add Process Action */}
      <div className="mt-4 flex items-center justify-between gap-3 border-t border-slate-100 pt-4">
        <button
          type="button"
          onClick={onAddProcess}
          disabled={!canAdd}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-800 whitespace-nowrap shrink-0 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-700"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Add Process</span>
        </button>

        <span className="font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap">
          {drafts.length} of {MAX_PROCESSES} slots
        </span>
      </div>

      {!validation.valid && (
        <p className="mt-3 text-xs leading-relaxed text-rose-700">
          Correct the highlighted inputs above to recompute the Gantt chart and waiting times.
        </p>
      )}
    </section>
  );
}
