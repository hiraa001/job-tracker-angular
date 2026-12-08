import { TestBed } from '@angular/core/testing';
import { makeJob, setupTestBed } from '../testing';
import { JobStore, STORAGE_KEY } from './job-store';
import { JobDraft } from './job.model';
import { toJson } from './serialization';
import { MemoryStorage } from './tokens';

const draft = (overrides: Partial<JobDraft> = {}): JobDraft => ({
  company: 'Northwind',
  role: 'Developer',
  stage: 'wishlist',
  ...overrides,
});

describe('JobStore', () => {
  let storage: MemoryStorage;
  let store: JobStore;

  beforeEach(() => {
    storage = new MemoryStorage();
    setupTestBed(storage);
    store = TestBed.inject(JobStore);
  });

  it('adds a job at the end of its column, with a first history entry', () => {
    const a = store.add(draft());
    const b = store.add(draft({ company: '  Contoso  ' }));
    expect(store.jobs().length).toBe(2);
    expect(b.company).toBe('Contoso');
    expect(b.order).toBeGreaterThan(a.order);
    expect(a.history).toEqual([{ stage: 'wishlist', at: jasmine.any(String) }]);
    expect(a.appliedOn).toBeUndefined();
  });

  it('sets "applied on" the first time a job reaches applied', () => {
    const job = store.add(draft());
    store.move(job.id, 'applied', 0);
    expect(store.get(job.id)!.appliedOn).toBe('2026-12-08');
    expect(store.get(job.id)!.history.map((h) => h.stage)).toEqual(['wishlist', 'applied']);
  });

  it('saves every change to storage and loads it back', () => {
    store.add(draft());
    TestBed.tick(); // run the save effect
    const saved = JSON.parse(storage.getItem(STORAGE_KEY)!);
    expect(saved.jobs.length).toBe(1);

    TestBed.resetTestingModule();
    setupTestBed(storage);
    expect(TestBed.inject(JobStore).jobs()[0].company).toBe('Northwind');
  });

  it('starts empty if storage holds rubbish or throws', () => {
    storage.setItem(STORAGE_KEY, '{not json');
    TestBed.resetTestingModule();
    setupTestBed(storage);
    expect(TestBed.inject(JobStore).jobs()).toEqual([]);

    const broken = new MemoryStorage();
    broken.getItem = () => {
      throw new Error('blocked');
    };
    TestBed.resetTestingModule();
    setupTestBed(broken);
    expect(TestBed.inject(JobStore).jobs()).toEqual([]);
  });

  describe('move (drag and drop)', () => {
    it('reorders inside a column', () => {
      const [a, b, c] = ['A', 'B', 'C'].map((company) => store.add(draft({ company })));
      store.move(c.id, 'wishlist', 0);
      expect(store.columns().wishlist.map((j) => j.company)).toEqual(['C', 'A', 'B']);
      store.move(c.id, 'wishlist', 1);
      expect(store.columns().wishlist.map((j) => j.company)).toEqual(['A', 'C', 'B']);
      store.move(a.id, 'wishlist', 2);
      expect(store.columns().wishlist.map((j) => j.company)).toEqual(['C', 'B', 'A']);
      expect(b).toBeDefined();
    });

    it('moves between columns at the dropped position', () => {
      const x = store.add(draft({ company: 'X', stage: 'applied' }));
      const y = store.add(draft({ company: 'Y', stage: 'applied' }));
      const w = store.add(draft({ company: 'W' }));
      store.move(w.id, 'applied', 1);
      expect(store.columns().applied.map((j) => j.company)).toEqual(['X', 'W', 'Y']);
      expect(store.columns().wishlist).toEqual([]);
      expect([x, y]).toBeTruthy();
    });

    it('uses the visible list when the board is filtered, so hidden cards keep their places', () => {
      ['Alpha', 'Hidden', 'Beta'].forEach((company) =>
        store.add(draft({ company, stage: 'applied' })),
      );
      const moving = store.add(draft({ company: 'Gamma' }));
      store.filter.set({ search: 'ta', minSalary: null, showRejected: true }); // only Beta matches "ta"
      expect(store.columns().applied.map((j) => j.company)).toEqual(['Beta']);
      store.move(moving.id, 'applied', 0); // drop above Beta in the filtered view
      store.filter.set({ search: '', minSalary: null, showRejected: true });
      expect(store.columns().applied.map((j) => j.company)).toEqual([
        'Alpha',
        'Hidden',
        'Gamma',
        'Beta',
      ]);
    });

    it('renumbers a column when the gap between two cards gets too small', () => {
      const a = store.add(draft({ company: 'A' }));
      const b = store.add(draft({ company: 'B' }));
      const c = store.add(draft({ company: 'C' }));
      // Drop C between A and B, then B between A and C, again and again.
      for (let i = 0; i < 60; i++) {
        store.move(i % 2 ? b.id : c.id, 'wishlist', 1);
      }
      const orders = store.columns().wishlist.map((j) => j.order);
      expect(new Set(orders).size).toBe(3);
      expect(store.columns().wishlist[0].id).toBe(a.id);
    });
  });

  it('filters by words, minimum salary and rejected', () => {
    store.add(draft({ company: 'Bluefin Health', role: 'Angular dev', salary: 50000 }));
    store.add(draft({ company: 'Orbit', role: 'Flutter dev', salary: 30000 }));
    store.add(draft({ company: 'Slate', role: 'Angular dev', stage: 'rejected', salary: 60000 }));

    store.filter.set({ search: 'angular health', minSalary: null, showRejected: true });
    expect(store.filtered().map((j) => j.company)).toEqual(['Bluefin Health']);

    store.filter.set({ search: '', minSalary: 40000, showRejected: false });
    expect(store.filtered().map((j) => j.company)).toEqual(['Bluefin Health']);
    expect(store.isFiltering()).toBeTrue();
  });

  it('update records a stage change and moves the card to the end of the new column', () => {
    store.add(draft({ company: 'Already there', stage: 'offer' }));
    const job = store.add(draft({ stage: 'interview' }));
    store.update(job.id, { ...draft(), stage: 'offer', notes: 'Accepted?' });
    const updated = store.get(job.id)!;
    expect(updated.stage).toBe('offer');
    expect(updated.notes).toBe('Accepted?');
    expect(updated.history.at(-1)!.stage).toBe('offer');
    expect(store.columns().offer.at(-1)!.id).toBe(job.id);
  });

  it('completeNextStep clears the reminder', () => {
    const job = store.add(draft({ nextStep: 'Call', nextStepDate: '2026-12-09' }));
    expect(store.dueSoon()).toBe(1);
    store.completeNextStep(job.id);
    expect(store.get(job.id)!.nextStepDate).toBeUndefined();
    expect(store.dueSoon()).toBe(0);
  });

  it('import replaces jobs with the same id and adds the rest', () => {
    const existing = store.add(draft({ company: 'Old name' }));
    const file = toJson([
      { ...existing, company: 'New name' },
      makeJob({ id: 'other', company: 'Other' }),
    ]);
    const result = store.import('backup.json', file);
    expect(result.added).toBe(2);
    expect(
      store
        .jobs()
        .map((j) => j.company)
        .sort(),
    ).toEqual(['New name', 'Other']);
  });

  it('import reads CSV by file extension', () => {
    const result = store.import('jobs.CSV', 'company,role,stage\nAcme,Dev,interview\n');
    expect(result.added).toBe(1);
    expect(store.jobs()[0].stage).toBe('interview');
  });

  it('loadSample fills every column with dates around today', () => {
    store.loadSample();
    const columns = store.columns();
    for (const stage of ['wishlist', 'applied', 'interview', 'offer', 'rejected'] as const) {
      expect(columns[stage].length).toBeGreaterThan(0);
    }
    expect(store.dueSoon()).toBeGreaterThan(0);
  });
});
