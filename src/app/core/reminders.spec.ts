import { makeJob } from '../testing';
import { addDays, daysBetween, isIsoDay, startOfWeek } from './dates';
import { dueSoonCount, reminders } from './reminders';

describe('reminders', () => {
  const today = '2026-12-08';

  it('sorts by date and puts each job in a bucket', () => {
    const jobs = [
      makeJob({ company: 'Later', nextStepDate: '2026-12-30' }),
      makeJob({ company: 'Soon', nextStepDate: '2026-12-15' }),
      makeJob({ company: 'Today', nextStepDate: today }),
      makeJob({ company: 'Late', nextStepDate: '2026-12-05' }),
      makeJob({ company: 'No date' }),
    ];
    const list = reminders(jobs, today);
    expect(list.map((r) => [r.job.company, r.bucket, r.daysLeft])).toEqual([
      ['Late', 'overdue', -3],
      ['Today', 'today', 0],
      ['Soon', 'soon', 7],
      ['Later', 'later', 22],
    ]);
  });

  it('leaves out rejected jobs', () => {
    const jobs = [makeJob({ stage: 'rejected', nextStepDate: today })];
    expect(reminders(jobs, today)).toEqual([]);
  });

  it('dueSoonCount counts overdue, today and the next 7 days', () => {
    const jobs = [
      makeJob({ nextStepDate: '2026-12-01' }),
      makeJob({ nextStepDate: today }),
      makeJob({ nextStepDate: '2026-12-16' }),
    ];
    expect(dueSoonCount(jobs, today)).toBe(2);
  });
});

describe('dates', () => {
  it('works in calendar days across month ends and clock changes', () => {
    expect(addDays('2026-10-24', 7)).toBe('2026-10-31');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(daysBetween('2026-03-28', '2026-03-30')).toBe(2); // UK clocks go forward on 29 March
    expect(startOfWeek('2026-12-13')).toBe('2026-12-07'); // Sunday -> Monday before
  });

  it('isIsoDay rejects impossible dates', () => {
    expect(isIsoDay('2026-02-28')).toBeTrue();
    expect(isIsoDay('2026-02-30')).toBeFalse();
    expect(isIsoDay('28/02/2026')).toBeFalse();
  });
});
