import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { JobStore } from '../core/job-store';
import { STAGE_LABELS } from '../core/job.model';
import { Reminder, ReminderBucket, reminders } from '../core/reminders';
import { JobDialogService } from '../job-dialog/job-dialog';
import { Icon } from '../shared/icon';

const GROUPS: { bucket: ReminderBucket; title: string }[] = [
  { bucket: 'overdue', title: 'Overdue' },
  { bucket: 'today', title: 'Today' },
  { bucket: 'soon', title: 'Next 7 days' },
  { bucket: 'later', title: 'Later' },
];

const LONG_DATE = new Intl.DateTimeFormat('en-GB', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
});

@Component({
  selector: 'app-reminders-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icon, RouterLink],
  templateUrl: './reminders-page.html',
  styleUrl: './reminders-page.scss',
})
export class RemindersPage {
  protected readonly store = inject(JobStore);
  private readonly dialogs = inject(JobDialogService);
  protected readonly labels = STAGE_LABELS;

  protected readonly groups = computed(() => {
    const all = reminders(this.store.jobs(), this.store.today());
    return GROUPS.map((g) => ({ ...g, items: all.filter((r) => r.bucket === g.bucket) })).filter(
      (g) => g.items.length > 0,
    );
  });

  protected when(reminder: Reminder): string {
    const { daysLeft } = reminder;
    if (daysLeft === 0) return 'Today';
    if (daysLeft === 1) return 'Tomorrow';
    if (daysLeft === -1) return 'Yesterday';
    if (daysLeft < 0) return `${-daysLeft} days ago`;
    return `in ${daysLeft} days`;
  }

  protected date(day: string): string {
    return LONG_DATE.format(new Date(`${day}T12:00:00`));
  }

  protected done(reminder: Reminder): void {
    this.store.completeNextStep(reminder.job.id);
  }

  protected edit(reminder: Reminder): void {
    this.dialogs.open({ job: reminder.job });
  }
}
