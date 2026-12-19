import { describe, expect, it } from 'vitest';
import { EMPTY_FORM, formatDate, toFormValues, toPayload } from './formValues';

describe('toFormValues', () => {
  it('returns an empty form when adding', () => {
    expect(toFormValues(null)).toEqual(EMPTY_FORM);
  });

  it('converts an API document into input-friendly strings', () => {
    const values = toFormValues({
      _id: 'abc',
      company: 'Acme',
      role: 'Intern',
      status: 'Offer',
      location: null,
      appliedDate: '2026-12-10T00:00:00.000Z',
    });
    expect(values).toEqual({
      company: 'Acme',
      role: 'Intern',
      status: 'Offer',
      location: '',
      jobUrl: '',
      appliedDate: '2026-12-10',
      followUpDate: '',
      notes: '',
    });
  });
});

describe('toPayload', () => {
  it('trims text and turns an empty date into null', () => {
    const payload = toPayload({ ...EMPTY_FORM, company: '  Acme ', role: ' Intern', appliedDate: '' });
    expect(payload.company).toBe('Acme');
    expect(payload.role).toBe('Intern');
    expect(payload.appliedDate).toBeNull();
  });
});

describe('formatDate', () => {
  it('shows the stored calendar day regardless of time zone', () => {
    expect(formatDate('2026-12-10T00:00:00.000Z')).toBe('10 Dec 2026');
  });

  it('returns an empty string for no date', () => {
    expect(formatDate(null)).toBe('');
  });
});
