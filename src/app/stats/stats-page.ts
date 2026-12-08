import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { JobStore } from '../core/job-store';
import { STAGE_LABELS, STAGES } from '../core/job.model';
import { applicationsPerWeek, countByStage, funnel, summary } from '../core/stats';

const WEEK_LABEL = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' });

/** Chart geometry for the weekly column chart, in SVG user units. */
export const CHART = { width: 640, height: 220, top: 16, right: 8, bottom: 28, left: 32 };

export interface Column {
  label: string;
  count: number;
  x: number;
  y: number;
  width: number;
  height: number;
  /** Path with a 4px rounded top and a square base. */
  d: string;
}

/** Rounded-top bar path (data end rounded, baseline square). */
export function columnPath(x: number, y: number, w: number, h: number, r = 4): string {
  if (h <= 0) return '';
  const radius = Math.min(r, h, w / 2);
  const base = y + h;
  return [
    `M${x},${base}`,
    `V${y + radius}`,
    `Q${x},${y} ${x + radius},${y}`,
    `H${x + w - radius}`,
    `Q${x + w},${y} ${x + w},${y + radius}`,
    `V${base}`,
    'Z',
  ].join(' ');
}

/** Clean axis steps: 0, 1, 2… or 0, 2, 4… so tick labels are whole numbers. */
export function niceMax(value: number): { max: number; step: number } {
  if (value <= 4) return { max: Math.max(value, 1), step: 1 };
  const step = Math.ceil(value / 4);
  return { max: step * 4, step };
}

@Component({
  selector: 'app-stats-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  templateUrl: './stats-page.html',
  styleUrl: './stats-page.scss',
})
export class StatsPage {
  protected readonly store = inject(JobStore);
  protected readonly labels = STAGE_LABELS;
  protected readonly chart = CHART;

  protected readonly summary = computed(() => summary(this.store.jobs()));
  protected readonly funnel = computed(() => funnel(this.store.jobs()));
  protected readonly byStage = computed(() => {
    const counts = countByStage(this.store.jobs());
    const total = this.store.jobs().length || 1;
    return STAGES.map((stage) => ({ stage, count: counts[stage], share: counts[stage] / total }));
  });

  protected readonly stackLabel = computed(
    () =>
      `Current stages: ${this.byStage()
        .map((s) => `${STAGE_LABELS[s.stage]} ${s.count}`)
        .join(', ')}`,
  );

  protected readonly weeks = computed(() =>
    applicationsPerWeek(this.store.jobs(), this.store.today(), 8),
  );

  protected readonly columns = computed<{
    items: Column[];
    ticks: { y: number; value: number }[];
    peak: number;
  }>(() => {
    const weeks = this.weeks();
    const { width, height, top, right, bottom, left } = CHART;
    const plotW = width - left - right;
    const plotH = height - top - bottom;
    const { max, step } = niceMax(Math.max(0, ...weeks.map((w) => w.count)));
    const band = plotW / weeks.length;
    const barW = Math.min(24, band * 0.6);
    const items = weeks.map((w, i) => {
      const h = (w.count / max) * plotH;
      const x = left + i * band + (band - barW) / 2;
      const y = top + plotH - h;
      return {
        label: WEEK_LABEL.format(new Date(`${w.weekStart}T12:00:00`)),
        count: w.count,
        x,
        y,
        width: barW,
        height: h,
        d: columnPath(x, y, barW, h),
      };
    });
    const ticks = [];
    for (let v = 0; v <= max; v += step)
      ticks.push({ value: v, y: top + plotH - (v / max) * plotH });
    const peak = items.reduce((best, c, i) => (c.count > items[best].count ? i : best), 0);
    return { items, ticks, peak };
  });

  /** Index of the column under the pointer, for the tooltip. */
  protected readonly hovered = signal<number | null>(null);

  protected readonly tip = computed(() => {
    const i = this.hovered();
    return i === null ? null : (this.columns().items[i] ?? null);
  });

  protected percent(value: number | null): string {
    return value === null ? '' : `${Math.round(value * 100)}%`;
  }
}
