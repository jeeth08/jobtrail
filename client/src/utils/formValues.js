/**
 * Converting between what the API returns, what the form inputs hold,
 * and what we send back to the API.
 */

export const EMPTY_FORM = {
  company: '',
  role: '',
  status: 'Applied',
  location: '',
  jobUrl: '',
  appliedDate: '',
  followUpDate: '',
  notes: '',
};

/** API document -> form state. Inputs need strings, never null/undefined. */
export function toFormValues(application) {
  if (!application) return EMPTY_FORM;
  return {
    company: application.company ?? '',
    role: application.role ?? '',
    status: application.status ?? 'Applied',
    location: application.location ?? '',
    jobUrl: application.jobUrl ?? '',
    // The API sends "2026-12-10T00:00:00.000Z"; <input type="date"> needs "2026-12-10".
    appliedDate: application.appliedDate ? application.appliedDate.slice(0, 10) : '',
    followUpDate: application.followUpDate ? application.followUpDate.slice(0, 10) : '',
    notes: application.notes ?? '',
  };
}

/** Form state -> request body. Trims text and sends null for "no date". */
export function toPayload(values) {
  return {
    company: values.company.trim(),
    role: values.role.trim(),
    status: values.status,
    location: values.location.trim(),
    jobUrl: values.jobUrl.trim(),
    appliedDate: values.appliedDate || null,
    followUpDate: values.followUpDate || null,
    notes: values.notes.trim(),
  };
}

/**
 * Formats a stored date for display. Dates are saved as midnight UTC, so we
 * format in UTC too; otherwise users west of UTC would see the previous day.
 */
export function formatDate(isoString) {
  if (!isoString) return '';
  return new Date(isoString).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}
