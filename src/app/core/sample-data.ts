import { addDays, toIsoDay } from './dates';
import { JobApplication, PIPELINE, Stage } from './job.model';

interface Sample {
  company: string;
  role: string;
  stage: Stage;
  /** Days ago the application was sent (or the job was saved, for the wishlist). */
  daysAgo: number;
  /** For rejected jobs: how far they got before the no. */
  reached?: Stage;
  location: string;
  salary?: number;
  nextStep?: string;
  /** Days from today; negative means overdue. */
  nextIn?: number;
  notes?: string;
}

// Fictional companies and roles. Any likeness to a real business is a coincidence.
const SAMPLES: Sample[] = [
  {
    company: 'Northwind Labs',
    role: 'Frontend Developer (Angular)',
    stage: 'wishlist',
    daysAgo: 2,
    location: 'Remote (UK)',
    salary: 52000,
    nextStep: 'Tailor CV to their design-system work',
    nextIn: 2,
  },
  {
    company: 'Harbour & Pine',
    role: 'Junior Full-Stack Engineer',
    stage: 'wishlist',
    daysAgo: 4,
    location: 'Bristol, hybrid',
    salary: 38000,
  },
  {
    company: 'Lumen Freight',
    role: 'Mobile Developer (Flutter)',
    stage: 'wishlist',
    daysAgo: 1,
    location: 'Manchester',
    salary: 45000,
    notes: 'Referral possible through a former colleague.',
  },
  {
    company: 'Bluefin Health',
    role: 'Software Engineer, Patient App',
    stage: 'applied',
    daysAgo: 6,
    location: 'London, hybrid',
    salary: 55000,
    nextStep: 'Follow up with recruiter',
    nextIn: 1,
  },
  {
    company: 'Copperleaf Studio',
    role: 'Angular Developer',
    stage: 'applied',
    daysAgo: 12,
    location: 'Remote',
    salary: 48000,
    nextStep: 'Chase application status',
    nextIn: -1,
  },
  {
    company: 'Atlas Mobility',
    role: 'Full-Stack Developer (.NET + Angular)',
    stage: 'applied',
    daysAgo: 17,
    location: 'Leeds',
    salary: 50000,
  },
  {
    company: 'Kestrel Analytics',
    role: 'TypeScript Engineer',
    stage: 'applied',
    daysAgo: 24,
    location: 'Remote (EU)',
    salary: 60000,
  },
  {
    company: 'Greenway Energy',
    role: 'Web Developer',
    stage: 'interview',
    daysAgo: 20,
    location: 'Birmingham',
    salary: 47000,
    nextStep: 'Technical interview: live coding',
    nextIn: 3,
    notes: 'Brush up on RxJS operators and change detection.',
  },
  {
    company: 'Orbit Payments',
    role: 'Frontend Engineer',
    stage: 'interview',
    daysAgo: 30,
    location: 'London',
    salary: 65000,
    nextStep: 'Final round with the CTO',
    nextIn: 6,
  },
  {
    company: 'Fable & Finch',
    role: 'Mobile Engineer (iOS/Android)',
    stage: 'interview',
    daysAgo: 15,
    location: 'Remote',
    salary: 58000,
    nextStep: 'Send take-home task',
    nextIn: 0,
  },
  {
    company: 'Meridian Cloud',
    role: 'Software Developer',
    stage: 'offer',
    daysAgo: 40,
    location: 'Reading, hybrid',
    salary: 57000,
    nextStep: 'Reply to offer',
    nextIn: 4,
    notes: 'Ask about the training budget and on-call.',
  },
  {
    company: 'Slate Robotics',
    role: 'Frontend Developer',
    stage: 'rejected',
    reached: 'interview',
    daysAgo: 35,
    location: 'Cambridge',
    salary: 54000,
    notes: 'Feedback: strong on Angular, wanted more testing experience.',
  },
  {
    company: 'Quill Learning',
    role: 'Junior Developer',
    stage: 'rejected',
    reached: 'applied',
    daysAgo: 45,
    location: 'Remote',
    salary: 35000,
  },
  {
    company: 'Tidewater Retail',
    role: 'Angular Developer',
    stage: 'rejected',
    reached: 'applied',
    daysAgo: 28,
    location: 'Glasgow',
    salary: 46000,
  },
  {
    company: 'Nimbus Travel',
    role: 'Full-Stack Engineer',
    stage: 'applied',
    daysAgo: 9,
    location: 'Remote (UK)',
    salary: 53000,
  },
  {
    company: 'Pebble Finance',
    role: 'Flutter Developer',
    stage: 'interview',
    daysAgo: 22,
    location: 'Edinburgh',
    salary: 51000,
    nextStep: 'Thank-you email after first call',
    nextIn: -2,
  },
];

/** Builds the sample board with dates relative to `now`, so it always looks current. */
export function sampleJobs(now: Date): JobApplication[] {
  const today = toIsoDay(now);
  const counters = new Map<Stage, number>();
  return SAMPLES.map((s, i) => {
    const start = addDays(today, -s.daysAgo);
    const startAt = `${start}T09:00:00.000Z`;
    const path = pathTo(s.reached ?? s.stage);
    // Space the steps out after the start date so the history reads naturally.
    const history = path.map((stage, step) => ({
      stage,
      at: `${addDays(start, Math.min(step * 5, s.daysAgo))}T10:00:00.000Z`,
    }));
    if (s.stage === 'rejected')
      history.push({ stage: 'rejected', at: `${addDays(today, -2)}T10:00:00.000Z` });
    const order = counters.get(s.stage) ?? 0;
    counters.set(s.stage, order + 1);
    const link = `https://jobs.example.com/${slug(s.company)}/${slug(s.role)}`;
    return {
      id: `sample-${i + 1}`,
      company: s.company,
      role: s.role,
      stage: s.stage,
      location: s.location,
      salary: s.salary,
      link,
      notes: s.notes,
      nextStep: s.nextStep,
      nextStepDate: s.nextIn === undefined ? undefined : addDays(today, s.nextIn),
      appliedOn: s.stage === 'wishlist' ? undefined : start,
      order,
      history,
      createdAt: startAt,
      updatedAt: startAt,
    };
  });
}

/** The pipeline steps up to `stage`. Jobs that were applied for straight away skip the wishlist. */
function pathTo(stage: Stage): Stage[] {
  const end = PIPELINE.indexOf(stage);
  return PIPELINE.slice(end === 0 ? 0 : 1, end + 1);
}

function slug(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}
