export function FcfsGuideSection() {
  const concepts = [
    {
      title: '01. Non-Preemptive FIFO Queue',
      body: 'Processes enter the ready queue in arrival order. Once the CPU starts a process, it runs continuously until its entire burst time finishes.',
    },
    {
      title: '02. Core Burst Formulas',
      body: 'Turnaround Time measures total stay from arrival to completion (CT − AT). Waiting Time removes actual CPU work (TAT − BT).',
    },
    {
      title: '03. Idle Gaps & Tie-Breaking',
      body: 'If the ready queue is empty before the next process arrives, the CPU logs an idle interval. Equal arrival times follow input order.',
    },
    {
      title: '04. The Convoy Effect',
      body: 'When a long CPU-bound job arrives first, short jobs behind it wait disproportionately long, raising average waiting time sharply.',
    },
  ];

  return (
    <section
      id="how-it-works"
      aria-labelledby="guide-heading"
      className="scroll-mt-20 border-t border-slate-200 pt-10"
    >
      <div className="max-w-2xl">
        <h2
          id="guide-heading"
          className="font-display text-2xl font-semibold tracking-tight text-slate-900"
        >
          How First-Come, First-Served Scheduling Works
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">
          FCFS is the simplest operating system scheduling algorithm. Try switching between the
          Classic Textbook, Convoy Effect, and CPU Idle Gap scenarios above to watch each rule play
          out directly on the Gantt chart.
        </p>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-x-8 gap-y-6 sm:grid-cols-2 lg:grid-cols-4">
        {concepts.map((item) => (
          <div key={item.title} className="border-t border-slate-200 pt-4">
            <h3 className="font-display text-sm font-semibold text-slate-900">{item.title}</h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">{item.body}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
