import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ApplicationForm from './ApplicationForm';
import { ApiError } from '../api/applications';

describe('ApplicationForm', () => {
  it('shows validation errors and does not submit when required fields are empty', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(<ApplicationForm onSubmit={onSubmit} />);

    await user.click(screen.getByRole('button', { name: 'Add application' }));

    expect(screen.getByText('Company is required')).toBeInTheDocument();
    expect(screen.getByText('Role is required')).toBeInTheDocument();
    expect(screen.getByLabelText(/Company/)).toHaveAttribute('aria-invalid', 'true');
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('submits a cleaned-up payload and clears the form', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    render(<ApplicationForm onSubmit={onSubmit} />);

    await user.type(screen.getByLabelText(/Company/), '  Acme  ');
    await user.type(screen.getByLabelText(/Role/), 'Intern');
    await user.selectOptions(screen.getByLabelText('Status'), 'Interview');
    await user.click(screen.getByRole('button', { name: 'Add application' }));

    expect(onSubmit).toHaveBeenCalledWith({
      company: 'Acme',
      role: 'Intern',
      status: 'Interview',
      location: '',
      jobUrl: '',
      appliedDate: null,
      followUpDate: null,
      notes: '',
    });
    expect(screen.getByLabelText(/Company/)).toHaveValue('');
  });

  it('shows errors returned by the server next to the fields', async () => {
    const user = userEvent.setup();
    const onSubmit = vi
      .fn()
      .mockRejectedValue(new ApiError('Validation failed', 400, { jobUrl: 'Job URL must start with http:// or https://' }));
    render(<ApplicationForm onSubmit={onSubmit} />);

    await user.type(screen.getByLabelText(/Company/), 'Acme');
    await user.type(screen.getByLabelText(/Role/), 'Intern');
    await user.click(screen.getByRole('button', { name: 'Add application' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Validation failed');
    expect(screen.getByText('Job URL must start with http:// or https://')).toBeInTheDocument();
    // The typed values are kept so the user can fix them.
    expect(screen.getByLabelText(/Company/)).toHaveValue('Acme');
  });

  it('pre-fills the form in edit mode and supports cancel', async () => {
    const user = userEvent.setup();
    const onCancel = vi.fn();
    const application = {
      _id: '1',
      company: 'Acme',
      role: 'Intern',
      status: 'Offer',
      location: 'Remote',
      jobUrl: '',
      appliedDate: '2026-12-10T00:00:00.000Z',
      notes: '',
    };
    render(<ApplicationForm application={application} onSubmit={vi.fn()} onCancel={onCancel} />);

    expect(screen.getByLabelText(/Company/)).toHaveValue('Acme');
    expect(screen.getByLabelText('Status')).toHaveValue('Offer');
    expect(screen.getByLabelText('Applied on')).toHaveValue('2026-12-10');

    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onCancel).toHaveBeenCalled();
  });
});