import { describe, it, expect } from 'vitest';
import type { League, Player, Match, Game } from '../types';
import { generateRound } from './scheduling';
import { calculateStandings } from './standings';
import { validateScores } from './scores';
import { createDemoData } from './seed';
import { repository, STORAGE_KEY } from './storage';
import { parseRoster, rosterRows } from './csv';
import Papa from 'papaparse';
const league: League = {
  id: 'l',
  name: 'Test League',
  tier: '3.0+',
  format: 'Rotating Doubles',
  scoring: '11',
  winBy2: true,
  courts: 2,
  archived: false,
  teams: [],
};
const players = (n: number): Player[] =>
  Array.from({ length: n }, (_, i) => ({
    id: `p${i}`,
    name: `Player ${i}`,
    email: '',
    phone: '',
    rating: 3 + i / 10,
    status: 'Active',
    leagueIds: ['l'],
  }));
const date = '2026-12-12T17:00:00.000Z';
describe('round scheduling', () => {
  it.each([4, 5, 7, 8, 9, 13, 20])(
    'partitions %i active players into matches and byes with no duplicates',
    (n) => {
      const p = players(n),
        r = generateRound(league, p, [], [], date);
      const playing = r.matches.flatMap((m) => m.sides.flat());
      expect(r.matches).toHaveLength(Math.min(2, Math.floor(n / 4)));
      expect(new Set([...playing, ...r.round.byes]).size).toBe(n);
      expect(playing.length + r.round.byes.length).toBe(n);
      expect(r.matches.every((m) => m.sides.every((s) => s.length === 2))).toBe(
        true,
      );
      expect(r.matches.map((m) => m.court)).toEqual(
        r.matches.map((_, i) => i + 1),
      );
    },
  );
  it('rotates court-limited byes before repeating them', () => {
    const p = players(12);
    const r1 = generateRound(league, p, [], [], date);
    const r2 = generateRound(league, p, r1.matches, [r1.round], date);
    expect(
      r1.round.byes.every((id) =>
        r2.matches.some((m) => m.sides.flat().includes(id)),
      ),
    ).toBe(true);
  });
  it('avoids repeat partners when four players remain', () => {
    const p = players(4);
    const a = generateRound(league, p, [], [], date);
    const b = generateRound(league, p, a.matches, [a.round], date);
    const keys = (m: Match) => m.sides.map((s) => [...s].sort().join('|'));
    expect(keys(b.matches[0]).some((k) => keys(a.matches[0]).includes(k))).toBe(
      false,
    );
  });
  it('excludes inactive, substitutes and members of other leagues', () => {
    const p = players(8);
    p[0].status = 'Sub';
    p[1].status = 'Inactive';
    p[2].leagueIds = [];
    const r = generateRound(league, p, [], [], date);
    expect(
      [...r.matches.flatMap((m) => m.sides.flat()), ...r.round.byes].sort(),
    ).toEqual(
      p
        .slice(3)
        .map((p) => p.id)
        .sort(),
    );
  });
  it('handles odd singles players', () => {
    const r = generateRound(
      { ...league, format: 'Singles' },
      players(5),
      [],
      [],
      date,
    );
    expect(r.matches).toHaveLength(2);
    expect(r.round.byes).toHaveLength(1);
    expect(r.matches[0].sides.every((s) => s.length === 1)).toBe(true);
  });
  it('keeps fixed partners intact and handles an odd number of teams', () => {
    const p = players(6);
    const teams = [
      ['p0', 'p1'],
      ['p2', 'p3'],
      ['p4', 'p5'],
    ];
    const r = generateRound(
      { ...league, format: 'Fixed Doubles', teams },
      p,
      [],
      [],
      date,
    );
    expect(r.matches).toHaveLength(1);
    expect(r.round.byes).toHaveLength(2);
    expect(
      r.matches[0].sides.every((s) => teams.some((t) => t.join() === s.join())),
    ).toBe(true);
  });
  it('rejects duplicate or missing fixed team players', () => {
    expect(() =>
      generateRound(
        {
          ...league,
          format: 'Fixed Doubles',
          teams: [
            ['p0', 'p1'],
            ['p0', 'p3'],
          ],
        },
        players(4),
        [],
        [],
        date,
      ),
    ).toThrow(/unique fixed team/);
  });
  it('rejects insufficient players and archived leagues', () => {
    expect(() => generateRound(league, players(3), [], [], date)).toThrow(
      /At least 4/,
    );
    expect(() =>
      generateRound({ ...league, archived: true }, players(8), [], [], date),
    ).toThrow(/Restore/);
  });
});
describe('score validation', () => {
  it.each([[[11, 9]], [[12, 10]], [[18, 16]]])(
    'accepts legal win-by-two game %j',
    (...g) => {
      expect(
        validateScores(
          g.map(([a, b]): Game => [a, b]),
          league,
        ),
      ).toBeNull();
    },
  );
  it.each([
    [[10, 8]],
    [[11, 10]],
    [[12, 8]],
    [[11, 11]],
    [[-1, 11]],
    [[11.5, 8]],
    [[NaN, 8]],
  ])('rejects invalid single game %j', (...g) => {
    expect(
      validateScores(
        g.map(([a, b]): Game => [a, b]),
        league,
      ),
    ).toBeTruthy();
  });
  it('supports 15 points and win by one', () => {
    expect(
      validateScores([[15, 14]], { scoring: '15', winBy2: false }),
    ).toBeNull();
    expect(
      validateScores([[16, 15]], { scoring: '15', winBy2: false }),
    ).toBeNull();
    expect(
      validateScores([[15, 13]], { scoring: '15', winBy2: true }),
    ).toBeNull();
    expect(
      validateScores([[11, 9]], { scoring: '15', winBy2: true }),
    ).toBeTruthy();
  });
  it('requires a completed best-of-three series', () => {
    const l = { ...league, scoring: 'best3' as const };
    expect(
      validateScores(
        [
          [11, 7],
          [11, 9],
        ],
        l,
      ),
    ).toBeNull();
    expect(
      validateScores(
        [
          [9, 11],
          [11, 9],
          [12, 10],
        ],
        l,
      ),
    ).toBeNull();
    expect(
      validateScores(
        [
          [11, 8],
          [9, 11],
        ],
        l,
      ),
    ).toBeTruthy();
    expect(
      validateScores(
        [
          [11, 8],
          [11, 9],
          [11, 9],
        ],
        l,
      ),
    ).toBeTruthy();
    expect(validateScores([[11, 8]], l)).toBeTruthy();
    expect(validateScores([], l)).toBeTruthy();
  });
});
const match = (
  games: Game[],
  sides: Match['sides'] = [
    ['p0', 'p1'],
    ['p2', 'p3'],
  ],
): Match => ({
  id: crypto.randomUUID(),
  leagueId: 'l',
  round: 1,
  court: 1,
  date,
  sides,
  games,
});
describe('standings', () => {
  it('credits both doubles players and excludes unplayed / other leagues', () => {
    const matches = [
      match([[11, 7]]),
      match([]),
      { ...match([[0, 11]]), leagueId: 'other' },
    ];
    const s = calculateStandings(league, players(4), matches);
    expect(s[0]).toMatchObject({
      id: 'p0',
      mp: 1,
      wins: 1,
      losses: 0,
      pf: 11,
      pa: 7,
      diff: 4,
      pct: 1,
    });
    expect(s.find((r) => r.id === 'p2')).toMatchObject({
      mp: 1,
      wins: 0,
      losses: 1,
      pf: 7,
      pa: 11,
      diff: -4,
      pct: 0,
    });
  });
  it('sorts by win percent, differential and total points', () => {
    const l = { ...league, format: 'Singles' as const };
    const matches = [
      match([[11, 8]], [['p0'], ['p1']]),
      match([[15, 12]], [['p2'], ['p3']]),
    ];
    expect(calculateStandings(l, players(4), matches).map((r) => r.id)).toEqual(
      ['p2', 'p0', 'p3', 'p1'],
    );
  });
  it('sums points across best-of-three while awarding a single match win', () => {
    const s = calculateStandings({ ...league, scoring: 'best3' }, players(4), [
      match([
        [11, 5],
        [8, 11],
        [11, 9],
      ]),
    ]);
    expect(s[0]).toMatchObject({ mp: 1, wins: 1, pf: 30, pa: 25, diff: 5 });
  });
  it('aggregates fixed partners as a team', () => {
    const l = {
      ...league,
      format: 'Fixed Doubles' as const,
      teams: [
        ['p0', 'p1'],
        ['p2', 'p3'],
      ],
    };
    const s = calculateStandings(l, players(4), [match([[11, 3]])]);
    expect(s).toHaveLength(2);
    expect(s[0]).toMatchObject({ id: 'p0|p1', mp: 1, pf: 11, pa: 3 });
  });
  it('credits the original fixed team after a substitute swap', () => {
    const l = {
      ...league,
      format: 'Fixed Doubles' as const,
      teams: [
        ['p0', 'p1'],
        ['p2', 'p3'],
      ],
    };
    const m = {
      ...match(
        [[11, 5]],
        [
          ['p4', 'p1'],
          ['p2', 'p3'],
        ],
      ),
      standingSides: [
        ['p0', 'p1'],
        ['p2', 'p3'],
      ] as Match['sides'],
    };
    const s = calculateStandings(l, players(5), [m]);
    expect(s).toHaveLength(2);
    expect(s[0]).toMatchObject({ id: 'p0|p1', wins: 1, pf: 11 });
  });
});
describe('storage and CSV', () => {
  it('seeds once and persists edits across reloads', () => {
    const d = repository.load();
    expect(d.players.length).toBeGreaterThanOrEqual(16);
    expect(d.rounds).toHaveLength(2);
    d.players[0].name = 'Changed';
    repository.save(d);
    expect(repository.load().players[0].name).toBe('Changed');
  });
  it('preserves corrupt data for recovery', () => {
    localStorage.setItem(STORAGE_KEY, '{"version":99}');
    expect(() => repository.load()).toThrow();
    expect(localStorage.getItem(STORAGE_KEY)).toBe('{"version":99}');
  });
  it('round-trips quoted names and league membership', () => {
    const d = createDemoData();
    d.players[0].name = 'Alex, "AJ" Morgan';
    const csv = Papa.unparse(rosterRows(d.players, d.leagues));
    const imported = parseRoster(csv, d.leagues);
    expect(imported[0].name).toBe(d.players[0].name);
    expect(imported[0].leagueIds).toEqual(['social']);
  });
  it('validates whole CSV before import', () => {
    expect(() => parseRoster('name,rating\nGood,3.5\nBad,wat', [])).toThrow(
      /Row 3/,
    );
    expect(() => parseRoster('email\na@b.com', [])).toThrow(/name column/);
    expect(() => parseRoster('name,leagues\nAlex,Unknown', [])).toThrow(
      /unknown league/,
    );
  });
});
