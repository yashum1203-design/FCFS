import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeFCFS,
  validateProcesses,
  getSimulationSnapshot,
  formatConsoleOutput,
  PRESET_SCENARIOS,
  createDraftsFromPreset,
} from './fcfs';

test('classic staggered arrivals calculate exact ST, CT, TAT, WT, and averages', () => {
  const result = computeFCFS([
    { id: '1', name: 'P1', arrivalTime: 0, burstTime: 5, colorIndex: 0, inputOrder: 0 },
    { id: '2', name: 'P2', arrivalTime: 1, burstTime: 3, colorIndex: 1, inputOrder: 1 },
    { id: '3', name: 'P3', arrivalTime: 2, burstTime: 8, colorIndex: 2, inputOrder: 2 },
    { id: '4', name: 'P4', arrivalTime: 3, burstTime: 6, colorIndex: 3, inputOrder: 3 },
  ]);

  assert.equal(result.totalTime, 22);
  assert.equal(result.totalIdleTime, 0);
  assert.equal(result.cpuUtilization, 100);

  // P1: ST=0, CT=5, TAT=5, WT=0
  assert.equal(result.processes[0].startTime, 0);
  assert.equal(result.processes[0].completionTime, 5);
  assert.equal(result.processes[0].turnaroundTime, 5);
  assert.equal(result.processes[0].waitingTime, 0);

  // P2: ST=5, CT=8, TAT=7, WT=4
  assert.equal(result.processes[1].startTime, 5);
  assert.equal(result.processes[1].completionTime, 8);
  assert.equal(result.processes[1].turnaroundTime, 7);
  assert.equal(result.processes[1].waitingTime, 4);

  // P3: ST=8, CT=16, TAT=14, WT=6
  assert.equal(result.processes[2].startTime, 8);
  assert.equal(result.processes[2].completionTime, 16);
  assert.equal(result.processes[2].turnaroundTime, 14);
  assert.equal(result.processes[2].waitingTime, 6);

  // P4: ST=16, CT=22, TAT=19, WT=13
  assert.equal(result.processes[3].startTime, 16);
  assert.equal(result.processes[3].completionTime, 22);
  assert.equal(result.processes[3].turnaroundTime, 19);
  assert.equal(result.processes[3].waitingTime, 13);

  // Avg WT = (0 + 4 + 6 + 13) / 4 = 5.75
  assert.equal(result.averageWaitingTime, 5.75);
  // Avg TAT = (5 + 7 + 14 + 19) / 4 = 11.25
  assert.equal(result.averageTurnaroundTime, 11.25);
});

test('inserts explicit CPU idle blocks when arrivals have gaps', () => {
  const result = computeFCFS([
    { id: '1', name: 'P1', arrivalTime: 0, burstTime: 3, colorIndex: 0, inputOrder: 0 },
    { id: '2', name: 'P2', arrivalTime: 6, burstTime: 4, colorIndex: 1, inputOrder: 1 },
    { id: '3', name: 'P3', arrivalTime: 13, burstTime: 5, colorIndex: 2, inputOrder: 2 },
  ]);

  assert.equal(result.totalTime, 18);
  assert.equal(result.totalBurstTime, 12);
  assert.equal(result.totalIdleTime, 6);
  assert.equal(result.cpuUtilization, (12 / 18) * 100);

  const idleSegments = result.timeline.filter((seg) => seg.kind === 'idle');
  assert.equal(idleSegments.length, 2);
  assert.deepEqual(
    idleSegments.map((s) => [s.startTime, s.endTime, s.duration]),
    [
      [3, 6, 3],
      [10, 13, 3],
    ]
  );

  // Every process started immediately upon arrival -> WT = 0
  assert.ok(result.processes.every((p) => p.waitingTime === 0));
});

test('handles leading idle time when first process arrives after t=0', () => {
  const result = computeFCFS([
    { id: '1', name: 'A', arrivalTime: 4, burstTime: 2, colorIndex: 0, inputOrder: 0 },
    { id: '2', name: 'B', arrivalTime: 6, burstTime: 3, colorIndex: 1, inputOrder: 1 },
    { id: '3', name: 'C', arrivalTime: 7, burstTime: 1, colorIndex: 2, inputOrder: 2 },
  ]);

  assert.equal(result.timeline[0].kind, 'idle');
  assert.equal(result.timeline[0].startTime, 0);
  assert.equal(result.timeline[0].endTime, 4);
  assert.equal(result.totalIdleTime, 4);
  assert.equal(result.totalTime, 10);
});

test('breaks ties on identical arrival times using original input order', () => {
  const result = computeFCFS([
    { id: '1', name: 'First', arrivalTime: 2, burstTime: 4, colorIndex: 0, inputOrder: 0 },
    { id: '2', name: 'Second', arrivalTime: 2, burstTime: 3, colorIndex: 1, inputOrder: 1 },
    { id: '3', name: 'Third', arrivalTime: 2, burstTime: 2, colorIndex: 2, inputOrder: 2 },
  ]);

  assert.deepEqual(
    result.processes.map((p) => p.name),
    ['First', 'Second', 'Third']
  );
  assert.equal(result.processes[0].waitingTime, 0);
  assert.equal(result.processes[1].waitingTime, 4);
  assert.equal(result.processes[2].waitingTime, 7);
});

test('sorts unsorted input rows by arrival time', () => {
  const result = computeFCFS([
    { id: '1', name: 'Late', arrivalTime: 5, burstTime: 2, colorIndex: 0, inputOrder: 0 },
    { id: '2', name: 'Early', arrivalTime: 0, burstTime: 3, colorIndex: 1, inputOrder: 1 },
    { id: '3', name: 'Middle', arrivalTime: 2, burstTime: 4, colorIndex: 2, inputOrder: 2 },
  ]);

  assert.deepEqual(
    result.processes.map((p) => p.name),
    ['Early', 'Middle', 'Late']
  );
  assert.equal(result.processes[0].startTime, 0);
  assert.equal(result.processes[1].startTime, 3);
  assert.equal(result.processes[2].startTime, 7);
});

test('validateProcesses enforces 3-5 count, uniqueness, and numeric bounds', () => {
  const tooFew = validateProcesses([
    { id: 'a', name: 'P1', arrivalTime: '0', burstTime: '4' },
    { id: 'b', name: 'P2', arrivalTime: '1', burstTime: '3' },
  ]);
  assert.equal(tooFew.valid, false);
  assert.match(tooFew.globalError ?? '', /at least 3/i);

  const dupAndInvalid = validateProcesses([
    { id: 'a', name: 'P1', arrivalTime: '0', burstTime: '4' },
    { id: 'b', name: 'p1', arrivalTime: '-2', burstTime: '0' },
    { id: 'c', name: '', arrivalTime: '1.5', burstTime: '3' },
  ]);
  assert.equal(dupAndInvalid.valid, false);
  assert.equal(dupAndInvalid.rowErrors.a?.name, 'Duplicate');
  assert.equal(dupAndInvalid.rowErrors.b?.name, 'Duplicate');
  assert.equal(dupAndInvalid.rowErrors.b?.arrivalTime, 'Integer ≥ 0');
  assert.equal(dupAndInvalid.rowErrors.b?.burstTime, 'Integer ≥ 1');
  assert.equal(dupAndInvalid.rowErrors.c?.name, 'Required');
  assert.equal(dupAndInvalid.rowErrors.c?.arrivalTime, 'Integer ≥ 0');

  const valid = validateProcesses(createDraftsFromPreset(PRESET_SCENARIOS[0]));
  assert.equal(valid.valid, true);
  assert.equal(valid.parsed.length, 4);
});

test('getSimulationSnapshot reports accurate CPU, ready queue, idle, and completed states', () => {
  const result = computeFCFS([
    { id: '1', name: 'P1', arrivalTime: 0, burstTime: 3, colorIndex: 0, inputOrder: 0 },
    { id: '2', name: 'P2', arrivalTime: 1, burstTime: 2, colorIndex: 1, inputOrder: 1 },
    { id: '3', name: 'P3', arrivalTime: 7, burstTime: 4, colorIndex: 2, inputOrder: 2 },
  ]);

  const at0 = getSimulationSnapshot(result, 0);
  assert.equal(at0.running?.name, 'P1');
  assert.equal(at0.readyQueue.length, 0);
  assert.equal(at0.notArrived.length, 2);

  const at2 = getSimulationSnapshot(result, 2);
  assert.equal(at2.running?.name, 'P1');
  assert.equal(at2.runningElapsed, 2);
  assert.equal(at2.runningRemaining, 1);
  assert.deepEqual(
    at2.readyQueue.map((p) => p.name),
    ['P2']
  );

  const at5 = getSimulationSnapshot(result, 5);
  assert.equal(at5.running, null);
  assert.equal(at5.isIdle, true);
  assert.deepEqual(
    at5.completed.map((p) => p.name),
    ['P1', 'P2']
  );
  assert.deepEqual(
    at5.notArrived.map((p) => p.name),
    ['P3']
  );

  const atEnd = getSimulationSnapshot(result, 11);
  assert.equal(atEnd.running, null);
  assert.equal(atEnd.isIdle, false);
  assert.equal(atEnd.completed.length, 3);
});

test('formatConsoleOutput prints execution order, Gantt chart, metrics, and averages', () => {
  const result = computeFCFS([
    { id: '1', name: 'P1', arrivalTime: 0, burstTime: 5, colorIndex: 0, inputOrder: 0 },
    { id: '2', name: 'P2', arrivalTime: 1, burstTime: 3, colorIndex: 1, inputOrder: 1 },
    { id: '3', name: 'P3', arrivalTime: 2, burstTime: 8, colorIndex: 2, inputOrder: 2 },
  ]);

  const text = formatConsoleOutput(result);
  assert.match(text, /P1 -> P2 -> P3/);
  assert.match(text, /GANTT CHART/);
  assert.match(text, /\|.*P1.*\|.*P2.*\|.*P3.*\|/);
  assert.match(text, /Average Waiting Time/);
  assert.match(text, /Average Turnaround Time/);
  assert.match(text, /CPU Utilization/);
});
