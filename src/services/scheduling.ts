import type { League, Player, Match, Round } from '../types';
export function generateRound(
  league: League,
  players: Player[],
  history: Match[],
  rounds: Round[],
  date: string,
): { round: Round; matches: Match[] } {
  if (league.archived)
    throw new Error('Restore this league before generating rounds.');
  const active = players.filter(
    (p) => p.status === 'Active' && p.leagueIds.includes(league.id),
  );
  const ids = active.map((p) => p.id),
    size = league.format === 'Singles' ? 2 : 4;
  if (!Number.isInteger(league.courts) || league.courts < 1)
    throw new Error('At least one court is required.');
  if (ids.length < size)
    throw new Error(`At least ${size} active league players are required.`);
  const past = history.filter((m) => m.leagueId === league.id);
  const played = (id: string) =>
    past.filter((m) => m.sides.flat().includes(id)).length;
  const lastBye = (id: string) =>
    rounds.filter((r) => r.leagueId === league.id && r.byes.includes(id))
      .length;
  const number =
    Math.max(
      0,
      ...rounds.filter((r) => r.leagueId === league.id).map((r) => r.number),
    ) + 1;
  // Least played go first; rotate ties so court-limited leagues share byes fairly.
  const sorted = [...ids].sort(
    (a, b) =>
      played(a) - played(b) ||
      lastBye(b) - lastBye(a) ||
      ((ids.indexOf(a) + number) % ids.length) -
        ((ids.indexOf(b) + number) % ids.length),
  );
  let units: string[][];
  if (league.format === 'Fixed Doubles') {
    const valid = league.teams.filter(
      (t) => t.length === 2 && t.every((id) => ids.includes(id)),
    );
    const seen = valid.flat();
    if (new Set(seen).size !== seen.length || seen.length !== ids.length)
      throw new Error(
        'Assign every active player to a unique fixed team in league settings.',
      );
    units = [...valid].sort(
      (a, b) =>
        Math.max(...a.map(played)) - Math.max(...b.map(played)) ||
        sorted.indexOf(a[0]) - sorted.indexOf(b[0]),
    );
  } else units = sorted.map((id) => [id]);
  const matches: Match[] = [];
  const together = (a: string, b: string) =>
    past.filter((m) => m.sides.some((s) => s.includes(a) && s.includes(b)))
      .length;
  const opposed = (a: string[], b: string[]) =>
    past.reduce(
      (n, m) =>
        n +
        a.reduce(
          (v, x) =>
            v +
            b.filter(
              (y) =>
                (m.sides[0].includes(x) && m.sides[1].includes(y)) ||
                (m.sides[1].includes(x) && m.sides[0].includes(y)),
            ).length,
          0,
        ),
      0,
    );
  const rating = (s: string[]) =>
    s.reduce((n, id) => n + active.find((p) => p.id === id)!.rating, 0);
  const count = Math.min(
    league.courts,
    Math.floor(units.length / (league.format === 'Rotating Doubles' ? 4 : 2)),
  );
  for (let c = 1; c <= count; c++) {
    let sides: [string[], string[]];
    if (league.format === 'Rotating Doubles') {
      const pool = units.splice(0, 4).flat();
      const choices: [string[], string[]][] = [
        [
          [pool[0], pool[1]],
          [pool[2], pool[3]],
        ],
        [
          [pool[0], pool[2]],
          [pool[1], pool[3]],
        ],
        [
          [pool[0], pool[3]],
          [pool[1], pool[2]],
        ],
      ];
      const cost = ([a, b]: [string[], string[]]) =>
        20 * (together(a[0], a[1]) + together(b[0], b[1])) +
        opposed(a, b) +
        Math.abs(rating(a) - rating(b));
      sides = choices.sort((a, b) => cost(a) - cost(b))[0];
    } else {
      const a = units.shift()!;
      units.sort(
        (b, c) =>
          opposed(a, b) - opposed(a, c) ||
          Math.abs(rating(a) - rating(b)) - Math.abs(rating(a) - rating(c)),
      );
      sides = [a, units.shift()!];
    }
    matches.push({
      id: crypto.randomUUID(),
      leagueId: league.id,
      round: number,
      court: c,
      date,
      sides,
      standingSides: league.format === 'Fixed Doubles' ? sides : undefined,
      games: [],
    });
  }
  const used = new Set(matches.flatMap((m) => m.sides.flat()));
  return {
    round: {
      id: crypto.randomUUID(),
      leagueId: league.id,
      number,
      date,
      byes: ids.filter((id) => !used.has(id)),
    },
    matches,
  };
}
