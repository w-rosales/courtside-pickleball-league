import type { Game, League } from '../types';
export function validateScores(
  games: Game[],
  league: Pick<League, 'scoring' | 'winBy2'>,
): string | null {
  const best = league.scoring === 'best3';
  const target = league.scoring === '15' ? 15 : 11;
  if (
    (!best && games.length !== 1) ||
    (best && (games.length < 2 || games.length > 3))
  )
    return best
      ? 'Enter two or three completed games.'
      : 'Enter one completed game.';
  let aWins = 0,
    bWins = 0;
  for (const [a, b] of games) {
    if (aWins === 2 || bWins === 2)
      return 'The match already ended after two game wins.';
    if (!Number.isInteger(a) || !Number.isInteger(b) || a < 0 || b < 0)
      return 'Scores must be non-negative whole numbers.';
    const high = Math.max(a, b),
      low = Math.min(a, b),
      gap = league.winBy2 ? 2 : 1;
    if (high < target || high - low < gap)
      return `Winner must reach ${target} and win by ${gap}.`;
    if (high > Math.max(target, low + gap))
      return 'Score continues beyond the winning point.';
    if (a > b) aWins++;
    else bWins++;
  }
  if (best && aWins !== 2 && bWins !== 2) return 'A team must win two games.';
  return null;
}
export function winningSide(games: Game[]): 0 | 1 {
  return games.filter(([a, b]) => a > b).length > games.length / 2 ? 0 : 1;
}
