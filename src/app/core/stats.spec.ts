import { makeJob } from '../testing';
import { applicationsPerWeek, countByStage, funnel, furthestStage, summary } from './stats';

describe('stats', () => {
  describe('applicationsPerWeek', () => {
    it('counts by Monday-based week and keeps empty weeks, oldest first', () => {
      const jobs = [
        makeJob({ appliedOn: '2026-12-08' }), // Tue... this week (Mon 7 Dec)
        makeJob({ appliedOn: '2026-12-07' }), // Monday, same week
        makeJob({ appliedOn: '2026-12-06' }), // Sunday, previous week
        makeJob({ appliedOn: '2026-10-01' }), // too old for 4 weeks
        makeJob({ appliedOn: undefined, stage: 'wishlist' }),
      ];
      const weeks = applicationsPerWeek(jobs, '2026-12-08', 4);
      expect(weeks.map((w) => w.weekStart)).toEqual([
        '2026-11-16',
        '2026-11-23',
        '2026-11-30',
        '2026-12-07',
      ]);
      expect(weeks.map((w) => w.count)).toEqual([0, 0, 1, 2]);
    });
  });

  describe('furthestStage and funnel', () => {
    it('remembers how far a rejected job got', () => {
      const job = makeJob({
        stage: 'rejected',
        history: [
          { stage: 'applied', at: '2026-11-01T10:00:00Z' },
          { stage: 'interview', at: '2026-11-05T10:00:00Z' },
          { stage: 'rejected', at: '2026-11-09T10:00:00Z' },
        ],
      });
      expect(furthestStage(job)).toBe('interview');
    });

    it('counts jobs that reached each stage and the conversion from the step before', () => {
      const jobs = [
        makeJob({ stage: 'wishlist', history: [{ stage: 'wishlist', at: 'x' }] }),
        makeJob({ stage: 'applied' }),
        makeJob({ stage: 'applied' }),
        makeJob({ stage: 'interview' }),
        makeJob({ stage: 'offer' }),
      ];
      const steps = funnel(jobs);
      expect(steps.map((s) => s.reached)).toEqual([5, 4, 2, 1]);
      expect(steps.map((s) => s.conversion)).toEqual([null, 0.8, 0.5, 0.5]);
    });

    it('does not divide by zero on an empty board', () => {
      expect(funnel([]).map((s) => s.conversion)).toEqual([null, 0, 0, 0]);
    });
  });

  it('countByStage counts the current stage of every job', () => {
    const counts = countByStage([
      makeJob({ stage: 'offer' }),
      makeJob({ stage: 'offer' }),
      makeJob({ stage: 'rejected' }),
    ]);
    expect(counts).toEqual({ wishlist: 0, applied: 0, interview: 0, offer: 2, rejected: 1 });
  });

  it('summary works out the interview rate and median days to interview', () => {
    const interviewed = (appliedOn: string, interviewDay: string) =>
      makeJob({
        stage: 'interview',
        appliedOn,
        history: [
          { stage: 'applied', at: `${appliedOn}T09:00:00Z` },
          { stage: 'interview', at: `${interviewDay}T09:00:00Z` },
        ],
      });
    const jobs = [
      interviewed('2026-11-01', '2026-11-04'), // 3 days
      interviewed('2026-11-01', '2026-11-11'), // 10 days
      makeJob({ stage: 'applied', appliedOn: '2026-11-20' }),
      makeJob({ stage: 'applied', appliedOn: '2026-11-21' }),
    ];
    const s = summary(jobs);
    expect(s.applied).toBe(4);
    expect(s.interviewRate).toBe(0.5);
    expect(s.medianDaysToInterview).toBe(6.5);
    expect(s.active).toBe(4);
  });
});
