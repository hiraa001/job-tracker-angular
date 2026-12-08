import { daysBetween } from './dates';
import { JobApplication } from './job.model';

export type ReminderBucket = 'overdue' | 'today' | 'soon' | 'later';

export interface Reminder {
  job: JobApplication;
  /** Days until the next step; negative when overdue. */
  daysLeft: number;
  bucket: ReminderBucket;
}

/** Jobs with a next-step date, closed jobs left out, soonest first. */
export function reminders(
  jobs: readonly JobApplication[],
  today: string,
  soonDays = 7,
): Reminder[] {
  return jobs
    .filter((j) => j.nextStepDate && j.stage !== 'rejected')
    .map((job) => {
      const daysLeft = daysBetween(today, job.nextStepDate!);
      const bucket: ReminderBucket =
        daysLeft < 0
          ? 'overdue'
          : daysLeft === 0
            ? 'today'
            : daysLeft <= soonDays
              ? 'soon'
              : 'later';
      return { job, daysLeft, bucket };
    })
    .sort((a, b) => a.daysLeft - b.daysLeft || a.job.company.localeCompare(b.job.company));
}

/** Number for the nav badge: overdue + due today + due soon. */
export function dueSoonCount(jobs: readonly JobApplication[], today: string, soonDays = 7): number {
  return reminders(jobs, today, soonDays).filter((r) => r.bucket !== 'later').length;
}
