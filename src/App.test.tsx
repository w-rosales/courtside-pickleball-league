import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect } from 'vitest';
import App from './App';
import { repository } from './services/storage';
describe('director workflows', () => {
  it('renders demo dashboard and navigates all six views', async () => {
    const user = userEvent.setup();
    render(<App />);
    expect(
      screen.getByRole('heading', { name: 'Your club, at a glance.' }),
    ).toBeInTheDocument();
    const nav = screen.getByRole('navigation', { name: 'Main navigation' });
    for (const label of [
      'Leagues',
      'Players',
      'Schedule',
      'Standings',
      'Announcements',
    ]) {
      await user.click(
        within(nav).getByRole('button', { name: new RegExp(label) }),
      );
      expect(screen.getByRole('main')).toBeInTheDocument();
    }
  });
  it('adds a player and persists them', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole('button', { name: 'Add player' }));
    const dialog = screen.getByRole('dialog');
    await user.type(within(dialog).getByLabelText('Full name'), 'Chris Test');
    await user.type(
      within(dialog).getByLabelText('Email'),
      'chris@example.com',
    );
    await user.click(
      within(dialog).getByRole('button', { name: 'Save player' }),
    );
    expect(repository.load().players.some((p) => p.name === 'Chris Test')).toBe(
      true,
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
  it('opens reset confirmation without changing data on cancel', async () => {
    const user = userEvent.setup();
    const d = repository.load();
    d.players[0].name = 'Custom';
    repository.save(d);
    render(<App />);
    await user.click(screen.getByRole('button', { name: 'Reset demo data' }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(repository.load().players[0].name).toBe('Custom');
  });
  it('creates a league with selected rules', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole('button', { name: 'New league' }));
    const dialog = screen.getByRole('dialog');
    await user.type(
      within(dialog).getByLabelText('League name'),
      'Sunday Singles',
    );
    await user.selectOptions(
      within(dialog).getByLabelText('League format'),
      'Singles',
    );
    await user.click(
      within(dialog).getByRole('button', { name: 'Save league' }),
    );
    expect(
      repository.load().leagues.find((l) => l.name === 'Sunday Singles')
        ?.format,
    ).toBe('Singles');
  });
});
