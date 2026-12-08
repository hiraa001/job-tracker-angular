import { addDays, daysBetween, startOfWeek } from './dates';
import { JobApplication, PIPELINE, Stage, STAGES } from './job.model';

export interface WeekCount {
  weekStart: string;
  count: number;
}

/** Applications sent per week for the last `weeks` weeks, oldest first, including empty weeks. */
export function applicationsPerWeek(
  jobs: readonly JobApplication[],
  today: string,
  weeks = 8,
): WeekCount[] {
  const thisWeek = startOfWeek(today);
  const result: WeekCount[] = Array.from({ length: weeks }, (_, i) => ({
    weekStart: addDays(thisWeek, -7 * (weeks - 1 - i)),
    count: 0,
  }));
  const index = new Map(result.map((w, i) => [w.weekStart, i]));
  for (const job of jobs) {
    if (!job.appliedOn) continue;
    const i = index.get(startOfWeek(job.appliedOn));
    if (i !== undefined) result[i].count++;
  }
  return result;
}

/** How far along the pipeline a job ever got (rejected jobs keep the stage they reached). */
export function furthestStage(job: JobApplication): Stage {
  let best = 0;
  for (const change of [...job.history, { stage: job.stage }]) {
    const rank = PIPELINE.indexOf(change.stage);
    if (rank > best) best = rank;
  }
  return PIPELINE[best];
}

export interface FunnelStep {
  stage: Stage;
  /** Jobs that reached this stage or a later one. */
  reached: number;
  /** Share of the previous step that reached this one (0..1). Null for the first step. */
  conversion: number | null;
}

export function funnel(jobs: readonly JobApplication[]): FunnelStep[] {
  const reached = PIPELINE.map(
    (_, rank) => jobs.filter((j) => PIPELINE.indexOf(furthestStage(j)) >= rank).length,
  );
  return PIPELINE.map((stage, i) => ({
    stage,
    reached: reached[i],
    conversion: i === 0 ? null : reached[i - 1] === 0 ? 0 : reached[i] / reached[i - 1],
  }));
}

export function countByStage(jobs: readonly JobApplication[]): Record<Stage, number> {
  const counts = Object.fromEntries(STAGES.map((s) => [s, 0])) as Record<Stage, number>;
  for (const job of jobs) counts[job.stage]++;
  return counts;
}

export interface Summary {
  total: number;
  active: number;
  applied: number;
  interviewRate: number;
  offers: number;
  medianDaysToInterview: number | null;
}

export function summary(jobs: readonly JobApplication[]): Summary {
  const steps = funnel(jobs);
  const applied = steps[1].reached;
  const days = jobs
    .map((j) => {
      const interview = j.history.find((h) => h.stage === 'interview');
      return j.appliedOn && interview ? daysBetween(j.appliedOn, interview.at.slice(0, 10)) : null;
    })
    .filter((d): d is number => d !== null && d >= 0)
    .sort((a, b) => a - b);
  const mid = Math.floor(days.length / 2);
  return {
    total: jobs.length,
    active: jobs.filter((j) => j.stage !== 'rejected' && j.stage !== 'offer').length,
    applied,
    interviewRate: applied === 0 ? 0 : steps[2].reached / applied,
    offers: steps[3].reached,
    medianDaysToInterview:
      days.length === 0 ? null : days.length % 2 ? days[mid] : (days[mid - 1] + days[mid]) / 2,
  };
}
