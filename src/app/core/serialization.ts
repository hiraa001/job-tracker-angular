import { isIsoDay } from './dates';
import { isStage, JobApplication, JobDraft } from './job.model';

/** Columns in CSV files, in order. Notes go last because they are the longest. */
export const CSV_COLUMNS = [
  'company',
  'role',
  'stage',
  'location',
  'salary',
  'link',
  'appliedOn',
  'nextStep',
  'nextStepDate',
  'notes',
] as const;

export interface ImportResult {
  drafts: JobDraft[];
  /** Whole jobs (with id and history) from a JSON export, kept as they were. */
  jobs: JobApplication[];
  errors: string[];
}

// ---- CSV ---------------------------------------------------------------

function csvCell(value: string | number | undefined): string {
  const text = value === undefined ? '' : String(value);
  // Stop spreadsheet formula injection: a cell starting with = + - @ is shown as text.
  const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export function toCsv(jobs: readonly JobApplication[]): string {
  const rows = jobs.map((job) => CSV_COLUMNS.map((c) => csvCell(job[c])).join(','));
  return [CSV_COLUMNS.join(','), ...rows].join('\r\n') + '\r\n';
}

/** RFC 4180 parser: quoted cells, doubled quotes, commas and new lines inside quotes. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  const input = text.replace(/^﻿/, '');

  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (quoted) {
      if (ch === '"' && input[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        quoted = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"' && cell === '') {
      quoted = true;
    } else if (ch === ',') {
      row.push(cell);
      cell = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && input[i + 1] === '\n') i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }
  if (cell !== '' || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c.trim() !== ''));
}

export function fromCsv(text: string): ImportResult {
  const [header, ...rows] = parseCsv(text);
  const result: ImportResult = { drafts: [], jobs: [], errors: [] };
  if (!header) {
    result.errors.push('The file is empty.');
    return result;
  }
  const columns = header.map((h) => h.trim());
  for (const required of ['company', 'role']) {
    if (!columns.includes(required)) result.errors.push(`Missing the "${required}" column.`);
  }
  if (result.errors.length) return result;

  rows.forEach((cells, i) => {
    const record: Record<string, string> = {};
    columns.forEach((c, j) => (record[c] = (cells[j] ?? '').trim().replace(/^'(?=[=+\-@])/, '')));
    const draft = toDraft(record, `Row ${i + 2}`, result.errors);
    if (draft) result.drafts.push(draft);
  });
  return result;
}

// ---- JSON --------------------------------------------------------------

export function toJson(jobs: readonly JobApplication[]): string {
  return JSON.stringify({ app: 'job-tracker', version: 1, jobs }, null, 2);
}

export function fromJson(text: string): ImportResult {
  const result: ImportResult = { drafts: [], jobs: [], errors: [] };
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    result.errors.push('The file is not valid JSON.');
    return result;
  }
  const list = Array.isArray(data) ? data : (data as { jobs?: unknown })?.jobs;
  if (!Array.isArray(list)) {
    result.errors.push('Expected a list of jobs.');
    return result;
  }
  list.forEach((item, i) => {
    const label = `Job ${i + 1}`;
    if (typeof item !== 'object' || item === null) {
      result.errors.push(`${label}: not an object.`);
      return;
    }
    const draft = toDraft(item as Record<string, unknown>, label, result.errors);
    if (!draft) return;
    const raw = item as Partial<JobApplication>;
    if (typeof raw.id === 'string' && Array.isArray(raw.history)) {
      const now = new Date().toISOString();
      result.jobs.push({
        ...draft,
        id: raw.id,
        order: typeof raw.order === 'number' ? raw.order : i,
        history: raw.history.filter((h) => isStage(h?.stage) && typeof h.at === 'string'),
        createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : now,
        updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : now,
      });
    } else {
      result.drafts.push(draft);
    }
  });
  return result;
}

// ---- shared validation -------------------------------------------------

function text(value: unknown, max: number): string | undefined {
  if (value === undefined || value === null) return undefined;
  const s = String(value).trim();
  return s === '' ? undefined : s.slice(0, max);
}

/** Checks one imported record. Returns null (and adds a message) when it cannot be used. */
function toDraft(
  record: Record<string, unknown>,
  label: string,
  errors: string[],
): JobDraft | null {
  const company = text(record['company'], 100);
  const role = text(record['role'], 100);
  if (!company || !role) {
    errors.push(`${label}: company and role are required.`);
    return null;
  }
  const stageText = (text(record['stage'], 20) ?? 'wishlist').toLowerCase();
  if (!isStage(stageText)) {
    errors.push(`${label}: unknown stage "${stageText}".`);
    return null;
  }
  const salaryText = text(record['salary'], 20)?.replace(/[£$€,\s]/g, '');
  const salary = salaryText === undefined ? undefined : Number(salaryText);
  if (salary !== undefined && (!Number.isFinite(salary) || salary < 0)) {
    errors.push(`${label}: salary "${record['salary']}" is not a number.`);
    return null;
  }
  const link = text(record['link'], 500);
  const safeLink = link && /^https?:\/\//i.test(link) ? link : undefined; // no javascript: links
  const day = (key: string) => {
    const value = text(record[key], 10);
    return value && isIsoDay(value) ? value : undefined;
  };
  return {
    company,
    role,
    stage: stageText,
    location: text(record['location'], 100),
    salary: salary === undefined ? undefined : Math.round(salary),
    link: safeLink,
    notes: text(record['notes'], 2000),
    nextStep: text(record['nextStep'], 200),
    nextStepDate: day('nextStepDate'),
    appliedOn: day('appliedOn'),
  };
}
