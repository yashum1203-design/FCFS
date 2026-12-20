import { useEffect, useMemo, useState } from 'react';
import { Header } from './components/Header';
import { ProcessInputPanel } from './components/ProcessInputPanel';
import { GanttChartCanvas } from './components/GanttChartCanvas';
import { QueueSnapshotBar } from './components/QueueSnapshotBar';
import { ResultsTable } from './components/ResultsTable';
import { ConsoleOutputPanel } from './components/ConsoleOutputPanel';
import { FcfsGuideSection } from './components/FcfsGuideSection';
import {
  MAX_PROCESSES,
  MIN_PROCESSES,
  PRESET_SCENARIOS,
  PresetScenario,
  ProcessDraft,
  computeFCFS,
  createDraftsFromPreset,
  formatNumber,
  getSimulationSnapshot,
  validateProcesses,
} from './utils/fcfs';
import { exportGanttChartPngDataUrl } from './utils/ganttCanvas';

const STORAGE_KEY = 'fcfs-visualizer-drafts-v1';

function loadInitialDrafts(): { drafts: ProcessDraft[]; presetId: string | null } {
  if (typeof window === 'undefined') {
    return {
      drafts: createDraftsFromPreset(PRESET_SCENARIOS[0]),
      presetId: PRESET_SCENARIOS[0].id,
    };
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as ProcessDraft[];
      if (
        Array.isArray(parsed) &&
        parsed.length >= MIN_PROCESSES &&
        parsed.length <= MAX_PROCESSES &&
        parsed.every(
          (item) =>
            typeof item?.id === 'string' &&
            typeof item?.name === 'string' &&
            typeof item?.arrivalTime === 'string' &&
            typeof item?.burstTime === 'string'
        )
      ) {
        return { drafts: parsed, presetId: null };
      }
    }
  } catch {
    // Ignore storage read errors and fall back to default preset
  }
  return {
    drafts: createDraftsFromPreset(PRESET_SCENARIOS[0]),
    presetId: PRESET_SCENARIOS[0].id,
  };
}

export default function App() {
  const initial = useMemo(() => loadInitialDrafts(), []);
  const [drafts, setDrafts] = useState<ProcessDraft[]>(initial.drafts);
  const [activePresetId, setActivePresetId] = useState<string | null>(initial.presetId);
  const [selectedProcessId, setSelectedProcessId] = useState<string | null>(null);

  const [playheadTime, setPlayheadTime] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [speedMs, setSpeedMs] = useState<number>(750);
  const [notice, setNotice] = useState<string | null>(null);

  const validation = useMemo(() => validateProcesses(drafts), [drafts]);
  const result = useMemo(
    () => (validation.valid ? computeFCFS(validation.parsed) : computeFCFS([])),
    [validation]
  );

  // Persist user drafts in localStorage
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(drafts));
    } catch {
      // Ignore quota errors
    }
  }, [drafts]);

  // Clamp playhead and clear stale selection when schedule changes
  useEffect(() => {
    setPlayheadTime((prev) => Math.min(prev, result.totalTime));
    if (selectedProcessId && !result.processes.some((p) => p.id === selectedProcessId)) {
      setSelectedProcessId(null);
    }
    if (result.totalTime === 0) {
      setIsPlaying(false);
    }
  }, [result, selectedProcessId]);

  // Playback timer
  useEffect(() => {
    if (!isPlaying || result.totalTime === 0) return;

    const timer = window.setInterval(() => {
      setPlayheadTime((prev) => {
        if (prev >= result.totalTime) {
          setIsPlaying(false);
          return result.totalTime;
        }
        return prev + 1;
      });
    }, speedMs);

    return () => window.clearInterval(timer);
  }, [isPlaying, speedMs, result.totalTime]);

  const snapshot = useMemo(
    () => getSimulationSnapshot(result, playheadTime),
    [result, playheadTime]
  );

  const handleUpdateRow = (
    id: string,
    field: 'name' | 'arrivalTime' | 'burstTime',
    value: string
  ) => {
    setActivePresetId(null);
    setDrafts((prev) => prev.map((row) => (row.id === id ? { ...row, [field]: value } : row)));
  };

  const handleAddProcess = () => {
    if (drafts.length >= MAX_PROCESSES) return;
    setActivePresetId(null);
    const usedNames = new Set(drafts.map((d) => d.name.trim().toLowerCase()));
    let nextNum = drafts.length + 1;
    while (usedNames.has(`p${nextNum}`)) {
      nextNum += 1;
    }
    const lastArrival = drafts.reduce((max, d) => {
      const n = Number.parseInt(d.arrivalTime, 10);
      return Number.isFinite(n) && n > max ? n : max;
    }, 0);

    setDrafts((prev) => [
      ...prev,
      {
        id: `proc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: `P${nextNum}`,
        arrivalTime: String(Math.min(99, lastArrival + 1)),
        burstTime: '4',
      },
    ]);
  };

  const handleRemoveProcess = (id: string) => {
    if (drafts.length <= MIN_PROCESSES) return;
    setActivePresetId(null);
    setDrafts((prev) => prev.filter((row) => row.id !== id));
    if (selectedProcessId === id) {
      setSelectedProcessId(null);
    }
  };

  const handleSelectPreset = (preset: PresetScenario) => {
    setIsPlaying(false);
    setActivePresetId(preset.id);
    setDrafts(createDraftsFromPreset(preset));
    setSelectedProcessId(null);
    setPlayheadTime(0);
  };

  const handleReset = () => {
    handleSelectPreset(PRESET_SCENARIOS[0]);
  };

  const handleTogglePlay = () => {
    if (result.totalTime === 0) return;
    if (isPlaying) {
      setIsPlaying(false);
    } else {
      if (playheadTime >= result.totalTime) {
        setPlayheadTime(0);
      }
      setIsPlaying(true);
    }
  };

  const handleExportPng = () => {
    if (result.timeline.length === 0) return;
    const dataUrl = exportGanttChartPngDataUrl(result);
    if (!dataUrl) return;
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = 'fcfs-gantt-chart.png';
    link.click();
    setNotice('Saved fcfs-gantt-chart.png');
    window.setTimeout(() => setNotice(null), 2400);
  };

  const hasData = result.processes.length > 0;

  return (
    <div id="top" className="min-h-screen bg-[#F8FAFC] text-[#0F172A]">
      <Header canExport={hasData} onExportPng={handleExportPng} />

      <main className="mx-auto max-w-7xl px-4 pb-16 pt-8 sm:px-6 lg:px-8">
        {/* Focused Editorial Intro */}
        <section className="flex flex-col gap-6 border-b border-slate-200 pb-8 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <h1
              className="font-display text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl"
              style={{ textWrap: 'balance' }}
            >
              FCFS CPU Scheduling Visualizer
            </h1>
            <p className="mt-2.5 text-sm leading-relaxed text-slate-600 sm:text-base">
              Enter 3–5 processes with arrival and burst times to trace how a First-Come,
              First-Served queue executes jobs, calculates waiting and turnaround times, and renders
              an exportable image Gantt chart.
            </p>
          </div>

          {notice && (
            <p
              role="status"
              aria-live="polite"
              className="text-xs font-medium text-emerald-700 whitespace-nowrap"
            >
              {notice}
            </p>
          )}
        </section>

        {/* Full-Width Key Metrics Strip */}
        <section
          aria-label="Summary scheduling metrics"
          className="grid grid-cols-2 gap-x-6 gap-y-4 border-b border-slate-200 py-5 lg:grid-cols-4"
        >
          <div>
            <p className="text-xs font-medium text-slate-600">Avg Waiting Time</p>
            <p
              data-testid="metric-avg-wt"
              className="mt-1 font-mono text-2xl font-semibold text-sky-800 tabular-nums"
            >
              {hasData ? `${formatNumber(result.averageWaitingTime)}` : '—'}
              <span className="ml-1 text-xs font-normal text-slate-500">units</span>
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-slate-600">Avg Turnaround Time</p>
            <p
              data-testid="metric-avg-tat"
              className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums"
            >
              {hasData ? `${formatNumber(result.averageTurnaroundTime)}` : '—'}
              <span className="ml-1 text-xs font-normal text-slate-500">units</span>
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-slate-600">CPU Utilization</p>
            <p
              data-testid="metric-cpu-util"
              className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums"
            >
              {hasData ? `${result.cpuUtilization.toFixed(1)}%` : '—'}
              {hasData && result.totalIdleTime > 0 && (
                <span className="ml-2 text-xs font-normal text-slate-500">
                  {result.totalIdleTime}u idle
                </span>
              )}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-slate-600">Total Execution Span</p>
            <p
              data-testid="metric-total-time"
              className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums"
            >
              {hasData ? `${result.totalTime}` : '—'}
              <span className="ml-1 text-xs font-normal text-slate-500">units</span>
            </p>
            {hasData && (
              <p className="mt-0.5 font-mono text-[11px] text-slate-500 tabular-nums">
                {result.throughput.toFixed(3)} proc/unit
              </p>
            )}
          </div>
        </section>

        {/* Two-Zone Sandbox Layout: Interactive Stage (Left ~68%) + Control Deck (Right ~32%) */}
        <div
          id="visualizer"
          className="scroll-mt-20 mt-8 grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start"
        >
          <div className="space-y-6 lg:col-span-8">
            <GanttChartCanvas
              result={result}
              playheadTime={playheadTime}
              isPlaying={isPlaying}
              speedMs={speedMs}
              selectedProcessId={selectedProcessId}
              onSelectProcess={setSelectedProcessId}
              onTimeChange={(t) => {
                setIsPlaying(false);
                setPlayheadTime(t);
              }}
              onTogglePlay={handleTogglePlay}
              onStepBack={() => {
                setIsPlaying(false);
                setPlayheadTime((t) => Math.max(0, t - 1));
              }}
              onStepForward={() => {
                setIsPlaying(false);
                setPlayheadTime((t) => Math.min(result.totalTime, t + 1));
              }}
              onResetTime={() => {
                setIsPlaying(false);
                setPlayheadTime(0);
              }}
              onSpeedChange={setSpeedMs}
              onExportPng={handleExportPng}
            />

            {hasData && (
              <QueueSnapshotBar
                snapshot={snapshot}
                totalTime={result.totalTime}
                selectedProcessId={selectedProcessId}
                onSelectProcess={(id) =>
                  setSelectedProcessId((prev) => (prev === id ? null : id))
                }
              />
            )}

            <ResultsTable
              result={result}
              selectedProcessId={selectedProcessId}
              onSelectProcess={setSelectedProcessId}
            />
          </div>

          <aside className="lg:col-span-4 lg:sticky lg:top-24">
            <ProcessInputPanel
              drafts={drafts}
              activePresetId={activePresetId}
              validation={validation}
              onUpdateRow={handleUpdateRow}
              onAddProcess={handleAddProcess}
              onRemoveProcess={handleRemoveProcess}
              onSelectPreset={handleSelectPreset}
              onReset={handleReset}
            />
          </aside>
        </div>

        {/* Console Program Output */}
        <div className="mt-8">
          <ConsoleOutputPanel result={result} onExportPng={handleExportPng} />
        </div>

        {/* Educational Guide */}
        <div className="mt-12">
          <FcfsGuideSection />
        </div>
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-2 px-4 py-6 text-xs text-slate-500 sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <span>FCFS CPU Scheduling Visualizer</span>
          <span>First-Come, First-Served · Non-preemptive operating systems lab</span>
        </div>
      </footer>
    </div>
  );
}
