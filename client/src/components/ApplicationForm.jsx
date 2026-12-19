import { useState } from 'react';
import { STATUSES } from '../constants';
import { validateApplication } from '../utils/validateApplication';
import { EMPTY_FORM, toFormValues, toPayload } from '../utils/formValues';

/** Label + input + error message, wired together for screen readers. */
function Field({ id, label, required, error, children }) {
  return (
    <div className="field">
      <label htmlFor={id}>
        {label}
        {required && <span className="required" aria-hidden="true"> *</span>}
      </label>
      {children}
      {error && (
        <p id={`${id}-error`} className="field-error">
          {error}
        </p>
      )}
    </div>
  );
}

/**
 * Add / edit form.
 * - `application`: the document being edited, or null to add a new one.
 * - `onSubmit(payload)`: async; if it throws an ApiError, its messages are shown.
 * - `onCancel`: only used in edit mode.
 *
 * The parent gives this component a different `key` per application, so React
 * creates a fresh form (fresh state) whenever you switch what you're editing.
 */
export default function ApplicationForm({ application = null, onSubmit, onCancel }) {
  const isEditing = Boolean(application);
  const [values, setValues] = useState(() => toFormValues(application));
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  function handleChange(event) {
    const { name, value } = event.target;
    setValues((prev) => ({ ...prev, [name]: value }));
    // Clear a field's error as soon as the user edits it.
    if (errors[name]) setErrors((prev) => ({ ...prev, [name]: undefined }));
  }

  async function handleSubmit(event) {
    event.preventDefault(); // stop the browser from reloading the page

    const clientErrors = validateApplication(values);
    if (Object.keys(clientErrors).length > 0) {
      setErrors(clientErrors);
      setFormError('');
      return;
    }

    setSubmitting(true);
    setFormError('');
    try {
      await onSubmit(toPayload(values));
      setErrors({});
      if (!isEditing) setValues(EMPTY_FORM); // ready for the next one
    } catch (err) {
      setErrors(err.errors || {});
      setFormError(err.message || 'Something went wrong');
    } finally {
      setSubmitting(false);
    }
  }

  // Props shared by every input: id, name, value, onChange and accessibility attributes.
  function inputProps(name) {
    return {
      id: name,
      name,
      value: values[name],
      onChange: handleChange,
      'aria-invalid': errors[name] ? true : undefined,
      'aria-describedby': errors[name] ? `${name}-error` : undefined,
    };
  }

  return (
    <form className="application-form" onSubmit={handleSubmit} noValidate>
      {formError && (
        <div className="alert" role="alert">
          {formError}
        </div>
      )}

      <Field id="company" label="Company" required error={errors.company}>
        <input type="text" maxLength={100} placeholder="e.g. Acme Corp" {...inputProps('company')} />
      </Field>

      <Field id="role" label="Role" required error={errors.role}>
        <input type="text" maxLength={100} placeholder="e.g. Software Developer Intern" {...inputProps('role')} />
      </Field>

      <div className="field-row">
        <Field id="status" label="Status" error={errors.status}>
          <select {...inputProps('status')}>
            {STATUSES.map((status) => (
              <option key={status} value={status}>
                {status}
              </option>
            ))}
          </select>
        </Field>

        <Field id="appliedDate" label="Applied on" error={errors.appliedDate}>
          <input type="date" {...inputProps('appliedDate')} />
        </Field>

        <Field id="followUpDate" label="Follow up on" error={errors.followUpDate}>
          <input type="date" {...inputProps('followUpDate')} />
        </Field>
      </div>

      <Field id="location" label="Location" error={errors.location}>
        <input type="text" maxLength={100} placeholder="e.g. Remote, Bengaluru" {...inputProps('location')} />
      </Field>

      <Field id="jobUrl" label="Job posting URL" error={errors.jobUrl}>
        <input type="url" placeholder="https://..." {...inputProps('jobUrl')} />
      </Field>

      <Field id="notes" label="Notes" error={errors.notes}>
        <textarea rows={3} maxLength={1000} placeholder="Interview dates, contacts, follow-ups..." {...inputProps('notes')} />
      </Field>

      <div className="form-actions">
        <button type="submit" className="btn btn-primary" disabled={submitting}>
          {submitting ? 'Saving...' : isEditing ? 'Save changes' : 'Add application'}
        </button>
        {isEditing && (
          <button type="button" className="btn" onClick={onCancel} disabled={submitting}>
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
