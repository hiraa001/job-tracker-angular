import { makeJob } from '../testing';
import { fromCsv, fromJson, parseCsv, toCsv, toJson } from './serialization';

describe('serialization', () => {
  describe('CSV', () => {
    it('parses quotes, doubled quotes, commas and new lines inside cells', () => {
      const rows = parseCsv('a,b,c\r\n"x, y","say ""hi""","line 1\nline 2"\r\n');
      expect(rows).toEqual([
        ['a', 'b', 'c'],
        ['x, y', 'say "hi"', 'line 1\nline 2'],
      ]);
    });

    it('round-trips jobs through export and import', () => {
      const job = makeJob({
        company: 'Acme, Inc.',
        role: 'Dev "lead"',
        stage: 'interview',
        salary: 55000,
        notes: 'Two lines\nof notes',
        nextStepDate: '2026-12-10',
        link: 'https://jobs.example.com/1',
      });
      const result = fromCsv(toCsv([job]));
      expect(result.errors).toEqual([]);
      expect(result.drafts[0]).toEqual(
        jasmine.objectContaining({
          company: 'Acme, Inc.',
          role: 'Dev "lead"',
          stage: 'interview',
          salary: 55000,
          notes: 'Two lines\nof notes',
          nextStepDate: '2026-12-10',
        }),
      );
    });

    it('defuses spreadsheet formulas on export and restores the text on import', () => {
      const csv = toCsv([makeJob({ company: '=HYPERLINK("http://evil")', role: 'Dev' })]);
      expect(csv).toContain(`"'=HYPERLINK(""http://evil"")"`);
      expect(fromCsv(csv).drafts[0].company).toBe('=HYPERLINK("http://evil")');
    });

    it('skips bad rows and says why, keeping the good ones', () => {
      const csv = [
        'company,role,stage,salary',
        'Good Co,Dev,applied,"£45,000"',
        ',No company,applied,',
        'Bad Stage,Dev,maybe,',
        'Bad Salary,Dev,applied,lots',
      ].join('\n');
      const result = fromCsv(csv);
      expect(result.drafts.map((d) => d.company)).toEqual(['Good Co']);
      expect(result.drafts[0].salary).toBe(45000);
      expect(result.errors).toEqual([
        'Row 3: company and role are required.',
        'Row 4: unknown stage "maybe".',
        'Row 5: salary "lots" is not a number.',
      ]);
    });

    it('needs company and role columns', () => {
      expect(fromCsv('name,title\nA,B').errors).toEqual([
        'Missing the "company" column.',
        'Missing the "role" column.',
      ]);
    });
  });

  describe('JSON', () => {
    it('keeps ids and history from an export', () => {
      const job = makeJob({ stage: 'offer' });
      const result = fromJson(toJson([job]));
      // Compare as saved JSON: empty optional fields are simply left out.
      expect(JSON.parse(JSON.stringify(result.jobs))).toEqual([job]);
      expect(result.drafts).toEqual([]);
    });

    it('treats items without an id as new drafts', () => {
      const result = fromJson(JSON.stringify([{ company: 'New', role: 'Dev' }]));
      expect(result.drafts[0]).toEqual(
        jasmine.objectContaining({ company: 'New', stage: 'wishlist' }),
      );
    });

    it('drops unsafe links and invalid dates', () => {
      const result = fromJson(
        JSON.stringify([
          { company: 'X', role: 'Y', link: 'javascript:alert(1)', nextStepDate: '2026-13-40' },
        ]),
      );
      expect(result.drafts[0].link).toBeUndefined();
      expect(result.drafts[0].nextStepDate).toBeUndefined();
    });

    it('reports broken files', () => {
      expect(fromJson('{oops').errors).toEqual(['The file is not valid JSON.']);
      expect(fromJson('{"jobs": 3}').errors).toEqual(['Expected a list of jobs.']);
    });
  });
});
