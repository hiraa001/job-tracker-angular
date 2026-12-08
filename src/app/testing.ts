import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { JobApplication } from './core/job.model';
import { MemoryStorage, NOW, STORAGE } from './core/tokens';

/** Tests run on a fixed day: Monday 8 December 2026, 10:00. */
export const FIXED_NOW = new Date(2026, 11, 8, 10, 0, 0);

export function setupTestBed(storage: Storage = new MemoryStorage(), now = FIXED_NOW) {
  TestBed.configureTestingModule({
    providers: [
      provideZonelessChangeDetection(),
      provideRouter([]),
      { provide: STORAGE, useValue: storage },
      { provide: NOW, useValue: () => now },
    ],
  });
  return storage;
}

let counter = 0;

/** A job with sensible defaults; override what the test cares about. */
export function makeJob(overrides: Partial<JobApplication> = {}): JobApplication {
  counter++;
  const stage = overrides.stage ?? 'applied';
  return {
    id: `job-${counter}`,
    company: `Company ${counter}`,
    role: 'Developer',
    stage,
    order: counter,
    history: [{ stage, at: '2026-11-01T10:00:00.000Z' }],
    createdAt: '2026-11-01T10:00:00.000Z',
    updatedAt: '2026-11-01T10:00:00.000Z',
    ...overrides,
  };
}
