import { useEffect, useRef, useState, MouseEvent } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Pause,
  Play,
  RotateCcw,
} from 'lucide-react';
import {
  FCFSScheduleResult,
  PROCESS_PALETTES,
  TimelineSegment,
} from '../utils/fcfs';
import { GanttLayoutMetrics, renderGanttChart } from '../utils/ganttCanvas';

interface GanttChartCanvasProps {
  result: FCFSScheduleResult;
  playheadTime: number;
  isPlaying: boolean;
  speedMs: number;
  selectedProcessId: string | null;
  onSelectProcess: (id: string | null) => void;
  onTimeChange: (t: number) => void;
  onTogglePlay: () => void;
  onStepBack: () => void;
  onStepForward: () => void;
  onResetTime: () => void;
  onSpeedChange: (ms: number) => void;
  onExportPng: () => void;
}

const SPEED_OPTIONS = [
  { label: '0.5×', ms: 1400 },
  { label: '1×', ms: 750 },
  { label: '2×', ms: 380 },
];

export function GanttChartCanvas({
  result,
  playheadTime,
  isPlaying,
  speedMs,
  selectedProcessId,
  onSelectProcess,
  onTimeChange,
  onTogglePlay,
  onStepBack,
  onStepForward,
  onResetTime,
  onSpeedChange,
  onExportPng,
}: GanttChartCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const layoutRef = useRef<GanttLayoutMetrics | null>(null);

  const [canvasWidth, setCanvasWidth] = useState(760);
  const [hoveredSegment, setHoveredSegment] = useState<TimelineSegment | null>(null);
  const [tooltipPos, setTooltipPos] = useState({ x: 0, y: 0 });

  // Measure container width responsively
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const updateWidth = () => {
      const next = Math.max(300, Math.floor(el.clientWidth));
      setCanvasWidth(next);
    };

    updateWidth();
    const ro = new ResizeObserver(updateWidth);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Re-render crisp high-DPI canvas whenever data or interaction state changes
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const dpr = Math.max(1, Math.min(2, window.devicePixelRatio || 1));
    const logicalHeight = 218;

    canvas.width = canvasWidth * dpr;
    canvas.height = logicalHeight * dpr;
    canvas.style.width = `${canvasWidth}px`;
    canvas.style.height = `${logicalHeight}px`;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    layoutRef.current = renderGanttChart(ctx, {
      result,
      logicalWidth: canvasWidth,
      playheadTime,
      hoveredSegmentId: hoveredSegment?.id ?? null,
      selectedProcessId,
      forExport: false,
    });
  }, [result, canvasWidth, playheadTime, hoveredSegment, selectedProcessId]);

  const findSegmentAt = (e: MouseEvent<HTMLCanvasElement>): TimelineSegment | null => {
    const canvas = canvasRef.current;
    const layout = layoutRef.current;
    if (!canvas || !layout) return null;

    const rect = canvas.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;

    const hit = layout.segmentRects.find(
      (r) => mx >= r.x && mx <= r.x + r.w && my >= r.y && my <= r.y + r.h
    );
    return hit?.segment ?? null;
  };

  const handleMouseMove = (e: MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const hit = findSegmentAt(e);
    setHoveredSegment(hit);
    if (hit) {
      setTooltipPos({
        x: Math.min(rect.width - 180, Math.max(8, e.clientX - rect.left + 12)),
        y: Math.max(8, e.clientY - rect.top - 52),
      });
    }
  };

  const handleMouseLeave = () => {
    setHoveredSegment(null);
  };

  const handleClick = (e: MouseEvent<HTMLCanvasElement>) => {
    const hit = findSegmentAt(e);
    if (!hit) {
      onSelectProcess(null);
      return;
    }
    if (hit.kind === 'process') {
      onSelectProcess(selectedProcessId === hit.id ? null : hit.id);
      onTimeChange(hit.startTime);
    } else {
      onTimeChange(hit.startTime);
    }
  };

  const hasData = result.timeline.length > 0;
  const hoveredProcess =
    hoveredSegment?.kind === 'process'
      ? result.processes.find((p) => p.id === hoveredSegment.id) ?? null
      : null;

  return (
    <section
      aria-labelledby="gantt-heading"
      className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
        <div>
          <h2
            id="gantt-heading"
            className="font-display text-lg font-semibold tracking-tight text-slate-900"
          >
            Gantt Chart Timeline
          </h2>
          <p className="mt-1 text-xs text-slate-600">
            Click any block to inspect its waiting interval and jump the CPU playhead.
          </p>
        </div>

        <button
          type="button"
          onClick={onExportPng}
          disabled={!hasData}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 whitespace-nowrap shrink-0 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-700"
        >
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Save Image</span>
        </button>
      </div>

      {/* Canvas wrapper */}
      <div ref={containerRef} className="relative mt-4 w-full">
        <canvas
          ref={canvasRef}
          data-testid="gantt-canvas"
          onMouseMove={handleMouseMove}
          onMouseLeave={handleMouseLeave}
          onClick={handleClick}
          className={`block w-full rounded-lg ${hoveredSegment ? 'cursor-pointer' : 'cursor-default'}`}
          role="img"
          aria-label={
            hasData
              ? `FCFS Gantt chart from time 0 to ${result.totalTime}. Execution order: ${result.processes
                  .map((p) => `${p.name} from ${p.startTime} to ${p.completionTime}`)
                  .join(', ')}.`
              : 'Empty FCFS Gantt chart awaiting valid process input.'
          }
        />

        {hoveredSegment && (
          <div
            className="pointer-events-none absolute z-10 w-[184px] rounded-lg border border-slate-200 bg-white px-3 py-2 shadow-sm"
            style={{ left: tooltipPos.x, top: tooltipPos.y }}
          >
            <div className="flex items-center justify-between gap-2 text-xs font-semibold text-slate-900">
              <span>{hoveredSegment.kind === 'idle' ? 'CPU Idle' : hoveredSegment.name}</span>
              <span className="font-mono text-[11px] font-medium text-slate-600 tabular-nums">
                {hoveredSegment.startTime}–{hoveredSegment.endTime}
              </span>
            </div>
            {hoveredProcess ? (
              <p className="mt-1 font-mono text-[11px] text-slate-600 tabular-nums">
                BT {hoveredProcess.burstTime} · WT {hoveredProcess.waitingTime} · TAT{' '}
                {hoveredProcess.turnaroundTime}
              </p>
            ) : (
              <p className="mt-1 text-[11px] text-slate-600">
                No process ready ({hoveredSegment.duration}u gap)
              </p>
            )}
          </div>
        )}
      </div>

      {/* Inline color legend */}
      {hasData && (
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-slate-100 pt-3 text-xs text-slate-600">
          {result.processes.map((proc) => {
            const palette = PROCESS_PALETTES[proc.colorIndex % PROCESS_PALETTES.length];
            const isSelected = selectedProcessId === proc.id;
            return (
              <button
                key={proc.id}
                type="button"
                onClick={() => onSelectProcess(isSelected ? null : proc.id)}
                className={`inline-flex items-center gap-1.5 rounded px-1.5 py-0.5 transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-sky-700 ${
                  isSelected ? 'bg-slate-100 font-semibold text-slate-900' : 'hover:bg-slate-50'
                }`}
              >
                <span
                  aria-hidden="true"
                  className="h-2.5 w-2.5 rounded-sm shrink-0"
                  style={{ backgroundColor: palette.bg }}
                />
                <span className="font-mono text-xs text-slate-800">{proc.name}</span>
                <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                  {proc.startTime}→{proc.completionTime}
                </span>
              </button>
            );
          })}
          {result.totalIdleTime > 0 && (
            <span className="inline-flex items-center gap-1.5 px-1.5 py-0.5 text-slate-600">
              <span
                aria-hidden="true"
                className="h-2.5 w-2.5 rounded-sm border border-slate-300 bg-slate-200 shrink-0"
              />
              <span className="font-mono text-xs">IDLE ({result.totalIdleTime}u)</span>
            </span>
          )}
        </div>
      )}

      {/* Playback controls & timeline scrubber */}
      {hasData && (
        <div className="mt-4 flex flex-col gap-3 rounded-lg bg-slate-50 p-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onResetTime}
              aria-label="Reset timeline to t=0"
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 transition-colors hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-sky-700"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={onStepBack}
              disabled={playheadTime <= 0}
              aria-label="Step back one time unit"
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-sky-700"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={onTogglePlay}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-sky-700 px-4 text-xs font-medium text-white whitespace-nowrap shrink-0 transition-colors hover:bg-sky-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-700"
            >
              {isPlaying ? (
                <>
                  <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Pause</span>
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{playheadTime >= result.totalTime ? 'Replay' : 'Play'}</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onStepForward}
              disabled={playheadTime >= result.totalTime}
              aria-label="Step forward one time unit"
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-sky-700"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="flex flex-1 items-center gap-3 sm:px-3">
            <label
              htmlFor="timeline-scrubber"
              className="font-mono text-xs font-medium text-slate-700 tabular-nums whitespace-nowrap shrink-0"
            >
              t = {playheadTime} / {result.totalTime}
            </label>
            <input
              id="timeline-scrubber"
              type="range"
              min={0}
              max={result.totalTime}
              step={1}
              value={playheadTime}
              onChange={(e) => onTimeChange(Number(e.target.value))}
              className="timeline-scrubber w-full"
              aria-label="Timeline playhead position"
            />
          </div>

          <div
            className="flex items-center gap-1 rounded-lg bg-slate-200/70 p-1 self-start sm:self-auto"
            role="group"
            aria-label="Playback speed"
          >
            {SPEED_OPTIONS.map((opt) => (
              <button
                key={opt.ms}
                type="button"
                onClick={() => onSpeedChange(opt.ms)}
                className={`min-h-[30px] rounded-md px-2.5 text-xs font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-sky-700 ${
                  speedMs === opt.ms
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
