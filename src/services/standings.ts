import type { League, Match, Player } from '../types';
import { winningSide } from './scores';
export interface Standing {
  id: string;
  name: string;
  mp: number;
  wins: number;
  losses: number;
  pf: number;
  pa: number;
  diff: number;
  pct: number;
}
export function calculateStandings(
  league: League,
  players: Player[],
  matches: Match[],
): Standing[] {
  const rows = new Map<string, Standing>();
  const name = (id: string) =>
    players.find((p) => p.id === id)?.name ?? 'Former member';
  const add = (ids: string[]) => {
    const id = [...ids].sort().join('|');
    if (!rows.has(id))
      rows.set(id, {
        id,
        name: ids.map(name).join(' & '),
        mp: 0,
        wins: 0,
        losses: 0,
        pf: 0,
        pa: 0,
        diff: 0,
        pct: 0,
      });
    return rows.get(id)!;
  };
  if (league.format === 'Fixed Doubles') league.teams.forEach(add);
  else
    players
      .filter((p) => p.leagueIds.includes(league.id))
      .forEach((p) => add([p.id]));
  for (const m of matches.filter(
    (m) => m.leagueId === league.id && m.games.length,
  )) {
    const winner = winningSide(m.games);
    (league.format === 'Fixed Doubles'
      ? (m.standingSides ?? m.sides)
      : m.sides
    ).forEach((side, i) => {
      const entries =
        league.format === 'Fixed Doubles' ? [side] : side.map((id) => [id]);
      for (const ids of entries) {
        const r = add(ids);
        r.mp++;
        r.wins += i === winner ? 1 : 0;
        r.losses += i !== winner ? 1 : 0;
        r.pf += m.games.reduce((n, g) => n + g[i], 0);
        r.pa += m.games.reduce((n, g) => n + g[1 - i], 0);
        r.diff = r.pf - r.pa;
        r.pct = r.wins / r.mp;
      }
    });
  }
  return [...rows.values()].sort(
    (a, b) =>
      b.pct - a.pct ||
      b.diff - a.diff ||
      b.pf - a.pf ||
      a.name.localeCompare(b.name),
  );
}
