import { useState } from 'react';
import { Check, Copy, Download } from 'lucide-react';
import { FCFSScheduleResult, formatConsoleOutput } from '../utils/fcfs';

interface ConsoleOutputPanelProps {
  result: FCFSScheduleResult;
  onExportPng: () => void;
}

export function ConsoleOutputPanel({ result, onExportPng }: ConsoleOutputPanelProps) {
  const [copied, setCopied] = useState(false);
  const consoleText = formatConsoleOutput(result);
  const hasData = result.processes.length > 0;

  const handleCopy = async () => {
    if (!hasData) return;
    try {
      await navigator.clipboard.writeText(consoleText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback for restricted clipboard contexts
      const textarea = document.createElement('textarea');
      textarea.value = consoleText;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    }
  };

  const handleDownloadTxt = () => {
    if (!hasData) return;
    const blob = new Blob([consoleText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'fcfs-schedule-report.txt';
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section
      id="console-output"
      aria-labelledby="console-heading"
      className="scroll-mt-20 rounded-xl border border-slate-200 bg-white p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
        <div>
          <h2
            id="console-heading"
            className="font-display text-lg font-semibold tracking-tight text-slate-900"
          >
            Console Program Output
          </h2>
          <p className="mt-1 text-xs text-slate-600">
            Plain-text printout with execution order, ASCII Gantt diagram, calculated metrics, and averages.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCopy}
            disabled={!hasData}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 whitespace-nowrap shrink-0 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-700"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Copy Output</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleDownloadTxt}
            disabled={!hasData}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-800 whitespace-nowrap shrink-0 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-700"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Export TXT</span>
          </button>

          <button
            type="button"
            onClick={onExportPng}
            disabled={!hasData}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white whitespace-nowrap shrink-0 transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Export Gantt PNG</span>
          </button>
        </div>
      </div>

      <pre
        data-testid="console-pre"
        className="mt-4 overflow-x-auto rounded-lg bg-slate-900 p-4 sm:p-5 font-mono text-xs leading-relaxed text-slate-100 tabular-nums"
      >
        {consoleText}
      </pre>
    </section>
  );
}
