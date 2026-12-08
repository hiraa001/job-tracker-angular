export const STAGES = ['wishlist', 'applied', 'interview', 'offer', 'rejected'] as const;
export type Stage = (typeof STAGES)[number];

export const STAGE_LABELS: Record<Stage, string> = {
  wishlist: 'Wishlist',
  applied: 'Applied',
  interview: 'Interview',
  offer: 'Offer',
  rejected: 'Rejected',
};

/** Position in the hiring pipeline. Rejected is an end state that can follow any stage. */
export const PIPELINE: readonly Stage[] = ['wishlist', 'applied', 'interview', 'offer'];

export interface StageChange {
  stage: Stage;
  /** ISO date-time */
  at: string;
}

export interface JobApplication {
  id: string;
  company: string;
  role: string;
  stage: Stage;
  location?: string;
  /** Yearly salary in whole pounds. */
  salary?: number;
  link?: string;
  notes?: string;
  nextStep?: string;
  /** YYYY-MM-DD */
  nextStepDate?: string;
  /** YYYY-MM-DD, set the first time the job reaches "applied" or later. */
  appliedOn?: string;
  /** Sort key inside a column. Fractional so a drop only changes one card. */
  order: number;
  history: StageChange[];
  createdAt: string;
  updatedAt: string;
}

/** The fields a person types in the add / edit dialog. */
export type JobDraft = Pick<
  JobApplication,
  | 'company'
  | 'role'
  | 'stage'
  | 'location'
  | 'salary'
  | 'link'
  | 'notes'
  | 'nextStep'
  | 'nextStepDate'
  | 'appliedOn'
>;

export function isStage(value: unknown): value is Stage {
  return typeof value === 'string' && (STAGES as readonly string[]).includes(value);
}
