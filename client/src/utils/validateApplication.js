import { STATUSES } from '../constants';

const URL_PATTERN = /^https?:\/\/\S+$/i;

/**
 * Client-side validation, mirroring the rules in the Mongoose schema.
 * Gives instant feedback without a round trip. The server still validates
 * everything, because a client can always be bypassed (e.g. with curl).
 *
 * Returns an object like { company: 'Company is required' }; empty means valid.
 */
export function validateApplication(values) {
  const errors = {};

  const company = values.company.trim();
  if (!company) errors.company = 'Company is required';
  else if (company.length > 100) errors.company = 'Company must be at most 100 characters';

  const role = values.role.trim();
  if (!role) errors.role = 'Role is required';
  else if (role.length > 100) errors.role = 'Role must be at most 100 characters';

  if (!STATUSES.includes(values.status)) errors.status = 'Choose a valid status';

  if (values.location.trim().length > 100) errors.location = 'Location must be at most 100 characters';

  const jobUrl = values.jobUrl.trim();
  if (jobUrl && !URL_PATTERN.test(jobUrl)) errors.jobUrl = 'Job URL must start with http:// or https://';

  if (values.appliedDate && Number.isNaN(Date.parse(values.appliedDate))) {
    errors.appliedDate = 'Enter a valid date';
  }

  if (values.followUpDate) {
    if (Number.isNaN(Date.parse(values.followUpDate))) {
      errors.followUpDate = 'Enter a valid date';
    } else if (values.appliedDate && Number.isNaN(Date.parse(values.appliedDate))) {
      // appliedDate is invalid but followUpDate is valid - just report appliedDate error
    } else if (values.appliedDate) {
      const applied = new Date(values.appliedDate);
      const followUp = new Date(values.followUpDate);
      if (followUp < applied) {
        errors.followUpDate = 'Follow-up date can\'t be before the applied date';
      }
    }
  }

  if (values.notes.trim().length > 1000) errors.notes = 'Notes must be at most 1000 characters';

  return errors;
}
