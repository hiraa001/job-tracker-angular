import { CdkMenu, CdkMenuItem, CdkMenuTrigger } from '@angular/cdk/menu';
import { DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, Component, ElementRef, inject, viewChild } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { JobStore } from './core/job-store';
import { downloadText, ThemeService, ToastService } from './core/ui-services';
import { Icon } from './shared/icon';

@Component({
  selector: 'app-root',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, CdkMenuTrigger, CdkMenu, CdkMenuItem, Icon],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {
  protected readonly store = inject(JobStore);
  protected readonly theme = inject(ThemeService);
  protected readonly toasts = inject(ToastService);
  private readonly document = inject(DOCUMENT);
  private readonly fileInput = viewChild.required<ElementRef<HTMLInputElement>>('fileInput');

  protected loadSample(): void {
    if (this.store.jobs().length && !this.confirm('Replace your jobs with the sample data?'))
      return;
    this.store.loadSample();
    this.toasts.show('Sample data loaded. Try dragging a card.');
  }

  protected clearAll(): void {
    if (!this.confirm('Delete every job? Export first if you want a copy.')) return;
    this.store.clear();
    this.toasts.show('All jobs deleted.');
  }

  protected export(format: 'json' | 'csv'): void {
    const day = this.store.today();
    if (format === 'json') {
      downloadText(this.document, `jobs-${day}.json`, this.store.exportJson(), 'application/json');
    } else {
      downloadText(this.document, `jobs-${day}.csv`, this.store.exportCsv(), 'text/csv');
    }
  }

  protected chooseFile(): void {
    this.fileInput().nativeElement.click();
  }

  protected async importFile(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    if (file.size > 2_000_000) {
      this.toasts.show('That file is over 2 MB. Is it the right one?', 'error');
      return;
    }
    const result = this.store.import(file.name, await file.text());
    if (result.added === 0) {
      this.toasts.show(result.errors[0] ?? 'No jobs found in that file.', 'error', 6000);
      return;
    }
    const skipped = result.errors.length ? ` ${result.errors.length} skipped.` : '';
    this.toasts.show(`Imported ${result.added} job${result.added === 1 ? '' : 's'}.${skipped}`);
  }

  private confirm(message: string): boolean {
    return this.document.defaultView?.confirm(message) ?? true;
  }
}
