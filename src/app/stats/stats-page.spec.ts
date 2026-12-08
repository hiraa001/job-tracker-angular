import { TestBed } from '@angular/core/testing';
import { JobStore } from '../core/job-store';
import { setupTestBed } from '../testing';
import { columnPath, niceMax, StatsPage } from './stats-page';

describe('StatsPage', () => {
  beforeEach(() => setupTestBed());

  it('shows an empty state with no jobs', async () => {
    const fixture = TestBed.createComponent(StatsPage);
    await fixture.whenStable();
    expect((fixture.nativeElement as HTMLElement).querySelector('.empty')).not.toBeNull();
  });

  it('draws tiles, 8 weekly columns, the funnel and a table view from the sample data', async () => {
    TestBed.inject(JobStore).loadSample();
    const fixture = TestBed.createComponent(StatsPage);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;

    expect(el.querySelectorAll('.tile').length).toBe(4);
    expect(el.querySelector('.tile-value')?.textContent?.trim()).toBe('16');
    expect(el.querySelectorAll('g.col').length).toBe(8);
    expect(el.querySelectorAll('details tbody tr').length).toBe(8);
    const funnel = [...el.querySelectorAll('.funnel li .f-value')].map((v) =>
      Number(v.textContent),
    );
    expect(funnel.length).toBe(4);
    // each step can only be as big as the step before
    funnel.reduce((prev, cur) => (expect(cur).toBeLessThanOrEqual(prev), cur));
  });

  it('shows a tooltip for the hovered column', async () => {
    TestBed.inject(JobStore).loadSample();
    const fixture = TestBed.createComponent(StatsPage);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    el.querySelectorAll('g.col')[0].dispatchEvent(new Event('pointerenter'));
    await fixture.whenStable();
    expect(el.querySelector('.tooltip')?.textContent).toContain('applied · week of');
  });

  it('columnPath rounds the top and keeps the base square', () => {
    expect(columnPath(0, 0, 10, 0)).toBe('');
    expect(columnPath(10, 20, 20, 50)).toBe('M10,70 V24 Q10,20 14,20 H26 Q30,20 30,24 V70 Z');
  });

  it('niceMax gives whole-number ticks', () => {
    expect(niceMax(0)).toEqual({ max: 1, step: 1 });
    expect(niceMax(3)).toEqual({ max: 3, step: 1 });
    expect(niceMax(9)).toEqual({ max: 12, step: 3 });
  });
});
