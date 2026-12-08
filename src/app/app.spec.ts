import { TestBed } from '@angular/core/testing';
import { App } from './app';
import { JobStore } from './core/job-store';
import { MemoryStorage } from './core/tokens';
import { setupTestBed } from './testing';

describe('App shell', () => {
  let storage: MemoryStorage;

  beforeEach(() => {
    storage = new MemoryStorage();
    setupTestBed(storage);
  });

  it('shows the reminders badge only when something is due soon', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.badge')).toBeNull();

    TestBed.inject(JobStore).add({
      company: 'A',
      role: 'Dev',
      stage: 'applied',
      nextStepDate: '2026-12-09',
    });
    await fixture.whenStable();
    expect(el.querySelector('.badge')?.textContent?.trim()).toBe('1');
  });

  it('toggles the theme on <html> and remembers it', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const before = document.documentElement.dataset['theme'];
    (el.querySelector('.actions .icon-btn') as HTMLButtonElement).click();
    await fixture.whenStable();
    const after = document.documentElement.dataset['theme'];
    expect(after).not.toBe(before);
    expect(storage.getItem('job-tracker.theme')).toBe(after!);
  });
});
