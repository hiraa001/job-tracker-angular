import { CdkDragDrop } from '@angular/cdk/drag-drop';
import { TestBed } from '@angular/core/testing';
import { JobStore } from '../core/job-store';
import { JobApplication, Stage } from '../core/job.model';
import { JobDialogService } from '../job-dialog/job-dialog';
import { setupTestBed } from '../testing';
import { Board } from './board';

describe('Board', () => {
  let store: JobStore;

  async function render() {
    const fixture = TestBed.createComponent(Board);
    await fixture.whenStable();
    return { fixture, el: fixture.nativeElement as HTMLElement };
  }

  beforeEach(() => {
    setupTestBed();
    store = TestBed.inject(JobStore);
  });

  it('shows the empty state with a sample-data button when there are no jobs', async () => {
    const { fixture, el } = await render();
    expect(el.querySelector('.empty h2')?.textContent).toContain('No applications yet');
    (el.querySelector('.empty .btn.ghost') as HTMLButtonElement).click();
    await fixture.whenStable();
    expect(el.querySelectorAll('app-job-card').length).toBe(store.jobs().length);
    expect(store.jobs().length).toBeGreaterThan(10);
  });

  it('renders one column per stage with the right counts', async () => {
    store.add({ company: 'A', role: 'Dev', stage: 'applied' });
    store.add({ company: 'B', role: 'Dev', stage: 'applied' });
    store.add({ company: 'C', role: 'Dev', stage: 'offer' });
    const { el } = await render();
    const heads = [...el.querySelectorAll('.column-head')].map(
      (h) => `${h.querySelector('h2')!.textContent} ${h.querySelector('.count')!.textContent}`,
    );
    expect(heads).toEqual(['Wishlist 0', 'Applied 2', 'Interview 0', 'Offer 1', 'Rejected 0']);
  });

  it('filters cards as you type in search', async () => {
    store.add({ company: 'Bluefin Health', role: 'Dev', stage: 'applied' });
    store.add({ company: 'Orbit', role: 'Dev', stage: 'applied' });
    const { fixture, el } = await render();
    const input = el.querySelector('input[type=search]') as HTMLInputElement;
    input.value = 'blue';
    input.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    const names = [...el.querySelectorAll('app-job-card .company')].map((c) => c.textContent);
    expect(names).toEqual(['Bluefin Health']);
    expect(el.querySelector('.result')?.textContent).toContain('1 of 2 shown');
  });

  it('hides the rejected column when "Show rejected" is off', async () => {
    store.add({ company: 'A', role: 'Dev', stage: 'rejected' });
    const { fixture, el } = await render();
    const toggle = el.querySelector('.toggle input') as HTMLInputElement;
    toggle.checked = false;
    toggle.dispatchEvent(new Event('change'));
    await fixture.whenStable();
    expect(el.querySelectorAll('.column').length).toBe(4);
  });

  it('a drop moves the job in the store', async () => {
    const job = store.add({ company: 'A', role: 'Dev', stage: 'wishlist' });
    const { fixture } = await render();
    const board = fixture.componentInstance as unknown as {
      drop(e: CdkDragDrop<Stage, Stage, JobApplication>): void;
    };
    board.drop({
      item: { data: job },
      container: { data: 'interview' },
      previousContainer: { data: 'wishlist' },
      previousIndex: 0,
      currentIndex: 0,
    } as unknown as CdkDragDrop<Stage, Stage, JobApplication>);
    expect(store.get(job.id)!.stage).toBe('interview');
  });

  it('clicking a card opens the edit dialog for that job', async () => {
    const job = store.add({ company: 'A', role: 'Dev', stage: 'applied' });
    const dialogs = TestBed.inject(JobDialogService);
    const open = spyOn(dialogs, 'open');
    const { el } = await render();
    (el.querySelector('app-job-card button') as HTMLButtonElement).click();
    expect(open).toHaveBeenCalledWith({ job: store.get(job.id)! });
  });
});
