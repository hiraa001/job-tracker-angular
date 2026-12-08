import { CdkDrag, CdkDragDrop, CdkDropList, CdkDropListGroup } from '@angular/cdk/drag-drop';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { JobStore } from '../core/job-store';
import { JobApplication, STAGE_LABELS, Stage, STAGES } from '../core/job.model';
import { ToastService } from '../core/ui-services';
import { JobDialogService } from '../job-dialog/job-dialog';
import { Icon } from '../shared/icon';
import { JobCard } from './job-card';

@Component({
  selector: 'app-board',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CdkDropListGroup, CdkDropList, CdkDrag, JobCard, Icon],
  templateUrl: './board.html',
  styleUrl: './board.scss',
})
export class Board {
  protected readonly store = inject(JobStore);
  private readonly dialogs = inject(JobDialogService);
  private readonly toasts = inject(ToastService);

  protected readonly stages = STAGES;
  protected readonly labels = STAGE_LABELS;
  protected readonly salaryOptions = [30000, 40000, 50000, 60000];

  protected add(stage?: Stage): void {
    this.dialogs.open({ stage });
  }

  protected edit(job: JobApplication): void {
    this.dialogs.open({ job });
  }

  protected drop(event: CdkDragDrop<Stage, Stage, JobApplication>): void {
    const job = event.item.data;
    const to = event.container.data;
    if (event.previousContainer === event.container && event.previousIndex === event.currentIndex) {
      return;
    }
    this.store.move(job.id, to, event.currentIndex);
    if (job.stage !== to) this.toasts.show(`${job.company} moved to ${STAGE_LABELS[to]}.`);
  }

  protected setSearch(search: string): void {
    this.store.filter.update((f) => ({ ...f, search }));
  }

  protected setMinSalary(value: string): void {
    this.store.filter.update((f) => ({ ...f, minSalary: value ? Number(value) : null }));
  }

  protected setShowRejected(showRejected: boolean): void {
    this.store.filter.update((f) => ({ ...f, showRejected }));
  }

  protected clearFilters(): void {
    this.store.filter.set({ search: '', minSalary: null, showRejected: true });
  }

  protected loadSample(): void {
    this.store.loadSample();
  }
}
