import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { ThemeSwitch } from '../components/ThemeToggle';
import { ThemeProvider } from './ThemeContext';

beforeEach(() => document.documentElement.classList.remove('dark'));

describe('theme', () => {
  it('switches the dark class on <html> and remembers the choice', async () => {
    render(<ThemeProvider><ThemeSwitch /></ThemeProvider>);
    await userEvent.click(screen.getByRole('button', { name: 'Dark' }));
    expect(document.documentElement).toHaveClass('dark');
    expect(localStorage.getItem('pm_theme')).toBe('dark');
    expect(screen.getByRole('button', { name: 'Dark' })).toHaveAttribute('aria-pressed', 'true');

    await userEvent.click(screen.getByRole('button', { name: 'Light' }));
    expect(document.documentElement).not.toHaveClass('dark');
    expect(localStorage.getItem('pm_theme')).toBe('light');
  });

  it('restores a saved theme on load', () => {
    localStorage.setItem('pm_theme', 'dark');
    render(<ThemeProvider><ThemeSwitch /></ThemeProvider>);
    expect(document.documentElement).toHaveClass('dark');
  });
});
