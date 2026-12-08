import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { daysBetween } from '../core/dates';
import { JobStore } from '../core/job-store';
import { JobApplication } from '../core/job.model';
import { Icon } from '../shared/icon';

const SHORT_DATE = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' });

@Component({
  selector: 'app-job-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Icon],
  host: { '[class]': '"stage-" + job().stage' },
  template: `
    <button
      type="button"
      class="card"
      (click)="open.emit()"
      [attr.aria-label]="job().company + ', ' + job().role + '. Open to edit.'"
    >
      <span class="company">{{ job().company }}</span>
      <span class="role">{{ job().role }}</span>
      <span class="meta">
        @if (job().location) {
          <span class="chip"><app-icon name="pin" [size]="12" />{{ job().location }}</span>
        }
        @if (salary(); as salary) {
          <span class="chip">{{ salary }}</span>
        }
      </span>
      @if (next(); as next) {
        <span class="next" [class.overdue]="next.daysLeft < 0" [class.today]="next.daysLeft === 0">
          <app-icon name="calendar" [size]="13" />
          <span class="next-text">{{ next.text }}</span>
          <span class="when">{{ next.when }}</span>
        </span>
      }
    </button>
  `,
  styleUrl: './job-card.scss',
})
export class JobCard {
  private readonly store = inject(JobStore);

  readonly job = input.required<JobApplication>();
  readonly open = output<void>();

  protected readonly salary = computed(() => {
    const salary = this.job().salary;
    return salary ? `£${Math.round(salary / 1000)}k` : null;
  });

  protected readonly next = computed(() => {
    const { nextStep, nextStepDate, stage } = this.job();
    if (!nextStepDate || stage === 'rejected') return null;
    const daysLeft = daysBetween(this.store.today(), nextStepDate);
    const when =
      daysLeft === 0
        ? 'Today'
        : daysLeft === 1
          ? 'Tomorrow'
          : daysLeft < 0
            ? `${-daysLeft}d overdue`
            : SHORT_DATE.format(new Date(`${nextStepDate}T12:00:00`));
    return { text: nextStep ?? 'Next step', when, daysLeft };
  });
}
