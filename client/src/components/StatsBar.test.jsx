import { describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import StatsBar from './StatsBar';

describe('StatsBar', () => {
  const stats = {
  total: 15,
  byStatus: {
    Wishlist: 2,
    Applied: 5,
    Interview: 3,
    Offer: 1,
    Rejected: 4,
  },
};

  it('shows total and each status count when stats is available', () => {
    render(<StatsBar stats={stats} activeStatus="" onSelectStatus={vi.fn()} />);

    expect(screen.getByText('15')).toBeInTheDocument();
    const wish = screen.getByRole('button', { name: /Wishlist/ });
    expect(within(wish).getByText('2')).toBeInTheDocument();
    const applied = screen.getByRole('button', { name: /Applied/ });
    expect(within(applied).getByText('5')).toBeInTheDocument();
    const interview = screen.getByRole('button', { name: /Interview/ });
    expect(within(interview).getByText('3')).toBeInTheDocument();
    const offer = screen.getByRole('button', { name: /Offer/ });
    expect(within(offer).getByText('1')).toBeInTheDocument();
    const rejected = screen.getByRole('button', { name: /Rejected/ });
    expect(within(rejected).getByText('4')).toBeInTheDocument();
  });

  it('shows "–" while stats is null', () => {
    render(<StatsBar stats={null} activeStatus="" onSelectStatus={vi.fn()} />);

    // when stats is null, each stat-count shows "–"
    expect(screen.getAllByText(/–/).length).toBe(6); // total + 5 statuses
  });

  it('clicking a status calls onSelectStatus with that status', async () => {
    const user = userEvent.setup();
    const onSelectStatus = vi.fn();
    render(<StatsBar stats={stats} activeStatus="" onSelectStatus={onSelectStatus} />);

    await user.click(screen.getByRole('button', { name: /Interview/ }));
    expect(onSelectStatus).toHaveBeenCalledWith('Interview');
  });

  it('clicking the already-active status calls onSelectStatus with ""', async () => {
    const user = userEvent.setup();
    const onSelectStatus = vi.fn();
    render(<StatsBar stats={stats} activeStatus="Interview" onSelectStatus={onSelectStatus} />);

    await user.click(screen.getByRole('button', { name: /Interview/ }));
    expect(onSelectStatus).toHaveBeenCalledWith('');
  });

  it('clicking "All" calls onSelectStatus with ""', async () => {
    const user = userEvent.setup();
    const onSelectStatus = vi.fn();
    render(<StatsBar stats={stats} activeStatus="Interview" onSelectStatus={onSelectStatus} />);

    await user.click(screen.getByRole('button', { name: /All/ }));
    expect(onSelectStatus).toHaveBeenCalledWith('');
  });

  it('aria-pressed marks the active button', () => {
    render(<StatsBar stats={stats} activeStatus="Interview" onSelectStatus={vi.fn()} />);

    expect(screen.getByRole('button', { name: /Interview/ })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: /All/ })).toHaveAttribute('aria-pressed', 'false');
  });
});