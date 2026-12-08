import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { TestBed } from '@angular/core/testing';
import { JobStore } from '../core/job-store';
import { setupTestBed } from '../testing';
import { JobDialog, JobDialogData } from './job-dialog';

describe('JobDialog', () => {
  let close: jasmine.Spy;
  let store: JobStore;
  let data: JobDialogData = {};

  async function render(dialogData: JobDialogData = {}) {
    data = dialogData;
    const fixture = TestBed.createComponent(JobDialog);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const type = (id: string, value: string) => {
      const input = el.querySelector(`#${id}`) as HTMLInputElement;
      input.value = value;
      input.dispatchEvent(new Event('input'));
    };
    const submit = async () => {
      (el.querySelector('form') as HTMLFormElement).dispatchEvent(new Event('submit'));
      await fixture.whenStable();
    };
    return { fixture, el, type, submit };
  }

  beforeEach(() => {
    setupTestBed();
    close = jasmine.createSpy('close');
    TestBed.configureTestingModule({
      providers: [
        { provide: DialogRef, useValue: { close } },
        { provide: DIALOG_DATA, useFactory: () => data },
      ],
    });
    store = TestBed.inject(JobStore);
  });

  it('does not save without company and role, and shows why', async () => {
    const { el, submit } = await render();
    await submit();
    expect(store.jobs().length).toBe(0);
    expect(close).not.toHaveBeenCalled();
    const errors = [...el.querySelectorAll('.error')].map((e) => e.textContent?.trim());
    expect(errors).toEqual(['Company is required.', 'Role is required.']);
  });

  it('refuses links that are not http(s)', async () => {
    const { el, type, submit } = await render();
    type('company', 'Acme');
    type('role', 'Dev');
    type('link', 'javascript:alert(1)');
    await submit();
    expect(store.jobs().length).toBe(0);
    expect(el.textContent).toContain('Use a full web address');
  });

  it('adds a job in the column it was opened from', async () => {
    const { type, submit } = await render({ stage: 'interview' });
    type('company', 'Acme');
    type('role', 'Dev');
    type('salary', '52000');
    await submit();
    expect(store.jobs()).toEqual([
      jasmine.objectContaining({ company: 'Acme', role: 'Dev', stage: 'interview', salary: 52000 }),
    ]);
    expect(close).toHaveBeenCalledWith('saved');
  });

  it('edits and deletes an existing job', async () => {
    const job = store.add({ company: 'Old', role: 'Dev', stage: 'applied' });
    const { el, type, submit } = await render({ job });
    expect((el.querySelector('#company') as HTMLInputElement).value).toBe('Old');
    expect(el.querySelector('h2')?.textContent).toContain('Edit application');
    type('company', 'New');
    await submit();
    expect(store.get(job.id)!.company).toBe('New');

    (el.querySelector('.btn.danger-text') as HTMLButtonElement).click();
    expect(store.get(job.id)).toBeUndefined();
    expect(close).toHaveBeenCalledWith('deleted');
  });
});
