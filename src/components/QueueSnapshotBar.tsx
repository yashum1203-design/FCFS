import { PROCESS_PALETTES, SimulationSnapshot } from '../utils/fcfs';

interface QueueSnapshotBarProps {
  snapshot: SimulationSnapshot;
  totalTime: number;
  selectedProcessId: string | null;
  onSelectProcess: (id: string) => void;
}

export function QueueSnapshotBar({
  snapshot,
  totalTime,
  selectedProcessId,
  onSelectProcess,
}: QueueSnapshotBarProps) {
  const { running, isIdle, readyQueue, completed, notArrived, note, time } = snapshot;

  return (
    <section
      aria-labelledby="queue-state-heading"
      className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-100 pb-3">
        <h2
          id="queue-state-heading"
          className="font-display text-base font-semibold tracking-tight text-slate-900"
        >
          Live CPU &amp; Ready Queue State
        </h2>
        <span className="font-mono text-xs text-slate-600 tabular-nums">
          At time t = {time} of {totalTime}
        </span>
      </div>

      <p className="mt-3 text-sm text-slate-700">{note}</p>

      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {/* CPU Slot */}
        <div className="flex flex-col justify-between rounded-lg bg-slate-50 p-3">
          <p className="text-xs font-medium text-slate-600">Running on CPU</p>
          <div className="mt-2 min-h-[42px]">
            {running ? (
              <button
                type="button"
                onClick={() => onSelectProcess(running.id)}
                className={`flex w-full items-center justify-between rounded-md px-3 py-2 text-left text-sm font-semibold text-white transition-transform hover:scale-[1.01] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-700 ${
                  selectedProcessId === running.id ? 'ring-2 ring-slate-900 ring-offset-1' : ''
                }`}
                style={{
                  backgroundColor:
                    PROCESS_PALETTES[running.colorIndex % PROCESS_PALETTES.length].bg,
                }}
              >
                <span className="font-mono">{running.name}</span>
                <span className="font-mono text-xs opacity-90 tabular-nums">
                  {snapshot.runningElapsed}/{running.burstTime}u
                </span>
              </button>
            ) : isIdle ? (
              <div className="flex items-center justify-between rounded-md border border-dashed border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-600">
                <span className="font-mono">IDLE</span>
                <span>Waiting</span>
              </div>
            ) : (
              <div className="flex items-center justify-between rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800">
                <span>Done</span>
                <span className="font-mono tabular-nums">t={totalTime}</span>
              </div>
            )}
          </div>
        </div>

        {/* Ready Queue (FIFO) */}
        <div className="flex flex-col justify-between rounded-lg bg-slate-50 p-3">
          <p className="text-xs font-medium text-slate-600">
            Ready Queue · {readyQueue.length}
          </p>
          <div className="mt-2 flex min-h-[42px] flex-wrap items-center gap-1.5">
            {readyQueue.length === 0 ? (
              <span className="text-xs text-slate-500">Empty</span>
            ) : (
              readyQueue.map((proc, i) => {
                const pal = PROCESS_PALETTES[proc.colorIndex % PROCESS_PALETTES.length];
                return (
                  <button
                    key={proc.id}
                    type="button"
                    onClick={() => onSelectProcess(proc.id)}
                    className="inline-flex items-center gap-1 rounded border px-2 py-1 font-mono text-xs font-medium text-slate-900 transition-colors hover:brightness-95 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-sky-700"
                    style={{ backgroundColor: pal.bgSoft, borderColor: pal.border }}
                    title={`Position ${i + 1} in FIFO ready queue`}
                  >
                    <span>{proc.name}</span>
                    {i === 0 && <span className="text-[10px] text-slate-600">next</span>}
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Upcoming / Not yet arrived */}
        <div className="flex flex-col justify-between rounded-lg bg-slate-50 p-3">
          <p className="text-xs font-medium text-slate-600">
            Not Arrived · {notArrived.length}
          </p>
          <div className="mt-2 flex min-h-[42px] flex-wrap items-center gap-1.5">
            {notArrived.length === 0 ? (
              <span className="text-xs text-slate-500">None</span>
            ) : (
              notArrived.map((proc) => (
                <button
                  key={proc.id}
                  type="button"
                  onClick={() => onSelectProcess(proc.id)}
                  className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-1 font-mono text-xs text-slate-700 transition-colors hover:border-slate-300 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-sky-700"
                >
                  <span>{proc.name}</span>
                  <span className="text-[10px] text-slate-500 tabular-nums">
                    @{proc.arrivalTime}
                  </span>
                </button>
              ))
            )}
          </div>
        </div>

        {/* Completed */}
        <div className="flex flex-col justify-between rounded-lg bg-slate-50 p-3">
          <p className="text-xs font-medium text-slate-600">
            Completed · {completed.length}
          </p>
          <div className="mt-2 flex min-h-[42px] flex-wrap items-center gap-1.5">
            {completed.length === 0 ? (
              <span className="text-xs text-slate-500">None yet</span>
            ) : (
              completed.map((proc) => {
                const pal = PROCESS_PALETTES[proc.colorIndex % PROCESS_PALETTES.length];
                return (
                  <button
                    key={proc.id}
                    type="button"
                    onClick={() => onSelectProcess(proc.id)}
                    className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-1 font-mono text-xs text-slate-800 transition-colors hover:border-slate-300 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-sky-700"
                  >
                    <span
                      aria-hidden="true"
                      className="h-2 w-2 rounded-xs"
                      style={{ backgroundColor: pal.bg }}
                    />
                    <span>{proc.name}</span>
                  </button>
                );
              })
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
