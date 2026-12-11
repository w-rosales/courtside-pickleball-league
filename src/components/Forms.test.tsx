import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { it, expect, vi } from 'vitest';
import { ScoreForm } from './Forms';
it('can correct a two-game result to a three-game match', async () => {
  const user = userEvent.setup(),
    save = vi.fn();
  render(
    <ScoreForm
      match={{
        id: 'm',
        leagueId: 'l',
        round: 1,
        court: 1,
        date: '2026-12-12T12:00:00Z',
        sides: [['a'], ['b']],
        games: [
          [11, 7],
          [11, 8],
        ],
      }}
      league={{
        id: 'l',
        name: 'Singles',
        tier: '4+',
        format: 'Singles',
        scoring: 'best3',
        winBy2: true,
        courts: 1,
        archived: false,
        teams: [],
      }}
      names={(ids) => ids.join()}
      onSave={save}
      onCancel={() => {}}
    />,
  );
  await user.clear(screen.getByLabelText('Game 2 side 1'));
  await user.type(screen.getByLabelText('Game 2 side 1'), '8');
  await user.clear(screen.getByLabelText('Game 2 side 2'));
  await user.type(screen.getByLabelText('Game 2 side 2'), '11');
  await user.type(screen.getByLabelText('Game 3 side 1'), '11');
  await user.type(screen.getByLabelText('Game 3 side 2'), '9');
  await user.click(screen.getByRole('button', { name: 'Save result' }));
  expect(save).toHaveBeenCalledWith([
    [11, 7],
    [8, 11],
    [11, 9],
  ]);
});
