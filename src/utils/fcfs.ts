/**
 * Pure First-Come, First-Served (FCFS) CPU Scheduling Engine.
 * Zero DOM/UI dependencies so logic can be thoroughly unit-tested with node:test.
 */

export const MIN_PROCESSES = 3;
export const MAX_PROCESSES = 5;

export interface ProcessPalette {
  bg: string;
  bgSoft: string;
  border: string;
  text: string;
  label: string;
}

export const PROCESS_PALETTES: ProcessPalette[] = [
  { bg: '#0284C7', bgSoft: '#E0F2FE', border: '#0369A1', text: '#FFFFFF', label: 'Azure' },
  { bg: '#059669', bgSoft: '#D1FAE5', border: '#047857', text: '#FFFFFF', label: 'Emerald' },
  { bg: '#D97706', bgSoft: '#FEF3C7', border: '#B45309', text: '#FFFFFF', label: 'Amber' },
  { bg: '#7C3AED', bgSoft: '#EDE9FE', border: '#6D28D9', text: '#FFFFFF', label: 'Violet' },
  { bg: '#E11D48', bgSoft: '#FFE4E6', border: '#BE123C', text: '#FFFFFF', label: 'Rose' },
];

export interface ProcessDraft {
  id: string;
  name: string;
  arrivalTime: string;
  burstTime: string;
}

export interface ProcessSpec {
  id: string;
  name: string;
  arrivalTime: number;
  burstTime: number;
  colorIndex: number;
  inputOrder: number;
}

export interface ScheduledProcess extends ProcessSpec {
  executionOrder: number;
  startTime: number;
  completionTime: number;
  turnaroundTime: number;
  waitingTime: number;
  responseTime: number;
}

export interface TimelineSegment {
  kind: 'process' | 'idle';
  id: string;
  name: string;
  startTime: number;
  endTime: number;
  duration: number;
  colorIndex: number; // -1 for idle
}

export interface FCFSScheduleResult {
  processes: ScheduledProcess[]; // Ordered by execution sequence (FCFS order)
  timeline: TimelineSegment[]; // Full contiguous timeline including idle blocks
  totalTime: number;
  totalBurstTime: number;
  totalIdleTime: number;
  averageWaitingTime: number;
  averageTurnaroundTime: number;
  averageResponseTime: number;
  cpuUtilization: number; // 0 to 100
  throughput: number; // processes per unit time
}

export interface RowValidationError {
  name?: string;
  arrivalTime?: string;
  burstTime?: string;
}

export interface ValidationResult {
  valid: boolean;
  globalError?: string;
  rowErrors: Record<string, RowValidationError>;
  parsed: ProcessSpec[];
}

export interface SimulationSnapshot {
  time: number;
  running: ScheduledProcess | null;
  isIdle: boolean;
  readyQueue: ScheduledProcess[]; // Processes that arrived <= time and not yet started
  completed: ScheduledProcess[]; // Processes with completionTime <= time
  notArrived: ScheduledProcess[]; // Processes with arrivalTime > time
  runningElapsed: number;
  runningRemaining: number;
  note: string;
}

export interface PresetScenario {
  id: string;
  label: string;
  summary: string;
  processes: Omit<ProcessDraft, 'id'>[];
}

export const PRESET_SCENARIOS: PresetScenario[] = [
  {
    id: 'classic',
    label: 'Classic Textbook',
    summary: 'Four processes with staggered arrivals and clean overlap.',
    processes: [
      { name: 'P1', arrivalTime: '0', burstTime: '5' },
      { name: 'P2', arrivalTime: '1', burstTime: '3' },
      { name: 'P3', arrivalTime: '2', burstTime: '8' },
      { name: 'P4', arrivalTime: '3', burstTime: '6' },
    ],
  },
  {
    id: 'convoy',
    label: 'Convoy Effect',
    summary: 'A long CPU-bound job arrives first and stalls three short jobs.',
    processes: [
      { name: 'P1', arrivalTime: '0', burstTime: '14' },
      { name: 'P2', arrivalTime: '1', burstTime: '2' },
      { name: 'P3', arrivalTime: '2', burstTime: '1' },
      { name: 'P4', arrivalTime: '3', burstTime: '2' },
    ],
  },
  {
    id: 'idle-gap',
    label: 'CPU Idle Gap',
    summary: 'Late arrivals leave the CPU idle between execution bursts.',
    processes: [
      { name: 'P1', arrivalTime: '0', burstTime: '3' },
      { name: 'P2', arrivalTime: '6', burstTime: '4' },
      { name: 'P3', arrivalTime: '13', burstTime: '5' },
    ],
  },
  {
    id: 'tie-break',
    label: 'Same Arrival Time',
    summary: 'All processes arrive together; FCFS follows input order.',
    processes: [
      { name: 'JobA', arrivalTime: '0', burstTime: '6' },
      { name: 'JobB', arrivalTime: '0', burstTime: '4' },
      { name: 'JobC', arrivalTime: '0', burstTime: '2' },
      { name: 'JobD', arrivalTime: '0', burstTime: '5' },
    ],
  },
];

export function createDraftsFromPreset(preset: PresetScenario): ProcessDraft[] {
  return preset.processes.map((p, index) => ({
    id: `proc-${preset.id}-${index + 1}`,
    name: p.name,
    arrivalTime: p.arrivalTime,
    burstTime: p.burstTime,
  }));
}

function parseNonNegativeInteger(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed || !/^\d+$/.test(trimmed)) {
    return null;
  }
  const value = Number.parseInt(trimmed, 10);
  if (!Number.isSafeInteger(value) || value < 0) {
    return null;
  }
  return value;
}

/**
 * Validates user-supplied 3–5 process rows strictly without silently substituting defaults.
 */
export function validateProcesses(drafts: ProcessDraft[]): ValidationResult {
  const rowErrors: Record<string, RowValidationError> = {};
  let globalError: string | undefined;

  if (drafts.length < MIN_PROCESSES) {
    globalError = `Enter at least ${MIN_PROCESSES} processes to run the FCFS simulation.`;
  } else if (drafts.length > MAX_PROCESSES) {
    globalError = `A maximum of ${MAX_PROCESSES} processes is supported.`;
  }

  const seenNames = new Map<string, string>();
  const parsed: ProcessSpec[] = [];

  drafts.forEach((draft, index) => {
    const errors: RowValidationError = {};
    const cleanName = draft.name.trim();

    if (!cleanName) {
      errors.name = 'Required';
    } else if (cleanName.length > 10) {
      errors.name = 'Max 10 chars';
    } else {
      const key = cleanName.toLowerCase();
      if (seenNames.has(key)) {
        errors.name = 'Duplicate';
        const firstId = seenNames.get(key)!;
        rowErrors[firstId] = { ...rowErrors[firstId], name: 'Duplicate' };
      } else {
        seenNames.set(key, draft.id);
      }
    }

    const arrival = parseNonNegativeInteger(draft.arrivalTime);
    if (arrival === null) {
      errors.arrivalTime = 'Integer ≥ 0';
    } else if (arrival > 99) {
      errors.arrivalTime = 'Max 99';
    }

    const burst = parseNonNegativeInteger(draft.burstTime);
    if (burst === null || burst < 1) {
      errors.burstTime = 'Integer ≥ 1';
    } else if (burst > 40) {
      errors.burstTime = 'Max 40';
    }

    if (Object.keys(errors).length > 0) {
      rowErrors[draft.id] = { ...rowErrors[draft.id], ...errors };
    }

    if (
      cleanName &&
      cleanName.length <= 10 &&
      arrival !== null &&
      arrival <= 99 &&
      burst !== null &&
      burst >= 1 &&
      burst <= 40
    ) {
      parsed.push({
        id: draft.id,
        name: cleanName,
        arrivalTime: arrival,
        burstTime: burst,
        colorIndex: index % PROCESS_PALETTES.length,
        inputOrder: index,
      });
    }
  });

  const hasRowErrors = Object.keys(rowErrors).length > 0;
  const valid = !globalError && !hasRowErrors && parsed.length === drafts.length;

  return { valid, globalError, rowErrors, parsed: valid ? parsed : [] };
}

/**
 * Computes the complete FCFS schedule, idle intervals, and aggregate OS metrics.
 * Tie-breaker: earlier arrivalTime first; equal arrivalTime preserves input order.
 */
export function computeFCFS(specs: ProcessSpec[]): FCFSScheduleResult {
  if (specs.length === 0) {
    return {
      processes: [],
      timeline: [],
      totalTime: 0,
      totalBurstTime: 0,
      totalIdleTime: 0,
      averageWaitingTime: 0,
      averageTurnaroundTime: 0,
      averageResponseTime: 0,
      cpuUtilization: 0,
      throughput: 0,
    };
  }

  const ordered = [...specs].sort((a, b) => {
    if (a.arrivalTime !== b.arrivalTime) {
      return a.arrivalTime - b.arrivalTime;
    }
    return a.inputOrder - b.inputOrder;
  });

  const timeline: TimelineSegment[] = [];
  const scheduled: ScheduledProcess[] = [];

  let currentTime = 0;
  let totalBurstTime = 0;
  let totalIdleTime = 0;

  ordered.forEach((proc, idx) => {
    if (currentTime < proc.arrivalTime) {
      const idleDuration = proc.arrivalTime - currentTime;
      timeline.push({
        kind: 'idle',
        id: `idle-${currentTime}-${proc.arrivalTime}`,
        name: 'IDLE',
        startTime: currentTime,
        endTime: proc.arrivalTime,
        duration: idleDuration,
        colorIndex: -1,
      });
      totalIdleTime += idleDuration;
      currentTime = proc.arrivalTime;
    }

    const startTime = currentTime;
    const completionTime = startTime + proc.burstTime;
    const turnaroundTime = completionTime - proc.arrivalTime;
    const waitingTime = turnaroundTime - proc.burstTime;
    const responseTime = startTime - proc.arrivalTime;

    timeline.push({
      kind: 'process',
      id: proc.id,
      name: proc.name,
      startTime,
      endTime: completionTime,
      duration: proc.burstTime,
      colorIndex: proc.colorIndex,
    });

    scheduled.push({
      ...proc,
      executionOrder: idx + 1,
      startTime,
      completionTime,
      turnaroundTime,
      waitingTime,
      responseTime,
    });

    totalBurstTime += proc.burstTime;
    currentTime = completionTime;
  });

  const n = scheduled.length;
  const totalTime = currentTime;
  const sumWT = scheduled.reduce((acc, p) => acc + p.waitingTime, 0);
  const sumTAT = scheduled.reduce((acc, p) => acc + p.turnaroundTime, 0);
  const sumRT = scheduled.reduce((acc, p) => acc + p.responseTime, 0);

  return {
    processes: scheduled,
    timeline,
    totalTime,
    totalBurstTime,
    totalIdleTime,
    averageWaitingTime: sumWT / n,
    averageTurnaroundTime: sumTAT / n,
    averageResponseTime: sumRT / n,
    cpuUtilization: totalTime > 0 ? (totalBurstTime / totalTime) * 100 : 0,
    throughput: totalTime > 0 ? n / totalTime : 0,
  };
}

/**
 * Returns the exact OS queue and CPU state at integer time t (0 <= t <= totalTime).
 * Convention:
 *   - A process with startTime <= t < completionTime is RUNNING on CPU.
 *   - A process with completionTime <= t is COMPLETED.
 *   - A process with arrivalTime <= t < startTime is WAITING in Ready Queue (FIFO order).
 *   - A process with arrivalTime > t has NOT YET ARRIVED.
 */
export function getSimulationSnapshot(
  result: FCFSScheduleResult,
  rawTime: number
): SimulationSnapshot {
  const time = Math.max(0, Math.min(result.totalTime, Math.floor(rawTime)));

  const running =
    result.processes.find((p) => p.startTime <= time && time < p.completionTime) ?? null;

  const completed = result.processes.filter((p) => p.completionTime <= time);
  const readyQueue = result.processes.filter(
    (p) => p.arrivalTime <= time && p.startTime > time
  );
  const notArrived = result.processes.filter((p) => p.arrivalTime > time);

  const isAllDone = result.processes.length > 0 && completed.length === result.processes.length;
  const isIdle = !running && !isAllDone;

  let runningElapsed = 0;
  let runningRemaining = 0;
  let note = '';

  if (running) {
    runningElapsed = time - running.startTime;
    runningRemaining = running.completionTime - time;
    if (runningElapsed === 0) {
      note = `Dispatched ${running.name} (waited ${running.waitingTime} unit${running.waitingTime === 1 ? '' : 's'}) for a ${running.burstTime}-unit burst.`;
    } else {
      note = `${running.name} is executing on CPU (${runningElapsed}/${running.burstTime} units done, completes at t=${running.completionTime}).`;
    }
  } else if (isAllDone) {
    note = `All ${completed.length} processes completed at t=${result.totalTime}. Average waiting time is ${formatNumber(result.averageWaitingTime)}.`;
  } else if (isIdle) {
    const nextProc = notArrived[0];
    note = nextProc
      ? `CPU is idle at t=${time}. Ready queue is empty until ${nextProc.name} arrives at t=${nextProc.arrivalTime}.`
      : `CPU is idle at t=${time}.`;
  }

  return {
    time,
    running,
    isIdle,
    readyQueue,
    completed,
    notArrived,
    runningElapsed,
    runningRemaining,
    note,
  };
}

export function formatNumber(value: number): string {
  if (Number.isInteger(value)) {
    return `${value}.00`;
  }
  return value.toFixed(2);
}

/**
 * Generates an authentic plain-text console printout of the FCFS run,
 * including input summary, ASCII Gantt chart, results table, and averages.
 */
export function formatConsoleOutput(result: FCFSScheduleResult): string {
  if (result.processes.length === 0) {
    return 'Fix validation errors above to generate the FCFS console report.';
  }

  const lines: string[] = [];
  lines.push('FCFS CPU SCHEDULING REPORT');
  lines.push('='.repeat(74));
  lines.push('');

  // Execution Order
  lines.push(
    `Execution Order : ${result.processes.map((p) => p.name).join(' -> ')}`
  );
  lines.push(
    `Total Timeline  : 0 to ${result.totalTime} time units (Burst: ${result.totalBurstTime}, Idle: ${result.totalIdleTime})`
  );
  lines.push('');

  // ASCII Gantt Chart
  lines.push('GANTT CHART');
  const blockWidths = result.timeline.map((seg) =>
    Math.max(seg.name.length + 2, Math.min(14, Math.max(5, seg.duration * 2)))
  );
  const topBorder = '+' + blockWidths.map((w) => '-'.repeat(w)).join('+') + '+';
  const midRow =
    '|' +
    result.timeline
      .map((seg, i) => {
        const w = blockWidths[i];
        const leftPad = Math.floor((w - seg.name.length) / 2);
        const rightPad = w - seg.name.length - leftPad;
        return ' '.repeat(leftPad) + seg.name + ' '.repeat(rightPad);
      })
      .join('|') +
    '|';

  let timeRow = String(result.timeline[0].startTime);
  result.timeline.forEach((seg, i) => {
    const label = String(seg.endTime);
    const spaces = Math.max(1, blockWidths[i] + 1 - label.length);
    timeRow += ' '.repeat(spaces) + label;
  });

  lines.push(topBorder);
  lines.push(midRow);
  lines.push(topBorder);
  lines.push(timeRow);
  lines.push('');

  // Results Table
  lines.push('PROCESS METRICS');
  const header =
    padRight('Process', 10) +
    padLeft('AT', 5) +
    padLeft('BT', 5) +
    padLeft('ST', 5) +
    padLeft('CT', 5) +
    padLeft('TAT', 6) +
    padLeft('WT', 6) +
    padLeft('RT', 6);
  lines.push(header);
  lines.push('-'.repeat(header.length));

  result.processes.forEach((p) => {
    lines.push(
      padRight(p.name, 10) +
        padLeft(String(p.arrivalTime), 5) +
        padLeft(String(p.burstTime), 5) +
        padLeft(String(p.startTime), 5) +
        padLeft(String(p.completionTime), 5) +
        padLeft(String(p.turnaroundTime), 6) +
        padLeft(String(p.waitingTime), 6) +
        padLeft(String(p.responseTime), 6)
    );
  });

  lines.push('-'.repeat(header.length));
  lines.push('');

  // Formulas breakdown
  lines.push('STEP-BY-STEP CALCULATIONS');
  result.processes.forEach((p) => {
    lines.push(
      `  ${padRight(p.name, 8)} TAT = CT - AT = ${p.completionTime} - ${p.arrivalTime} = ${p.turnaroundTime}   |   WT = TAT - BT = ${p.turnaroundTime} - ${p.burstTime} = ${p.waitingTime}`
    );
  });
  lines.push('');

  // Averages & Utilization
  lines.push('SUMMARY');
  lines.push(`  Average Waiting Time     : ${formatNumber(result.averageWaitingTime)} units`);
  lines.push(`  Average Turnaround Time  : ${formatNumber(result.averageTurnaroundTime)} units`);
  lines.push(`  Average Response Time    : ${formatNumber(result.averageResponseTime)} units`);
  lines.push(`  CPU Utilization          : ${result.cpuUtilization.toFixed(1)}%`);
  lines.push(`  Throughput               : ${result.throughput.toFixed(3)} proc/unit`);

  return lines.join('\n');
}

function padRight(text: string, width: number): string {
  return text.length >= width ? text : text + ' '.repeat(width - text.length);
}

function padLeft(text: string, width: number): string {
  return text.length >= width ? text : ' '.repeat(width - text.length) + text;
}
