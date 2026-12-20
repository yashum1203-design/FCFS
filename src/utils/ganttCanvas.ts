/**
 * High-DPI HTML5 Canvas renderer for the image-based FCFS Gantt chart.
 * Powers both the live interactive stage and crisp downloadable PNG export.
 */

import {
  FCFSScheduleResult,
  PROCESS_PALETTES,
  TimelineSegment,
  formatNumber,
} from './fcfs';

export interface GanttLayoutMetrics {
  logicalWidth: number;
  logicalHeight: number;
  chartX: number;
  chartY: number;
  chartWidth: number;
  barHeight: number;
  segmentRects: Array<{
    segment: TimelineSegment;
    x: number;
    y: number;
    w: number;
    h: number;
  }>;
}

export interface RenderGanttOptions {
  result: FCFSScheduleResult;
  logicalWidth: number;
  playheadTime?: number | null;
  hoveredSegmentId?: string | null;
  selectedProcessId?: string | null;
  forExport?: boolean;
}

function createDiagonalHatchPattern(
  ctx: CanvasRenderingContext2D,
  bgColor: string,
  stripeColor: string
): CanvasPattern | string {
  if (typeof document === 'undefined') return bgColor;
  const pCanvas = document.createElement('canvas');
  pCanvas.width = 10;
  pCanvas.height = 10;
  const pCtx = pCanvas.getContext('2d');
  if (!pCtx) return bgColor;

  pCtx.fillStyle = bgColor;
  pCtx.fillRect(0, 0, 10, 10);
  pCtx.strokeStyle = stripeColor;
  pCtx.lineWidth = 1.5;
  pCtx.beginPath();
  pCtx.moveTo(-2, 10);
  pCtx.lineTo(10, -2);
  pCtx.moveTo(0, 12);
  pCtx.lineTo(12, 0);
  pCtx.stroke();

  return ctx.createPattern(pCanvas, 'repeat') ?? bgColor;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

export function computeGanttLayout(
  result: FCFSScheduleResult,
  logicalWidth: number,
  forExport = false
): GanttLayoutMetrics {
  const padX = forExport ? 40 : logicalWidth < 460 ? 14 : 24;
  const chartX = padX;
  const chartWidth = Math.max(240, logicalWidth - padX * 2);
  const chartY = forExport ? 128 : 66;
  const barHeight = forExport ? 74 : 66;
  const logicalHeight = forExport ? 320 : 218;

  const total = Math.max(1, result.totalTime);
  const segmentRects = result.timeline.map((segment) => {
    const x = chartX + (segment.startTime / total) * chartWidth;
    const w = Math.max(1, (segment.duration / total) * chartWidth);
    return { segment, x, y: chartY, w, h: barHeight };
  });

  return { logicalWidth, logicalHeight, chartX, chartY, chartWidth, barHeight, segmentRects };
}

export function renderGanttChart(
  ctx: CanvasRenderingContext2D,
  options: RenderGanttOptions
): GanttLayoutMetrics {
  const {
    result,
    logicalWidth,
    playheadTime = null,
    hoveredSegmentId = null,
    selectedProcessId = null,
    forExport = false,
  } = options;

  const layout = computeGanttLayout(result, logicalWidth, forExport);
  const { logicalHeight, chartX, chartY, chartWidth, barHeight, segmentRects } = layout;

  const displayFont = '"Outfit", ui-sans-serif, system-ui, sans-serif';
  const bodyFont = '"Plus Jakarta Sans", ui-sans-serif, system-ui, sans-serif';
  const monoFont = '"IBM Plex Mono", ui-monospace, Menlo, monospace';

  // Background
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, logicalWidth, logicalHeight);

  if (forExport) {
    // Crisp export border and header
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, logicalWidth - 2, logicalHeight - 2);

    ctx.fillStyle = '#0F172A';
    ctx.font = `600 22px ${displayFont}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('FCFS CPU Scheduling — Gantt Chart', chartX, 28);

    ctx.fillStyle = '#475569';
    ctx.font = `400 13px ${bodyFont}`;
    const orderText = `Order: ${result.processes.map((p) => p.name).join(' → ')}  ·  Total Time: ${result.totalTime} units  ·  CPU Utilization: ${result.cpuUtilization.toFixed(1)}%`;
    ctx.fillText(orderText, chartX, 58);

    // Subtle divider
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(chartX, 88);
    ctx.lineTo(chartX + chartWidth, 88);
    ctx.stroke();
  }

  if (result.timeline.length === 0) {
    ctx.fillStyle = '#64748B';
    ctx.font = `500 14px ${bodyFont}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Enter 3–5 valid processes to render the Gantt chart.', logicalWidth / 2, logicalHeight / 2);
    return layout;
  }

  const total = Math.max(1, result.totalTime);

  // Subtle vertical guide grid at each integer or scaled step
  const tickStep = total <= 20 ? 1 : total <= 40 ? 2 : total <= 70 ? 5 : 10;
  ctx.save();
  ctx.strokeStyle = '#F1F5F9';
  ctx.lineWidth = 1;
  for (let t = 0; t <= total; t += tickStep) {
    const gx = chartX + (t / total) * chartWidth;
    ctx.beginPath();
    ctx.moveTo(gx, chartY - 8);
    ctx.lineTo(gx, chartY + barHeight + 10);
    ctx.stroke();
  }
  ctx.restore();

  // Arrival markers above the timeline (grouped cleanly when arrivals share a timestamp)
  const arrivalsByTime = new Map<number, string[]>();
  result.processes.forEach((proc) => {
    const list = arrivalsByTime.get(proc.arrivalTime) ?? [];
    list.push(proc.name);
    arrivalsByTime.set(proc.arrivalTime, list);
  });

  const sortedArrivalEntries = Array.from(arrivalsByTime.entries()).sort((a, b) => a[0] - b[0]);
  // Track rightmost occupied X bound for up to 3 vertical label lanes so labels never overlap
  const rowMaxXs = [-Infinity, -Infinity, -Infinity];
  const labelPadding = 10;

  ctx.save();
  ctx.font = `500 11px ${monoFont}`;
  ctx.textBaseline = 'bottom';

  sortedArrivalEntries.forEach(([time, names]) => {
    const ax = chartX + (time / total) * chartWidth;
    const label = names.join(',');
    const labelWidth = ctx.measureText(label).width;

    // Tiny vertical indicator line & triangle pointing down at bar
    ctx.strokeStyle = '#94A3B8';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(ax, chartY - 12);
    ctx.lineTo(ax, chartY - 3);
    ctx.stroke();

    ctx.fillStyle = '#64748B';
    ctx.beginPath();
    ctx.moveTo(ax - 3.5, chartY - 6);
    ctx.lineTo(ax + 3.5, chartY - 6);
    ctx.lineTo(ax, chartY - 1.5);
    ctx.closePath();
    ctx.fill();

    // Clamp label horizontally within chart edges
    let clampedX = ax;
    if (ax - labelWidth / 2 < chartX) {
      clampedX = chartX + labelWidth / 2;
    } else if (ax + labelWidth / 2 > chartX + chartWidth) {
      clampedX = chartX + chartWidth - labelWidth / 2;
    }

    const leftEdge = clampedX - labelWidth / 2;
    const rightEdge = clampedX + labelWidth / 2;

    let lane = 0;
    for (let i = 0; i < rowMaxXs.length; i += 1) {
      if (leftEdge >= rowMaxXs[i] + labelPadding) {
        lane = i;
        break;
      }
      if (i === rowMaxXs.length - 1) {
        lane = i;
      }
    }
    rowMaxXs[lane] = Math.max(rowMaxXs[lane], rightEdge);

    const labelY = chartY - 15 - lane * 14;
    ctx.fillStyle = '#475569';
    ctx.textAlign = 'center';
    ctx.fillText(label, clampedX, labelY);
  });
  ctx.restore();

  // Caption for arrival markers
  if (!forExport) {
    ctx.fillStyle = '#94A3B8';
    ctx.font = `500 10px ${bodyFont}`;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'top';
    ctx.fillText('▲ arrival markers', chartX + chartWidth, 6);
  }

  // Waiting-interval highlight bar underneath selected process (shows AT -> ST gap visually)
  if (selectedProcessId && !forExport) {
    const selectedProc = result.processes.find((p) => p.id === selectedProcessId);
    if (selectedProc && selectedProc.waitingTime > 0) {
      const waitX1 = chartX + (selectedProc.arrivalTime / total) * chartWidth;
      const waitX2 = chartX + (selectedProc.startTime / total) * chartWidth;
      const pal = PROCESS_PALETTES[selectedProc.colorIndex % PROCESS_PALETTES.length];
      ctx.save();
      ctx.fillStyle = pal.bgSoft;
      ctx.fillRect(waitX1, chartY + barHeight + 4, Math.max(2, waitX2 - waitX1), 6);
      ctx.strokeStyle = pal.bg;
      ctx.lineWidth = 1;
      ctx.strokeRect(waitX1, chartY + barHeight + 4, Math.max(2, waitX2 - waitX1), 6);
      ctx.restore();
    }
  }

  // Idle hatch pattern
  const idlePattern = createDiagonalHatchPattern(ctx, '#F1F5F9', '#CBD5E1');

  // Outer bar container outline
  drawRoundedRect(ctx, chartX, chartY, chartWidth, barHeight, 10);
  ctx.fillStyle = '#F8FAFC';
  ctx.fill();

  // Clip inside rounded container for seamless joined Gantt blocks
  ctx.save();
  drawRoundedRect(ctx, chartX, chartY, chartWidth, barHeight, 10);
  ctx.clip();

  segmentRects.forEach(({ segment, x, y, w, h }) => {
    const isHovered = hoveredSegmentId === segment.id;
    const isSelected = selectedProcessId === segment.id;
    const isDimmed =
      !forExport && selectedProcessId !== null && segment.kind === 'process' && !isSelected;

    if (segment.kind === 'idle') {
      ctx.fillStyle = idlePattern;
      ctx.fillRect(x, y, w, h);
    } else {
      const palette = PROCESS_PALETTES[segment.colorIndex % PROCESS_PALETTES.length];
      ctx.save();
      ctx.globalAlpha = isDimmed ? 0.35 : 1;
      ctx.fillStyle = palette.bg;
      ctx.fillRect(x, y, w, h);

      // Subtle top gloss bevel for crisp tactile readability
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fillRect(x, y, w, 10);

      // Playhead elapsed shading when stepping
      if (playheadTime !== null && !forExport && playheadTime < segment.endTime) {
        const clamped = Math.max(segment.startTime, playheadTime);
        const doneWidth = ((clamped - segment.startTime) / segment.duration) * w;
        if (doneWidth < w) {
          ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
          ctx.fillRect(x + doneWidth, y, w - doneWidth, h);
        }
      }
      ctx.restore();
    }

    // Segment divider line
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x, y + h);
    ctx.stroke();

    // Hover / selection inner highlight
    if ((isHovered || isSelected) && !forExport) {
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(x + 1.5, y + 1.5, Math.max(1, w - 3), h - 3);
    }

    // Text label inside bar
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const centerX = x + w / 2;
    const centerY = y + h / 2;

    if (segment.kind === 'idle') {
      if (w >= 38) {
        ctx.fillStyle = '#475569';
        ctx.font = `600 11px ${monoFont}`;
        ctx.fillText('IDLE', centerX, centerY - 7);
        ctx.font = `500 10px ${monoFont}`;
        ctx.fillText(`${segment.duration}u`, centerX, centerY + 9);
      } else if (w >= 20) {
        ctx.fillStyle = '#475569';
        ctx.font = `600 10px ${monoFont}`;
        ctx.fillText(`${segment.duration}`, centerX, centerY);
      }
    } else {
      ctx.fillStyle = '#FFFFFF';
      if (w >= 54) {
        ctx.font = `600 15px ${displayFont}`;
        ctx.fillText(segment.name, centerX, centerY - 9);
        ctx.fillStyle = 'rgba(255,255,255,0.92)';
        ctx.font = `500 11px ${monoFont}`;
        ctx.fillText(`${segment.duration}u`, centerX, centerY + 11);
      } else if (w >= 28) {
        ctx.font = `600 12px ${displayFont}`;
        ctx.fillText(segment.name, centerX, centerY);
      }
    }
    ctx.restore();
  });

  ctx.restore();

  // Outer hairline border around the Gantt track
  drawRoundedRect(ctx, chartX, chartY, chartWidth, barHeight, 10);
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 1.25;
  ctx.stroke();

  // Time boundary axis ticks underneath the bar
  const boundaryTimes = Array.from(
    new Set([0, ...result.timeline.map((s) => s.endTime)])
  ).sort((a, b) => a - b);

  ctx.save();
  ctx.font = `500 11px ${monoFont}`;
  ctx.textBaseline = 'top';
  let lastTickX = -999;

  boundaryTimes.forEach((time, idx) => {
    const tx = chartX + (time / total) * chartWidth;
    const isEdge = idx === 0 || idx === boundaryTimes.length - 1;

    ctx.strokeStyle = '#64748B';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(tx, chartY + barHeight);
    ctx.lineTo(tx, chartY + barHeight + 7);
    ctx.stroke();

    const text = String(time);
    const tw = ctx.measureText(text).width;
    const minSpacing = tw + 10;

    if (isEdge || tx - lastTickX >= minSpacing) {
      ctx.fillStyle = isEdge ? '#0F172A' : '#475569';
      ctx.textAlign =
        idx === 0 ? 'left' : idx === boundaryTimes.length - 1 ? 'right' : 'center';
      ctx.fillText(text, tx, chartY + barHeight + 12);
      lastTickX = tx;
    }
  });
  ctx.restore();

  // Playhead needle (interactive view only) — badge sits cleanly below axis numbers
  if (playheadTime !== null && !forExport) {
    const px = chartX + (Math.max(0, Math.min(total, playheadTime)) / total) * chartWidth;
    ctx.save();
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(px, chartY - 8);
    ctx.lineTo(px, chartY + barHeight + 8);
    ctx.stroke();

    // Small diamond/triangle marker at top of bar so playhead reads cleanly
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.arc(px, chartY, 3.5, 0, Math.PI * 2);
    ctx.fill();

    // Bottom pill positioned below the numeric axis ticks (no overlap with tick 0)
    const tag = `t=${playheadTime}`;
    ctx.font = `600 10px ${monoFont}`;
    const tagW = ctx.measureText(tag).width + 12;
    const tagX = Math.max(chartX, Math.min(chartX + chartWidth - tagW, px - tagW / 2));
    drawRoundedRect(ctx, tagX, chartY + barHeight + 31, tagW, 18, 4);
    ctx.fillStyle = '#0F172A';
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(tag, tagX + tagW / 2, chartY + barHeight + 40);
    ctx.restore();
  }

  // Axis caption
  ctx.fillStyle = '#64748B';
  ctx.font = `500 11px ${bodyFont}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText(
    'CPU Time (units)',
    chartX + chartWidth / 2,
    forExport ? chartY + barHeight + 34 : chartY + barHeight + 56
  );

  // Export footer: legend + key summary metrics
  if (forExport) {
    const footerY = 258;
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(chartX, footerY - 14);
    ctx.lineTo(chartX + chartWidth, footerY - 14);
    ctx.stroke();

    // Legend swatches
    let lx = chartX;
    ctx.font = `500 12px ${monoFont}`;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';

    result.processes.forEach((p) => {
      const pal = PROCESS_PALETTES[p.colorIndex % PROCESS_PALETTES.length];
      drawRoundedRect(ctx, lx, footerY - 6, 12, 12, 3);
      ctx.fillStyle = pal.bg;
      ctx.fill();
      lx += 18;
      ctx.fillStyle = '#0F172A';
      const itemText = `${p.name} (AT:${p.arrivalTime}, BT:${p.burstTime})`;
      ctx.fillText(itemText, lx, footerY);
      lx += ctx.measureText(itemText).width + 20;
    });

    if (result.totalIdleTime > 0) {
      drawRoundedRect(ctx, lx, footerY - 6, 12, 12, 3);
      ctx.fillStyle = idlePattern;
      ctx.fill();
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 1;
      ctx.stroke();
      lx += 18;
      ctx.fillStyle = '#475569';
      ctx.fillText(`IDLE (${result.totalIdleTime}u)`, lx, footerY);
    }

    // Averages strip
    ctx.fillStyle = '#0F172A';
    ctx.font = `600 13px ${monoFont}`;
    ctx.textAlign = 'left';
    ctx.fillText(
      `Avg Waiting Time: ${formatNumber(result.averageWaitingTime)}u   ·   Avg Turnaround Time: ${formatNumber(result.averageTurnaroundTime)}u   ·   Avg Response Time: ${formatNumber(result.averageResponseTime)}u   ·   Throughput: ${result.throughput.toFixed(3)} proc/u`,
      chartX,
      footerY + 30
    );
  }

  return layout;
}

/**
 * Generates a high-resolution PNG data URL of the current Gantt chart for download.
 */
export function exportGanttChartPngDataUrl(result: FCFSScheduleResult): string | null {
  if (typeof document === 'undefined' || result.timeline.length === 0) return null;
  const logicalWidth = 1120;
  const logicalHeight = 320;
  const scale = 2;

  const canvas = document.createElement('canvas');
  canvas.width = logicalWidth * scale;
  canvas.height = logicalHeight * scale;

  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.scale(scale, scale);

  renderGanttChart(ctx, {
    result,
    logicalWidth,
    playheadTime: null,
    forExport: true,
  });

  return canvas.toDataURL('image/png');
}
