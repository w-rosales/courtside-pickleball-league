import { useState, type FormEvent, type ReactNode } from 'react';
import type { Announcement, League, Player, Game, Match } from '../types';
import { validateScores } from '../services/scores';
export function Field({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
    </label>
  );
}
export function LeagueForm({
  league,
  players,
  onSave,
  onCancel,
}: {
  league?: League;
  players: Player[];
  onSave: (l: League) => void;
  onCancel: () => void;
}) {
  const [l, set] = useState<League>(
    league ?? {
      id: crypto.randomUUID(),
      name: '',
      tier: '3.0–3.5',
      format: 'Rotating Doubles',
      scoring: '11',
      winBy2: true,
      courts: 3,
      archived: false,
      teams: [],
    },
  );
  const members = players.filter(
    (p) => p.status === 'Active' && p.leagueIds.includes(l.id),
  );
  const [error, setError] = useState('');
  function submit(e: FormEvent) {
    e.preventDefault();
    if (l.format === 'Fixed Doubles') {
      const flat = l.teams.flat().filter(Boolean);
      if (
        flat.length !== members.length ||
        new Set(flat).size !== flat.length ||
        l.teams.some(
          (t) =>
            t.length !== 2 || t.some((id) => !members.some((p) => p.id === id)),
        )
      ) {
        setError(
          'Pair every active league player exactly once. Add players to this league first if needed.',
        );
        return;
      }
    }
    onSave({ ...l, name: l.name.trim() });
  }
  return (
    <form onSubmit={submit}>
      <Field label="League name">
        <input
          required
          maxLength={80}
          value={l.name}
          onChange={(e) => set({ ...l, name: e.target.value })}
        />
      </Field>
      <div className="form-grid">
        <Field label="Skill tier / rating range">
          <input
            required
            value={l.tier}
            onChange={(e) => set({ ...l, tier: e.target.value })}
          />
        </Field>
        <Field label="Available courts">
          <input
            type="number"
            min="1"
            max="30"
            required
            value={l.courts}
            onChange={(e) => set({ ...l, courts: Number(e.target.value) })}
          />
        </Field>
      </div>
      <Field label="League format">
        <select
          value={l.format}
          onChange={(e) =>
            set({ ...l, format: e.target.value as League['format'] })
          }
        >
          <option>Rotating Doubles</option>
          <option>Fixed Doubles</option>
          <option>Singles</option>
        </select>
      </Field>
      <Field label="Scoring format">
        <select
          value={l.scoring}
          onChange={(e) =>
            set({ ...l, scoring: e.target.value as League['scoring'] })
          }
        >
          <option value="11">Single game to 11</option>
          <option value="15">Single game to 15</option>
          <option value="best3">Best of 3 to 11</option>
        </select>
      </Field>
      <label className="check">
        <input
          type="checkbox"
          checked={l.winBy2}
          onChange={(e) => set({ ...l, winBy2: e.target.checked })}
        />{' '}
        Win by two points
      </label>
      {l.format === 'Fixed Doubles' && (
        <section className="team-editor">
          <h3>Fixed team pairings</h3>
          <p className="muted">
            Add active members to the league in Players, then pair them here.
          </p>
          {l.teams.map((team, i) => (
            <div className="team-row" key={i}>
              {[0, 1].map((j) => (
                <select
                  aria-label={`Team ${i + 1} player ${j + 1}`}
                  key={j}
                  value={team[j] || ''}
                  onChange={(e) =>
                    set({
                      ...l,
                      teams: l.teams.map((t, k) =>
                        k === i
                          ? [
                              j === 0 ? e.target.value : t[0],
                              j === 1 ? e.target.value : t[1],
                            ]
                          : t,
                      ),
                    })
                  }
                >
                  <option value="">Choose player</option>
                  {members.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              ))}
              <button
                type="button"
                className="text-danger"
                onClick={() =>
                  set({ ...l, teams: l.teams.filter((_, k) => k !== i) })
                }
              >
                Remove
              </button>
            </div>
          ))}
          <button
            type="button"
            className="button secondary"
            onClick={() => set({ ...l, teams: [...l.teams, ['', '']] })}
          >
            Add team
          </button>
        </section>
      )}
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <footer className="form-actions">
        <button type="button" className="button secondary" onClick={onCancel}>
          Cancel
        </button>
        <button className="button primary">Save league</button>
      </footer>
    </form>
  );
}
export function PlayerForm({
  player,
  leagues,
  onSave,
  onCancel,
}: {
  player?: Player;
  leagues: League[];
  onSave: (p: Player) => void;
  onCancel: () => void;
}) {
  const [p, set] = useState<Player>(
    player ?? {
      id: crypto.randomUUID(),
      name: '',
      email: '',
      phone: '',
      rating: 3.5,
      status: 'Active',
      leagueIds: [],
    },
  );
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSave({ ...p, name: p.name.trim() });
      }}
    >
      <Field label="Full name">
        <input
          required
          maxLength={80}
          value={p.name}
          onChange={(e) => set({ ...p, name: e.target.value })}
        />
      </Field>
      <div className="form-grid">
        <Field label="Email">
          <input
            type="email"
            value={p.email}
            onChange={(e) => set({ ...p, email: e.target.value })}
          />
        </Field>
        <Field label="Phone">
          <input
            type="tel"
            value={p.phone}
            onChange={(e) => set({ ...p, phone: e.target.value })}
          />
        </Field>
        <Field label="Skill rating">
          <input
            type="number"
            required
            min="1"
            max="8"
            step="0.01"
            value={p.rating}
            onChange={(e) => set({ ...p, rating: Number(e.target.value) })}
          />
        </Field>
        <Field label="Availability">
          <select
            value={p.status}
            onChange={(e) =>
              set({ ...p, status: e.target.value as Player['status'] })
            }
          >
            <option>Active</option>
            <option>Sub</option>
            <option>Inactive</option>
          </select>
        </Field>
      </div>
      <fieldset>
        <legend>Assigned leagues</legend>
        {leagues
          .filter((l) => !l.archived)
          .map((l) => (
            <label className="check" key={l.id}>
              <input
                type="checkbox"
                checked={p.leagueIds.includes(l.id)}
                onChange={(e) =>
                  set({
                    ...p,
                    leagueIds: e.target.checked
                      ? [...p.leagueIds, l.id]
                      : p.leagueIds.filter((id) => id !== l.id),
                  })
                }
              />
              {l.name}
            </label>
          ))}
      </fieldset>
      <footer className="form-actions">
        <button type="button" className="button secondary" onClick={onCancel}>
          Cancel
        </button>
        <button className="button primary">Save player</button>
      </footer>
    </form>
  );
}
export function AnnouncementForm({
  announcement,
  leagues,
  onSave,
  onCancel,
}: {
  announcement?: Announcement;
  leagues: League[];
  onSave: (a: Announcement) => void;
  onCancel: () => void;
}) {
  const [a, set] = useState<Announcement>(
    announcement ?? {
      id: crypto.randomUUID(),
      title: '',
      body: '',
      category: 'General',
      leagueId: '',
      pinned: false,
      createdAt: new Date().toISOString(),
    },
  );
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSave({ ...a, title: a.title.trim(), body: a.body.trim() });
      }}
    >
      <Field label="Title">
        <input
          required
          maxLength={120}
          value={a.title}
          onChange={(e) => set({ ...a, title: e.target.value })}
        />
      </Field>
      <Field label="Message">
        <textarea
          required
          rows={5}
          maxLength={3000}
          value={a.body}
          onChange={(e) => set({ ...a, body: e.target.value })}
        />
      </Field>
      <div className="form-grid">
        <Field label="Category">
          <select
            value={a.category}
            onChange={(e) =>
              set({
                ...a,
                category: e.target.value as Announcement['category'],
              })
            }
          >
            {['General', 'Weather', 'Schedule', 'Tournament'].map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </Field>
        <Field label="Audience">
          <select
            value={a.leagueId}
            onChange={(e) => set({ ...a, leagueId: e.target.value })}
          >
            <option value="">Club-wide</option>
            {leagues.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <label className="check">
        <input
          type="checkbox"
          checked={a.pinned}
          onChange={(e) => set({ ...a, pinned: e.target.checked })}
        />{' '}
        Pin to top of feed
      </label>
      <footer className="form-actions">
        <button type="button" className="button secondary" onClick={onCancel}>
          Cancel
        </button>
        <button className="button primary">
          {announcement ? 'Save announcement' : 'Post announcement'}
        </button>
      </footer>
    </form>
  );
}
export function ScoreForm({
  match,
  league,
  names,
  onSave,
  onCancel,
}: {
  match: Match;
  league: League;
  names: (ids: string[]) => string;
  onSave: (games: Game[]) => void;
  onCancel: () => void;
}) {
  const [scores, set] = useState<string[][]>(() =>
    Array.from({ length: league.scoring === 'best3' ? 3 : 1 }, (_, i) =>
      match.games[i] ? match.games[i].map(String) : ['', ''],
    ),
  );
  const [error, setError] = useState('');
  function submit(e: FormEvent) {
    e.preventDefault();
    const entered = scores.filter((s, i) => i < 2 || s.some(Boolean));
    if (entered.some((s) => s.some((v) => v === ''))) {
      setError('Complete both scores for each game.');
      return;
    }
    const games = entered.map((g) => g.map(Number) as Game);
    const err = validateScores(games, league);
    if (err) {
      setError(err);
      return;
    }
    onSave(games);
  }
  return (
    <form onSubmit={submit}>
      <p className="muted">
        {league.scoring === 'best3'
          ? 'Best of 3 to 11. Leave game 3 blank for a 2–0 win.'
          : `Single game to ${league.scoring}.`}{' '}
        {league.winBy2 ? 'Win by 2.' : 'Win by 1.'}
      </p>
      <div className="score-heading">
        <span>{names(match.sides[0])}</span>
        <span>{names(match.sides[1])}</span>
      </div>
      {scores.map((g, i) => (
        <div className="score-row" key={i}>
          <span>Game {i + 1}</span>
          {g.map((s, j) => (
            <input
              aria-label={`Game ${i + 1} side ${j + 1}`}
              key={j}
              type="number"
              min="0"
              step="1"
              value={s}
              onChange={(e) =>
                set(
                  scores.map((v, k) =>
                    k === i
                      ? v.map((x, n) => (n === j ? e.target.value : x))
                      : v,
                  ),
                )
              }
            />
          ))}
        </div>
      ))}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <footer className="form-actions">
        <button type="button" className="button secondary" onClick={onCancel}>
          Cancel
        </button>
        <button className="button primary">Save result</button>
      </footer>
    </form>
  );
}
