import { describe, expect, it } from 'vitest';
import { validateApplication } from './validateApplication';
import { EMPTY_FORM } from './formValues';

const valid = { ...EMPTY_FORM, company: 'Acme', role: 'Intern' };

describe('validateApplication', () => {
  it('accepts a minimal valid application', () => {
    expect(validateApplication(valid)).toEqual({});
  });

  it('requires company and role (whitespace does not count)', () => {
    expect(validateApplication({ ...EMPTY_FORM, company: '   ' })).toEqual({
      company: 'Company is required',
      role: 'Role is required',
    });
  });

  it('limits text length', () => {
    const errors = validateApplication({ ...valid, company: 'x'.repeat(101), notes: 'y'.repeat(1001) });
    expect(errors.company).toBe('Company must be at most 100 characters');
    expect(errors.notes).toBe('Notes must be at most 1000 characters');
  });

  it('only allows http(s) job URLs', () => {
    expect(validateApplication({ ...valid, jobUrl: 'https://example.com/job' })).toEqual({});
    expect(validateApplication({ ...valid, jobUrl: 'example.com' }).jobUrl).toMatch(/http/);
    expect(validateApplication({ ...valid, jobUrl: 'javascript:alert(1)' }).jobUrl).toMatch(/http/);
  });

  it('rejects an unknown status', () => {
    expect(validateApplication({ ...valid, status: 'Ghosted' }).status).toBe('Choose a valid status');
  });
});
