import { FCFSScheduleResult, PROCESS_PALETTES, formatNumber } from '../utils/fcfs';

interface ResultsTableProps {
  result: FCFSScheduleResult;
  selectedProcessId: string | null;
  onSelectProcess: (id: string | null) => void;
}

export function ResultsTable({
  result,
  selectedProcessId,
  onSelectProcess,
}: ResultsTableProps) {
  const hasData = result.processes.length > 0;
  const selected = result.processes.find((p) => p.id === selectedProcessId) ?? null;

  return (
    <section
      id="schedule-table"
      aria-labelledby="results-table-heading"
      className="scroll-mt-20 rounded-xl border border-slate-200 bg-white p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-100 pb-4">
        <div>
          <h2
            id="results-table-heading"
            className="font-display text-lg font-semibold tracking-tight text-slate-900"
          >
            Calculated Process Metrics
          </h2>
          <p className="mt-1 text-xs text-slate-600">
            Select any row to highlight its waiting interval on the Gantt chart and view its formulas.
          </p>
        </div>

        {hasData && (
          <p className="text-xs text-slate-600 font-mono">
            Order: {result.processes.map((p) => p.name).join(' → ')}
          </p>
        )}
      </div>

      {!hasData ? (
        <p className="py-8 text-center text-sm text-slate-500">
          Fix the process input errors to display calculated metrics.
        </p>
      ) : (
        <>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[560px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-medium text-slate-600">
                  <th scope="col" className="py-2.5 pr-4">
                    Process
                  </th>
                  <th scope="col" className="py-2.5 px-3 text-right" title="Arrival Time">
                    Arrival
                  </th>
                  <th scope="col" className="py-2.5 px-3 text-right" title="Burst Time">
                    Burst
                  </th>
                  <th scope="col" className="py-2.5 px-3 text-right" title="Start Time">
                    Start
                  </th>
                  <th scope="col" className="py-2.5 px-3 text-right" title="Completion Time">
                    Completion
                  </th>
                  <th scope="col" className="py-2.5 px-3 text-right" title="Turnaround Time = CT - AT">
                    Turnaround
                  </th>
                  <th scope="col" className="py-2.5 px-3 text-right" title="Waiting Time = TAT - BT">
                    Waiting
                  </th>
                  <th scope="col" className="py-2.5 pl-3 text-right" title="Response Time = ST - AT">
                    Response
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {result.processes.map((proc) => {
                  const pal = PROCESS_PALETTES[proc.colorIndex % PROCESS_PALETTES.length];
                  const isSelected = selectedProcessId === proc.id;

                  return (
                    <tr
                      key={proc.id}
                      onClick={() => onSelectProcess(isSelected ? null : proc.id)}
                      className={`cursor-pointer transition-colors ${
                        isSelected ? 'bg-sky-50/80' : 'hover:bg-slate-50'
                      }`}
                    >
                      <td className="py-3 pr-4">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectProcess(isSelected ? null : proc.id);
                          }}
                          className="inline-flex items-center gap-2 font-mono text-sm font-semibold text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-700 rounded"
                        >
                          <span
                            aria-hidden="true"
                            className="h-3 w-3 rounded-xs shrink-0"
                            style={{ backgroundColor: pal.bg }}
                          />
                          <span>{proc.name}</span>
                        </button>
                      </td>
                      <td className="py-3 px-3 text-right font-mono text-slate-700 tabular-nums">
                        {proc.arrivalTime}
                      </td>
                      <td className="py-3 px-3 text-right font-mono text-slate-700 tabular-nums">
                        {proc.burstTime}
                      </td>
                      <td className="py-3 px-3 text-right font-mono text-slate-700 tabular-nums">
                        {proc.startTime}
                      </td>
                      <td className="py-3 px-3 text-right font-mono text-slate-900 font-medium tabular-nums">
                        {proc.completionTime}
                      </td>
                      <td className="py-3 px-3 text-right font-mono text-slate-900 font-medium tabular-nums">
                        {proc.turnaroundTime}
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-semibold text-sky-800 tabular-nums">
                        {proc.waitingTime}
                      </td>
                      <td className="py-3 pl-3 text-right font-mono text-slate-700 tabular-nums">
                        {proc.responseTime}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-900">
                  <td colSpan={5} className="py-3 pl-2 pr-3 text-right text-slate-700">
                    Average across {result.processes.length} processes
                  </td>
                  <td className="py-3 px-3 text-right font-mono text-sm tabular-nums">
                    {formatNumber(result.averageTurnaroundTime)}
                  </td>
                  <td className="py-3 px-3 text-right font-mono text-sm text-sky-800 tabular-nums">
                    {formatNumber(result.averageWaitingTime)}
                  </td>
                  <td className="py-3 pl-3 text-right font-mono text-sm tabular-nums">
                    {formatNumber(result.averageResponseTime)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>

          {/* Step-by-step formula breakdown for selected process */}
          <div className="mt-4 rounded-lg bg-slate-50 px-4 py-3 text-xs text-slate-700">
            {selected ? (
              <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
                <span className="font-semibold text-slate-900">
                  Formula breakdown for {selected.name} (ran #{selected.executionOrder}):
                </span>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-slate-800 tabular-nums">
                  <span>
                    TAT = {selected.completionTime} − {selected.arrivalTime} ={' '}
                    <strong>{selected.turnaroundTime}</strong>
                  </span>
                  <span aria-hidden="true" className="text-slate-400">
                    ·
                  </span>
                  <span>
                    WT = {selected.turnaroundTime} − {selected.burstTime} ={' '}
                    <strong>{selected.waitingTime}</strong>
                  </span>
                  <span aria-hidden="true" className="text-slate-400">
                    ·
                  </span>
                  <span>
                    RT = {selected.startTime} − {selected.arrivalTime} ={' '}
                    <strong>{selected.responseTime}</strong>
                  </span>
                </div>
              </div>
            ) : (
              <p className="text-slate-600">
                Formulas: <span className="font-mono text-slate-800">TAT = CT − AT</span>
                <span className="mx-2 text-slate-400">·</span>
                <span className="font-mono text-slate-800">WT = TAT − BT</span>
                <span className="mx-2 text-slate-400">·</span>
                <span className="font-mono text-slate-800">RT = ST − AT</span>
                <span className="mx-2 text-slate-400">·</span>
                In non-preemptive FCFS, Waiting Time always equals Response Time.
              </p>
            )}
          </div>
        </>
      )}
    </section>
  );
}
