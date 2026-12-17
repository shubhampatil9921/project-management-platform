/**
 * End-to-end flow against a REAL running backend (npm run test:live).
 * Needs the API on VITE_API_BASE_URL (default http://localhost:8000/api/v1) with CORS allowing
 * http://localhost:3000 (the jsdom origin).
 */
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import App from '../src/App';
import { AuthProvider } from '../src/context/AuthContext';
import { ToastProvider } from '../src/context/ToastContext';

const wait = { timeout: 15000 };

describe('full user flow against the live API', () => {
  it('register → project → task → policy-denied completion → board → task page → logout', async () => {
    const user = userEvent.setup();
    const email = `flow${Date.now()}@example.com`;
    render(
      <MemoryRouter initialEntries={['/register']}>
        <ToastProvider><AuthProvider><App /></AuthProvider></ToastProvider>
      </MemoryRouter>
    );

    // Register -> lands on the dashboard
    await user.type(screen.getByLabelText('Full name'), 'Flow Tester');
    await user.type(screen.getByLabelText('Email'), email);
    await user.type(screen.getByLabelText('Password'), 'Passw0rd1');
    await user.type(screen.getByLabelText('Confirm password'), 'Passw0rd1');
    await user.click(screen.getByRole('button', { name: 'Create account' }));
    expect(await screen.findByRole('heading', { name: /Hello, Flow/ }, wait)).toBeInTheDocument();
    expect(await screen.findByText('Total projects', {}, wait)).toBeInTheDocument();
    expect(localStorage.getItem('pm_access_token')).toBeTruthy();

    // Create a project
    await user.click(screen.getByRole('link', { name: 'Projects' }));
    expect(await screen.findByText('No projects yet', {}, wait)).toBeInTheDocument();
    await user.click(screen.getAllByRole('button', { name: 'New project' })[0]);
    await user.type(screen.getByLabelText('Name'), 'Launch plan');
    await user.click(screen.getByRole('button', { name: 'Create project' }));
    expect(await screen.findByRole('heading', { name: 'Launch plan' }, wait)).toBeInTheDocument();
    expect(await screen.findByText('No tasks yet', {}, wait)).toBeInTheDocument();

    // Create a task
    await user.click(screen.getAllByRole('button', { name: 'New task' })[0]);
    await user.type(screen.getByLabelText('Title'), 'Write release notes');
    await user.click(screen.getByRole('button', { name: 'Create task' }));
    const row = await screen.findByRole('row', { name: /Write release notes/ }, wait);
    expect(within(row).getByLabelText(/Status of/)).toHaveValue('todo');

    // Completing it is denied by the policy engine (no assignee / missing fields) and the UI reverts
    await user.selectOptions(within(row).getByLabelText(/Status of/), 'completed');
    expect(await screen.findByText(/can only be completed when it has an assignee/, {}, wait)).toBeInTheDocument();
    await waitFor(() => expect(within(row).getByLabelText(/Status of/)).toHaveValue('todo'), wait);

    // Moving it to In progress is allowed
    await user.selectOptions(within(row).getByLabelText(/Status of/), 'in_progress');
    expect(await screen.findByText('Moved to In progress', {}, wait)).toBeInTheDocument();

    // Board view shows it in the In progress column
    await user.click(screen.getByRole('button', { name: 'Board' }));
    const col = await screen.findByRole('region', { name: 'In progress column' }, wait);
    expect(await within(col).findByText('Write release notes', {}, wait)).toBeInTheDocument();

    // Task details page
    await user.click(within(col).getByRole('link', { name: 'Write release notes' }));
    expect(await screen.findByRole('heading', { name: 'Write release notes' }, wait)).toBeInTheDocument();
    // delete is disabled: the task is not in Todo (policy), even though this user owns the project
    expect(screen.getByRole('button', { name: 'Delete' })).toBeDisabled();

    // Log out returns to login and the token is gone
    await user.click(screen.getByRole('button', { name: 'Log out' }));
    expect(await screen.findByRole('heading', { name: 'Welcome back' }, wait)).toBeInTheDocument();
    expect(localStorage.getItem('pm_access_token')).toBeNull();
  });
});
