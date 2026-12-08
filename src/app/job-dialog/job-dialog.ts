import { Dialog, DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { ChangeDetectionStrategy, Component, inject, Injectable } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { JobStore } from '../core/job-store';
import { JobApplication, JobDraft, STAGE_LABELS, Stage, STAGES } from '../core/job.model';
import { Icon } from '../shared/icon';

export interface JobDialogData {
  job?: JobApplication;
  stage?: Stage;
}

/** Only http(s) links, so a pasted "javascript:" URL can never run. */
const HTTP_URL = /^https?:\/\/[^\s]+\.[^\s]+$/i;

@Component({
  selector: 'app-job-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, Icon],
  templateUrl: './job-dialog.html',
  styleUrl: './job-dialog.scss',
})
export class JobDialog {
  private readonly ref = inject<DialogRef<'saved' | 'deleted'>>(DialogRef);
  private readonly data = inject<JobDialogData>(DIALOG_DATA, { optional: true }) ?? {};
  private readonly store = inject(JobStore);

  protected readonly stages = STAGES;
  protected readonly labels = STAGE_LABELS;
  protected readonly editing = this.data.job;

  protected readonly form = inject(FormBuilder).nonNullable.group({
    company: [this.editing?.company ?? '', [Validators.required, Validators.maxLength(100)]],
    role: [this.editing?.role ?? '', [Validators.required, Validators.maxLength(100)]],
    stage: [this.editing?.stage ?? this.data.stage ?? ('wishlist' as Stage)],
    location: [this.editing?.location ?? '', Validators.maxLength(100)],
    salary: [
      this.editing?.salary ?? (null as number | null),
      [Validators.min(0), Validators.max(10_000_000)],
    ],
    link: [this.editing?.link ?? '', Validators.pattern(HTTP_URL)],
    appliedOn: [this.editing?.appliedOn ?? ''],
    nextStep: [this.editing?.nextStep ?? '', Validators.maxLength(200)],
    nextStepDate: [this.editing?.nextStepDate ?? ''],
    notes: [this.editing?.notes ?? '', Validators.maxLength(2000)],
  });

  protected showError(name: keyof typeof this.form.controls): boolean {
    const control = this.form.controls[name];
    return control.invalid && (control.touched || control.dirty);
  }

  protected save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const value = this.form.getRawValue();
    const draft: JobDraft = {
      ...value,
      salary: value.salary === null ? undefined : Math.round(value.salary),
    };
    if (this.editing) this.store.update(this.editing.id, draft);
    else this.store.add(draft);
    this.ref.close('saved');
  }

  protected remove(): void {
    if (!this.editing) return;
    this.store.remove(this.editing.id);
    this.ref.close('deleted');
  }

  protected close(): void {
    this.ref.close();
  }
}

/** Opens the add / edit dialog with the app's panel and backdrop styles. */
@Injectable({ providedIn: 'root' })
export class JobDialogService {
  private readonly dialog = inject(Dialog);

  open(data: JobDialogData = {}) {
    return this.dialog.open<'saved' | 'deleted', JobDialogData>(JobDialog, {
      data,
      panelClass: 'dialog-panel',
      backdropClass: 'dialog-backdrop',
      ariaLabelledBy: 'job-dialog-title',
      autoFocus: 'first-tabbable',
    });
  }
}
