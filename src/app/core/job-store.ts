import { computed, effect, inject, Injectable, signal } from '@angular/core';
import { toIsoDay } from './dates';
import { JobApplication, JobDraft, PIPELINE, Stage, STAGES } from './job.model';
import { reminders } from './reminders';
import { sampleJobs } from './sample-data';
import { fromCsv, fromJson, ImportResult, toCsv, toJson } from './serialization';
import { NOW, STORAGE } from './tokens';

export const STORAGE_KEY = 'job-tracker.v1';

export interface JobFilter {
  search: string;
  minSalary: number | null;
  showRejected: boolean;
}

const EMPTY_FILTER: JobFilter = { search: '', minSalary: null, showRejected: true };

/**
 * The single source of truth for job applications.
 *
 * State lives in one writable signal. Everything the screens show is a
 * `computed` of it, so the board, the reminders badge and the stats page
 * always agree, and Angular only re-renders what changed. An `effect` saves
 * every change to localStorage.
 */
@Injectable({ providedIn: 'root' })
export class JobStore {
  private readonly storage = inject(STORAGE);
  private readonly now = inject(NOW);

  private readonly state = signal<JobApplication[]>(this.load());
  readonly jobs = this.state.asReadonly();

  readonly filter = signal<JobFilter>(EMPTY_FILTER);

  readonly filtered = computed(() => {
    const { search, minSalary, showRejected } = this.filter();
    const words = search.toLowerCase().split(/\s+/).filter(Boolean);
    return this.state().filter((job) => {
      if (!showRejected && job.stage === 'rejected') return false;
      if (minSalary !== null && (job.salary ?? 0) < minSalary) return false;
      const haystack = [job.company, job.role, job.location, job.notes, job.nextStep]
        .join(' ')
        .toLowerCase();
      return words.every((w) => haystack.includes(w));
    });
  });

  /** One sorted list per column. */
  readonly columns = computed(() => {
    const columns = Object.fromEntries(STAGES.map((s) => [s, [] as JobApplication[]])) as Record<
      Stage,
      JobApplication[]
    >;
    for (const job of this.filtered()) columns[job.stage].push(job);
    for (const stage of STAGES) columns[stage].sort((a, b) => a.order - b.order);
    return columns;
  });

  readonly isFiltering = computed(() => {
    const f = this.filter();
    return f.search.trim() !== '' || f.minSalary !== null || !f.showRejected;
  });

  readonly today = () => toIsoDay(this.now());

  readonly dueSoon = computed(
    () => reminders(this.state(), this.today()).filter((r) => r.bucket !== 'later').length,
  );

  constructor() {
    effect(() => this.save(this.state()));
  }

  // ---- reads -------------------------------------------------------------

  get(id: string): JobApplication | undefined {
    return this.state().find((j) => j.id === id);
  }

  // ---- writes ------------------------------------------------------------

  add(draft: JobDraft): JobApplication {
    const at = this.now().toISOString();
    const columnEnd = Math.max(
      -1,
      ...this.state()
        .filter((j) => j.stage === draft.stage)
        .map((j) => j.order),
    );
    const job: JobApplication = {
      ...clean(draft),
      id: newId(),
      order: columnEnd + 1,
      history: [{ stage: draft.stage, at }],
      createdAt: at,
      updatedAt: at,
    };
    job.appliedOn ??= this.reachedApplied(draft.stage) ? at.slice(0, 10) : undefined;
    this.state.update((jobs) => [...jobs, job]);
    return job;
  }

  update(id: string, draft: JobDraft): void {
    this.state.update((jobs) =>
      jobs.map((job) => {
        if (job.id !== id) return job;
        const moved = job.stage !== draft.stage;
        const updated = this.withStage({ ...job, ...clean(draft) }, draft.stage, moved);
        if (moved) updated.order = this.endOfColumn(jobs, draft.stage);
        return updated;
      }),
    );
  }

  remove(id: string): void {
    this.state.update((jobs) => jobs.filter((j) => j.id !== id));
  }

  /**
   * Moves a card to `index` in the `stage` column, as the person sees it.
   *
   * The board may be filtered, so `index` is a position in the visible list,
   * not the full one. The card gets an order value between its new visible
   * neighbours, so hidden cards keep their places.
   */
  move(id: string, stage: Stage, index: number): void {
    const visible = this.columns()[stage].filter((j) => j.id !== id);
    const full = this.state()
      .filter((j) => j.stage === stage && j.id !== id)
      .sort((x, y) => x.order - y.order);

    // Find the real neighbours in the full column: the card dropped onto
    // and the card just before it (which may be hidden by a filter).
    const target = visible[index] ?? null;
    const previous = target ? full[full.indexOf(target) - 1] : (visible[index - 1] ?? full.at(-1));
    const next = target ?? (previous ? full[full.indexOf(previous) + 1] : undefined);
    const before = previous?.order;
    const after = next?.order;

    let order: number;
    if (before !== undefined && after !== undefined) order = (before + after) / 2;
    else if (before !== undefined) order = before + 1;
    else if (after !== undefined) order = after - 1;
    else order = 0;

    this.state.update((jobs) => {
      let moved = jobs.map((job) => {
        if (job.id !== id) return job;
        return { ...this.withStage(job, stage, job.stage !== stage), order };
      });
      // After many drops between the same two cards the gap gets tiny: renumber the column.
      if (before !== undefined && after !== undefined && after - before < 1e-9) {
        moved = renumber(moved, stage);
      }
      return moved;
    });
  }

  /** "Done" on a reminder: clears the next step. */
  completeNextStep(id: string): void {
    this.state.update((jobs) =>
      jobs.map((j) =>
        j.id === id
          ? {
              ...j,
              nextStep: undefined,
              nextStepDate: undefined,
              updatedAt: this.now().toISOString(),
            }
          : j,
      ),
    );
  }

  loadSample(): void {
    this.state.set(sampleJobs(this.now()));
  }

  clear(): void {
    this.state.set([]);
  }

  // ---- import / export -----------------------------------------------------

  exportJson(): string {
    return toJson(this.state());
  }

  exportCsv(): string {
    return toCsv(this.state());
  }

  /** Adds the imported jobs. A JSON job with an id that already exists replaces it. */
  import(fileName: string, text: string): ImportResult & { added: number } {
    const result = /\.csv$/i.test(fileName) ? fromCsv(text) : fromJson(text);
    const incoming = new Map(result.jobs.map((j) => [j.id, j]));
    this.state.update((jobs) => [...jobs.filter((j) => !incoming.has(j.id)), ...result.jobs]);
    for (const draft of result.drafts) this.add(draft);
    return { ...result, added: result.jobs.length + result.drafts.length };
  }

  // ---- helpers -------------------------------------------------------------

  private reachedApplied(stage: Stage): boolean {
    return PIPELINE.indexOf(stage) >= 1;
  }

  private withStage(job: JobApplication, stage: Stage, moved: boolean): JobApplication {
    const at = this.now().toISOString();
    if (!moved) return { ...job, updatedAt: at };
    return {
      ...job,
      stage,
      history: [...job.history, { stage, at }],
      appliedOn: job.appliedOn ?? (this.reachedApplied(stage) ? at.slice(0, 10) : undefined),
      updatedAt: at,
    };
  }

  private endOfColumn(jobs: JobApplication[], stage: Stage): number {
    return Math.max(-1, ...jobs.filter((j) => j.stage === stage).map((j) => j.order)) + 1;
  }

  private load(): JobApplication[] {
    try {
      const raw = this.storage?.getItem(STORAGE_KEY);
      if (!raw) return [];
      const parsed = fromJson(raw);
      return parsed.jobs;
    } catch {
      return [];
    }
  }

  private save(jobs: JobApplication[]): void {
    try {
      this.storage?.setItem(STORAGE_KEY, toJson(jobs));
    } catch {
      // Storage full or blocked. The data stays in memory for this visit.
    }
  }
}

function clean(draft: JobDraft): JobDraft {
  const trim = (v: string | undefined) => (v && v.trim() !== '' ? v.trim() : undefined);
  return {
    company: draft.company.trim(),
    role: draft.role.trim(),
    stage: draft.stage,
    location: trim(draft.location),
    salary: draft.salary ?? undefined,
    link: trim(draft.link),
    notes: trim(draft.notes),
    nextStep: trim(draft.nextStep),
    nextStepDate: trim(draft.nextStepDate),
    appliedOn: trim(draft.appliedOn),
  };
}

function renumber(jobs: JobApplication[], stage: Stage): JobApplication[] {
  const ordered = jobs.filter((j) => j.stage === stage).sort((a, b) => a.order - b.order);
  const position = new Map(ordered.map((j, i) => [j.id, i]));
  return jobs.map((j) => (position.has(j.id) ? { ...j, order: position.get(j.id)! } : j));
}

function newId(): string {
  return (
    globalThis.crypto?.randomUUID?.() ?? `job-${Date.now()}-${Math.random().toString(36).slice(2)}`
  );
}
