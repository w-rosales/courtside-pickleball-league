import { useEffect, useState, type ReactNode } from 'react';
import {
  ArrowUpRight,
  LayoutDashboard,
  Trophy,
  Users,
  CalendarDays,
  BarChart3,
  Megaphone,
  Plus,
  ChevronDown,
  Search,
  Download,
  Upload,
  Pin,
  MoreHorizontal,
  ArrowRight,
  MapPin,
  Clock,
  Check,
  RotateCcw,
  Menu,
  X,
  Leaf,
  CloudSun,
  Pencil,
  Trash2,
  Archive,
  Activity,
} from 'lucide-react';
import type { Announcement, ClubData, League, Match, Player } from './types';
import { repository, STORAGE_KEY } from './services/storage';
import { generateRound } from './services/scheduling';
import { calculateStandings } from './services/standings';
import { downloadCsv, parseRoster, rosterRows } from './services/csv';
import { Modal } from './components/Modal';
import {
  AnnouncementForm,
  Field,
  LeagueForm,
  PlayerForm,
  ScoreForm,
} from './components/Forms';
const pages = [
  'Dashboard',
  'Leagues',
  'Players',
  'Schedule',
  'Standings',
  'Announcements',
] as const;
type Page = (typeof pages)[number];
const icons = [
  LayoutDashboard,
  Trophy,
  Users,
  CalendarDays,
  BarChart3,
  Megaphone,
];
type Editor =
  | { type: 'league'; item?: League }
  | { type: 'player'; item?: Player }
  | { type: 'announcement'; item?: Announcement }
  | { type: 'score'; item: Match }
  | { type: 'swap'; match: Match; id: string }
  | { type: 'generate' }
  | { type: 'confirm'; title: string; body: string; action: () => void };
const dateLabel = (date: string) =>
  new Date(date).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  });
const timeLabel = (date: string) =>
  new Date(date).toLocaleTimeString(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  });
const scoringLabel = (l: League) =>
  l.scoring === 'best3' ? 'Best of 3 to 11' : `Game to ${l.scoring}`;
function Badge({
  children,
  tone = 'green',
}: {
  children: ReactNode;
  tone?: string;
}) {
  return <span className={`badge ${tone}`}>{children}</span>;
}
function Empty({ children }: { children: ReactNode }) {
  return (
    <div className="empty">
      <Leaf size={30} />
      <p>{children}</p>
    </div>
  );
}
export default function App() {
  const [initial] = useState(() => {
    try {
      return { data: repository.load(), error: '' };
    } catch {
      return {
        data: null,
        error:
          'Your saved data could not be loaded. Storage may be unavailable or the saved file is invalid. Export the saved data before resetting.',
      };
    }
  });
  const [data, setData] = useState<ClubData | null>(initial.data);
  const [error, setError] = useState(initial.error);
  const [notice, setNotice] = useState('');
  const [page, setPage] = useState<Page>('Dashboard');
  const [selected, setSelected] = useState(
    initial.data?.leagues.find((l) => !l.archived)?.id ?? '',
  );
  const [editor, setEditor] = useState<Editor | null>(null);
  const [mobile, setMobile] = useState(false);
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  const [rating, setRating] = useState('');
  const [rosterLeague, setRosterLeague] = useState('');
  const [showArchived, setShowArchived] = useState(false);
  const [roundDate, setRoundDate] = useState('');
  const [subId, setSubId] = useState('');
  useEffect(() => {
    if (!notice) return;
    const id = setTimeout(() => setNotice(''), 4500);
    return () => clearTimeout(id);
  }, [notice]);
  useEffect(() => {
    const listener = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY) {
        try {
          const d = repository.load();
          setData(d);
          setNotice('Club data updated in another tab.');
          setEditor(null);
        } catch {
          setError('Could not reload data updated in another tab.');
        }
      }
    };
    window.addEventListener('storage', listener);
    return () => window.removeEventListener('storage', listener);
  }, []);
  const close = () => setEditor(null);
  function save(next: ClubData, message: string) {
    try {
      repository.save(next);
      setData(next);
      setError('');
      setNotice(message);
      setEditor(null);
      return true;
    } catch {
      setError(
        'Could not save. Browser storage may be full or disabled. Your changes have not been applied.',
      );
      return false;
    }
  }
  function reset() {
    try {
      const next = repository.reset();
      setData(next);
      setSelected(next.leagues[0].id);
      setError('');
      setEditor(null);
      setNotice('Demo data restored.');
    } catch {
      setError(
        'Browser storage is unavailable. Enable local storage and try again.',
      );
    }
  }
  const confirm = (title: string, body: string, action: () => void) =>
    setEditor({ type: 'confirm', title, body, action });
  if (!data)
    return (
      <main className="recovery">
        <h1>CourtSide</h1>
        <p role="alert">{error}</p>
        <button
          className="button secondary"
          onClick={() => {
            const raw = localStorage.getItem(STORAGE_KEY) ?? '';
            const a = document.createElement('a');
            a.href = URL.createObjectURL(
              new Blob([raw], { type: 'application/json' }),
            );
            a.download = 'courtside-recovery.json';
            a.click();
            URL.revokeObjectURL(a.href);
          }}
        >
          Export saved data
        </button>
        <button
          className="button primary"
          onClick={() =>
            confirm(
              'Reset saved data?',
              'This replaces saved club data with a fresh demo.',
              reset,
            )
          }
        >
          Reset demo data
        </button>
        {editor?.type === 'confirm' && (
          <Modal title={editor.title} onClose={close}>
            <p>{editor.body}</p>
            <button className="button danger" onClick={editor.action}>
              Confirm reset
            </button>
          </Modal>
        )}
      </main>
    );
  const league =
    data.leagues.find((l) => l.id === selected) ??
    data.leagues.find((l) => !l.archived) ??
    data.leagues[0];
  const leagueMatches = data.matches.filter((m) => m.leagueId === league?.id);
  const completed = leagueMatches.filter((m) => m.games.length);
  const pending = leagueMatches
    .filter((m) => !m.games.length)
    .sort((a, b) => a.date.localeCompare(b.date) || a.court - b.court);
  const names = (ids: string[]) =>
    ids
      .map(
        (id) => data.players.find((p) => p.id === id)?.name ?? 'Former member',
      )
      .join(' & ');
  const playerName = (id: string) => names([id]);
  const announcements = [...data.announcements].sort(
    (a, b) =>
      Number(b.pinned) - Number(a.pinned) ||
      b.createdAt.localeCompare(a.createdAt),
  );
  const currentAnnouncements = announcements.filter(
    (a) => !a.leagueId || a.leagueId === league?.id,
  );
  const standings = league
    ? calculateStandings(league, data.players, data.matches)
    : [];
  const navigate = (p: Page) => {
    setPage(p);
    setMobile(false);
  };
  const generate = () => {
    setRoundDate(
      new Date(Date.now() - new Date().getTimezoneOffset() * 60000)
        .toISOString()
        .slice(0, 16),
    );
    setEditor({ type: 'generate' });
  };
  const thisWeek = (() => {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
    const end = new Date(start);
    end.setDate(end.getDate() + 7);
    return data.matches.filter(
      (m) =>
        !m.games.length && new Date(m.date) >= start && new Date(m.date) < end,
    ).length;
  })();
  function saveLeague(l: League) {
    if (data!.matches.some((m) => m.leagueId === l.id)) {
      const old = data!.leagues.find((x) => x.id === l.id)!;
      if (
        old.format !== l.format ||
        old.scoring !== l.scoring ||
        old.winBy2 !== l.winBy2
      ) {
        setError(
          'Format and scoring are locked once rounds exist. Create a new league for different rules.',
        );
        return;
      }
    }
    if (
      save(
        {
          ...data!,
          leagues: data!.leagues.some((x) => x.id === l.id)
            ? data!.leagues.map((x) => (x.id === l.id ? l : x))
            : [...data!.leagues, l],
        },
        'League saved.',
      )
    )
      setSelected(l.id);
  }
  function removePlayer(p: Player) {
    if (
      data!.matches.some(
        (m) => !m.games.length && m.sides.flat().includes(p.id),
      )
    ) {
      setError(
        'This player has an unplayed match. Swap them out before removing them.',
      );
      return;
    }
    confirm(
      'Remove player?',
      `Remove ${p.name} from the club roster? Historical results remain, with their name shown as Former member.`,
      () =>
        save(
          {
            ...data!,
            players: data!.players.filter((x) => x.id !== p.id),
            leagues: data!.leagues.map((l) => ({
              ...l,
              teams: l.teams.filter((t) => !t.includes(p.id)),
            })),
          },
          'Player removed.',
        ),
    );
  }
  function resultsExport() {
    downloadCsv(
      'courtside-match-results.csv',
      leagueMatches.map((m) => ({
        Round: m.round,
        Court: m.court,
        Date: m.date,
        'Side A': names(m.sides[0]),
        'Side B': names(m.sides[1]),
        Scores: m.games.map((g) => g.join('–')).join('; '),
        Status: m.games.length ? 'Completed' : 'Scheduled',
      })),
    );
  }
  const matchCard = (m: Match, compact = false) => (
    <article className={`match-card ${compact ? 'compact' : ''}`} key={m.id}>
      <div className="match-meta">
        <span>
          <span className="court-dot" /> Court {m.court}
        </span>
        <Badge tone={m.games.length ? 'green' : 'gray'}>
          {m.games.length ? 'Completed' : 'Scheduled'}
        </Badge>
      </div>
      <div className="match-teams">
        {m.sides.map((side, i) => (
          <div key={i} className="match-side">
            <div className="side-players">
              {side.map((id) => (
                <button
                  key={id}
                  className="player-chip"
                  disabled={!!m.games.length || league?.archived}
                  title={!m.games.length ? 'Swap player' : ''}
                  onClick={() => {
                    setSubId('');
                    setEditor({ type: 'swap', match: m, id });
                  }}
                >
                  <span className="avatar small">
                    {playerName(id)
                      .split(' ')
                      .map((s) => s[0])
                      .slice(0, 2)
                      .join('')}
                  </span>
                  {playerName(id)}
                </button>
              ))}
            </div>
            <strong className="match-score">
              {m.games.length ? m.games.map((g) => g[i]).join(' / ') : '—'}
            </strong>
          </div>
        ))}
      </div>
      <footer>
        <span>
          <Clock size={13} />
          {timeLabel(m.date)} <span className="dot-sep">·</span> Round {m.round}
        </span>
        <button
          className="text-button"
          disabled={league?.archived}
          onClick={() => setEditor({ type: 'score', item: m })}
        >
          {m.games.length ? 'Edit result' : 'Enter score'}
          <ArrowUpRight size={14} />
        </button>
      </footer>
    </article>
  );
  const announcementCard = (a: Announcement, manage = false) => (
    <article key={a.id} className="announcement-card">
      <div className={`announcement-icon ${a.category.toLowerCase()}`}>
        {a.category === 'Weather' ? (
          <CloudSun size={21} />
        ) : a.category === 'Schedule' ? (
          <CalendarDays size={21} />
        ) : (
          <Megaphone size={21} />
        )}
      </div>
      <div className="announcement-content">
        <div className="inline-meta">
          <Badge tone={a.category === 'Weather' ? 'amber' : 'gray'}>
            {a.category}
          </Badge>
          <span>
            {dateLabel(a.createdAt)} · {timeLabel(a.createdAt)}
          </span>
          {a.pinned && <Pin size={13} />}
        </div>
        <h3>{a.title}</h3>
        <p>{a.body}</p>
        <small>
          {data.leagues.find((l) => l.id === a.leagueId)?.name ??
            'All club members'}
        </small>
        {manage && (
          <div className="item-actions">
            <button
              onClick={() => setEditor({ type: 'announcement', item: a })}
            >
              <Pencil size={14} />
              Edit
            </button>
            <button
              onClick={() =>
                save(
                  {
                    ...data,
                    announcements: data.announcements.map((x) =>
                      x.id === a.id ? { ...x, pinned: !x.pinned } : x,
                    ),
                  },
                  a.pinned ? 'Announcement unpinned.' : 'Announcement pinned.',
                )
              }
            >
              <Pin size={14} />
              {a.pinned ? 'Unpin' : 'Pin'}
            </button>
            <button
              className="text-danger"
              onClick={() =>
                confirm('Delete announcement?', `Delete “${a.title}”?`, () =>
                  save(
                    {
                      ...data,
                      announcements: data.announcements.filter(
                        (x) => x.id !== a.id,
                      ),
                    },
                    'Announcement deleted.',
                  ),
                )
              }
            >
              <Trash2 size={14} />
              Delete
            </button>
          </div>
        )}
      </div>
    </article>
  );
  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobile ? 'open' : ''}`}>
        <a
          className="brand"
          href="#"
          onClick={(e) => {
            e.preventDefault();
            navigate('Dashboard');
          }}
        >
          <span className="brand-mark">
            C<span>•</span>
          </span>
          <span>
            CourtSide<small>LEAGUE MANAGER</small>
          </span>
        </a>
        <button
          className="mobile-close icon-button"
          aria-label="Close navigation"
          onClick={() => setMobile(false)}
        >
          <X />
        </button>
        <div className="club-switch">
          <span className="club-avatar">RC</span>
          <div>
            Riverside Pickleball<small>Club workspace</small>
          </div>
          <ChevronDown size={15} />
        </div>
        <p className="nav-label">CLUB MANAGEMENT</p>
        <nav aria-label="Main navigation">
          {pages.map((p, i) => {
            const Icon = icons[i];
            return (
              <button
                key={p}
                aria-current={p === page ? 'page' : undefined}
                className={p === page ? 'active' : ''}
                onClick={() => navigate(p)}
              >
                <Icon size={19} />
                {p}
                {p === 'Announcements' && (
                  <span className="nav-count">{data.announcements.length}</span>
                )}
              </button>
            );
          })}
        </nav>
        <div className="sidebar-bottom">
          <div className="season-card">
            <span className="live-dot" /> LET’S PLAY
            <h3>
              A good day for
              <br />a great game.
            </h3>
            <p>
              Your club. Your community.
              <br />
              All in one place.
            </p>
            <span className="mini-court" />
          </div>
          <button
            className="reset-button"
            onClick={() =>
              confirm(
                'Reset demo data?',
                'This will replace all leagues, players, matches and announcements in this browser. This cannot be undone.',
                reset,
              )
            }
          >
            <RotateCcw size={16} />
            Reset demo data
          </button>
          <div className="profile">
            <span className="avatar">CD</span>
            <div>
              Club Director<small>Workspace administrator</small>
            </div>
            <MoreHorizontal size={18} />
          </div>
        </div>
      </aside>
      {mobile && (
        <button
          className="nav-overlay"
          aria-label="Close navigation"
          onClick={() => setMobile(false)}
        />
      )}
      <div className="main-shell">
        <header className="topbar">
          <div className="breadcrumbs">
            <button
              className="mobile-menu icon-button"
              aria-label="Open navigation"
              onClick={() => setMobile(true)}
            >
              <Menu />
            </button>
            <span>Club workspace</span>
            <span>/</span>
            <strong>{page}</strong>
          </div>
          <div className="topbar-right">
            <span className="local-status">
              <span className="live-dot" />
              Saved on this device
            </span>
            <span className="avatar tiny">CD</span>
          </div>
        </header>
        <main id="main-content">
          <div className="page-heading">
            <div>
              <div className="eyebrow">RIVERSIDE PICKLEBALL CLUB</div>
              <h1>
                {page === 'Dashboard'
                  ? 'Your club, at a glance.'
                  : page === 'Leagues'
                    ? 'A league for every player.'
                    : page === 'Players'
                      ? 'Good people. Great games.'
                      : page === 'Schedule'
                        ? 'Let’s get on court.'
                        : page === 'Standings'
                          ? 'Every point counts.'
                          : 'Keep your club in the loop.'}
              </h1>
              <p>
                {page === 'Dashboard'
                  ? `Here’s what’s happening on and around the courts.`
                  : page === 'Leagues'
                    ? 'Set the format. Build the community. Let the games begin.'
                    : page === 'Players'
                      ? 'Manage your members and keep your rosters ready to play.'
                      : page === 'Schedule'
                        ? 'Organize rounds, assign courts, and record every rally.'
                        : page === 'Standings'
                          ? 'Follow the season, from the first serve to the final point.'
                          : 'The latest news, updates, and a few things worth sharing.'}
              </p>
            </div>
            {page === 'Dashboard' ? (
              <div className="today">
                <CalendarDays size={16} />
                {new Date().toLocaleDateString(undefined, {
                  weekday: 'short',
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric',
                })}
              </div>
            ) : (
              <button
                className="button primary"
                onClick={() =>
                  page === 'Leagues'
                    ? setEditor({ type: 'league' })
                    : page === 'Players'
                      ? setEditor({ type: 'player' })
                      : page === 'Announcements'
                        ? setEditor({ type: 'announcement' })
                        : page === 'Schedule'
                          ? generate()
                          : downloadCsv(
                              'courtside-standings.csv',
                              standings.map((r, i) => ({
                                Rank: i + 1,
                                Name: r.name,
                                MP: r.mp,
                                W: r.wins,
                                L: r.losses,
                                'Win %': (r.pct * 100).toFixed(1),
                                PF: r.pf,
                                PA: r.pa,
                                Diff: r.diff,
                              })),
                            )
                }
              >
                {page === 'Standings' ? (
                  <Download size={16} />
                ) : (
                  <Plus size={17} />
                )}{' '}
                {page === 'Leagues'
                  ? 'New league'
                  : page === 'Players'
                    ? 'Add player'
                    : page === 'Announcements'
                      ? 'Post announcement'
                      : page === 'Schedule'
                        ? 'Generate round'
                        : 'Export standings'}
              </button>
            )}
          </div>
          {error && (
            <div className="error-banner" role="alert">
              {error}
              <button aria-label="Dismiss error" onClick={() => setError('')}>
                <X size={18} />
              </button>
            </div>
          )}
          {page === 'Dashboard' && (
            <>
              <section className="kpi-grid">
                {[
                  {
                    label: 'Active leagues',
                    value: data.leagues.filter((l) => !l.archived).length,
                    icon: Trophy,
                    note: 'A format for everyone',
                    color: 'green',
                  },
                  {
                    label: 'Registered players',
                    value: data.players.length,
                    icon: Users,
                    note: `${data.players.filter((p) => p.status === 'Active').length} active and ready to play`,
                    color: 'blue',
                  },
                  {
                    label: 'Matches this week',
                    value: thisWeek,
                    icon: CalendarDays,
                    note: 'Scheduled across the club',
                    color: 'orange',
                  },
                  {
                    label: 'Completion rate',
                    value: `${data.matches.length ? Math.round((data.matches.filter((m) => m.games.length).length / data.matches.length) * 100) : 0}%`,
                    icon: Activity,
                    note: `${data.matches.filter((m) => m.games.length).length} of ${data.matches.length} matches completed`,
                    color: 'purple',
                  },
                ].map((k) => (
                  <article className="kpi-card" key={k.label}>
                    <div className="kpi-top">
                      <span>{k.label}</span>
                      <span className={`kpi-icon ${k.color}`}>
                        <k.icon size={18} />
                      </span>
                    </div>
                    <strong>{k.value}</strong>
                    <small>{k.note}</small>
                  </article>
                ))}
              </section>
              <section className="welcome-banner">
                <div>
                  <div className="eyebrow">LESS ADMIN. MORE COURT TIME.</div>
                  <h2>Make room for the next great rally.</h2>
                  <p>
                    Your next round is just a click away. We’ll handle the
                    pairings.
                  </p>
                  <button className="button lime" onClick={generate}>
                    Generate a round <ArrowUpRight size={17} />
                  </button>
                </div>
                <div className="court-art" aria-hidden="true">
                  <div className="court-lines">
                    <i />
                    <b />
                  </div>
                  <span className="ball">···</span>
                  <span className="art-caption">SEE YOU ON COURT ↗</span>
                </div>
              </section>
              <div className="quick-actions">
                <span>QUICK ACTIONS</span>
                {[
                  {
                    text: 'New league',
                    fn: () => setEditor({ type: 'league' }),
                    Icon: Trophy,
                  },
                  {
                    text: 'Add player',
                    fn: () => setEditor({ type: 'player' }),
                    Icon: Users,
                  },
                  { text: 'Generate round', fn: generate, Icon: CalendarDays },
                  {
                    text: 'Post announcement',
                    fn: () => setEditor({ type: 'announcement' }),
                    Icon: Megaphone,
                  },
                ].map((a) => (
                  <button key={a.text} onClick={a.fn}>
                    <a.Icon size={17} />
                    {a.text}
                    <Plus size={14} />
                  </button>
                ))}
              </div>
              <div className="dashboard-columns">
                <section>
                  <div className="section-heading">
                    <div>
                      <h2>
                        Up next on court{' '}
                        <span className="count">{pending.length}</span>
                      </h2>
                      <p>Your upcoming matches, ready to play.</p>
                    </div>
                    <button
                      className="text-button"
                      onClick={() => navigate('Schedule')}
                    >
                      View schedule
                      <ArrowRight size={15} />
                    </button>
                  </div>
                  <div className="league-context">
                    <span className="live-dot" />
                    {league?.name ?? 'Choose a league'}
                    <select
                      aria-label="Dashboard league"
                      value={league?.id ?? ''}
                      onChange={(e) => setSelected(e.target.value)}
                    >
                      {data.leagues
                        .filter((l) => !l.archived)
                        .map((l) => (
                          <option key={l.id} value={l.id}>
                            {l.name}
                          </option>
                        ))}
                    </select>
                  </div>
                  <div className="upcoming-grid">
                    {pending.slice(0, 2).map((m) => matchCard(m, true))}
                  </div>
                  {!pending.length && (
                    <Empty>
                      No upcoming matches. Generate a round to get started.
                    </Empty>
                  )}
                  <div className="season-summary">
                    <Trophy size={20} />
                    <div>
                      <strong>The season is taking shape.</strong>
                      <p>See who’s moving up the leaderboard.</p>
                    </div>
                    <button
                      className="icon-button"
                      aria-label="View standings"
                      onClick={() => navigate('Standings')}
                    >
                      <ArrowUpRight size={20} />
                    </button>
                  </div>
                </section>
                <section className="feed-panel">
                  <div className="section-heading">
                    <div>
                      <h2>Club noticeboard</h2>
                      <p>The word around the club.</p>
                    </div>
                    <button
                      className="icon-button"
                      aria-label="View announcements"
                      onClick={() => navigate('Announcements')}
                    >
                      <ArrowUpRight size={19} />
                    </button>
                  </div>
                  {currentAnnouncements
                    .slice(0, 3)
                    .map((a) => announcementCard(a))}
                  {!currentAnnouncements.length && (
                    <Empty>No announcements yet.</Empty>
                  )}
                  <button
                    className="feed-link"
                    onClick={() => navigate('Announcements')}
                  >
                    All announcements
                    <ArrowRight size={15} />
                  </button>
                </section>
              </div>
            </>
          )}
          {page === 'Leagues' && (
            <>
              <div className="view-toolbar">
                <span>
                  {data.leagues.filter((l) => !l.archived).length} active
                  leagues
                </span>
                <label className="check">
                  <input
                    type="checkbox"
                    checked={showArchived}
                    onChange={(e) => setShowArchived(e.target.checked)}
                  />
                  Show archived
                </label>
              </div>
              <div className="league-grid">
                {data.leagues
                  .filter((l) => showArchived || !l.archived)
                  .map((l) => (
                    <article className="league-card" key={l.id}>
                      <div className="league-card-top">
                        <span className="league-symbol">
                          <Trophy size={24} />
                        </span>
                        <Badge tone={l.archived ? 'gray' : 'green'}>
                          {l.archived ? 'Archived' : 'Active'}
                        </Badge>
                      </div>
                      <h2>{l.name}</h2>
                      <p>
                        {l.format === 'Rotating Doubles'
                          ? 'Round Robin · Rotating partners'
                          : l.format === 'Fixed Doubles'
                            ? 'Fixed-partner doubles'
                            : 'Singles round robin'}
                      </p>
                      <div className="league-details">
                        <span>
                          <Users size={16} />
                          {
                            data.players.filter((p) =>
                              p.leagueIds.includes(l.id),
                            ).length
                          }{' '}
                          players
                        </span>
                        <span>
                          <MapPin size={16} />
                          {l.courts} courts
                        </span>
                        <span>
                          <BarChart3 size={16} />
                          {l.tier}
                        </span>
                        <span>
                          <Check size={16} />
                          {scoringLabel(l)}
                        </span>
                      </div>
                      <div className="league-rules">
                        {l.winBy2 ? 'Win by 2' : 'Win by 1'} ·{' '}
                        {data.rounds.filter((r) => r.leagueId === l.id).length}{' '}
                        rounds generated
                      </div>
                      <footer>
                        <button
                          className="button secondary"
                          onClick={() => setEditor({ type: 'league', item: l })}
                        >
                          <Pencil size={14} />
                          Edit
                        </button>
                        <button
                          className="icon-button"
                          aria-label={`${l.archived ? 'Restore' : 'Archive'} ${l.name}`}
                          onClick={() =>
                            confirm(
                              l.archived
                                ? 'Restore league?'
                                : 'Archive league?',
                              l.archived
                                ? 'Return this league to active play?'
                                : 'The league and its results will be preserved. New rounds and scores will be disabled.',
                              () =>
                                save(
                                  {
                                    ...data,
                                    leagues: data.leagues.map((x) =>
                                      x.id === l.id
                                        ? { ...x, archived: !x.archived }
                                        : x,
                                    ),
                                  },
                                  l.archived
                                    ? 'League restored.'
                                    : 'League archived.',
                                ),
                            )
                          }
                        >
                          <Archive size={17} />
                        </button>
                        <button
                          className="text-button"
                          onClick={() => {
                            setSelected(l.id);
                            navigate('Schedule');
                          }}
                        >
                          Open league
                          <ArrowUpRight size={15} />
                        </button>
                      </footer>
                    </article>
                  ))}
                <button
                  className="new-league-card"
                  onClick={() => setEditor({ type: 'league' })}
                >
                  <span>
                    <Plus size={24} />
                  </span>
                  <h3>Start something good.</h3>
                  <p>Create your next club league</p>
                </button>
              </div>
            </>
          )}
          {page === 'Players' && (
            <>
              <div className="view-toolbar roster-toolbar">
                <div className="search-field">
                  <Search size={17} />
                  <input
                    aria-label="Search players"
                    placeholder="Search name, email or phone…"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                  />
                </div>
                <select
                  aria-label="Filter roster by league"
                  value={rosterLeague}
                  onChange={(e) => setRosterLeague(e.target.value)}
                >
                  <option value="">All leagues</option>
                  {data.leagues.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.name}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Filter by rating"
                  value={rating}
                  onChange={(e) => setRating(e.target.value)}
                >
                  <option value="">All ratings</option>
                  <option value="3">Below 3.5</option>
                  <option value="3.5">3.5–3.99</option>
                  <option value="4">4.0+</option>
                </select>
                <select
                  aria-label="Filter by status"
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                >
                  <option value="">All statuses</option>
                  <option>Active</option>
                  <option>Sub</option>
                  <option>Inactive</option>
                </select>
                <div className="export-actions">
                  <label className="button secondary file-label">
                    <Upload size={15} />
                    Import CSV
                    <input
                      type="file"
                      accept=".csv,text/csv"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (file) {
                          try {
                            if (file.size > 2000000)
                              throw new Error('CSV must be smaller than 2 MB.');
                            const players = parseRoster(
                              await file.text(),
                              data.leagues,
                            );
                            save(
                              {
                                ...data,
                                players: [...data.players, ...players],
                              },
                              `${players.length} players imported.`,
                            );
                          } catch (err) {
                            setError(
                              err instanceof Error
                                ? err.message
                                : 'CSV import failed.',
                            );
                          }
                        }
                        e.target.value = '';
                      }}
                    />
                  </label>
                  <button
                    className="button secondary"
                    onClick={() =>
                      downloadCsv(
                        'courtside-roster.csv',
                        rosterRows(data.players, data.leagues),
                      )
                    }
                  >
                    <Download size={15} />
                    Export
                  </button>
                </div>
              </div>
              <p className="helper">
                CSV columns: name, email, phone, rating, status, leagues.
                Separate multiple league names with semicolons. Import adds new
                members.
              </p>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Player</th>
                      <th>Contact</th>
                      <th>Rating</th>
                      <th>Status</th>
                      <th>Leagues</th>
                      <th>
                        <span className="sr-only">Actions</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.players
                      .filter(
                        (p) =>
                          (!rosterLeague ||
                            p.leagueIds.includes(rosterLeague)) &&
                          (!status || p.status === status) &&
                          (!rating ||
                            (rating === '3'
                              ? p.rating < 3.5
                              : rating === '3.5'
                                ? p.rating >= 3.5 && p.rating < 4
                                : p.rating >= 4)) &&
                          [p.name, p.email, p.phone]
                            .join(' ')
                            .toLowerCase()
                            .includes(query.toLowerCase()),
                      )
                      .map((p) => (
                        <tr key={p.id}>
                          <td>
                            <div className="player-cell">
                              <span className="avatar">
                                {p.name
                                  .split(' ')
                                  .map((n) => n[0])
                                  .slice(0, 2)
                                  .join('')}
                              </span>
                              <strong>{p.name}</strong>
                            </div>
                          </td>
                          <td>
                            <span>{p.email || '—'}</span>
                            <small>{p.phone}</small>
                          </td>
                          <td>
                            <span className="rating-pill">
                              {p.rating.toFixed(2)}
                            </span>
                          </td>
                          <td>
                            <Badge
                              tone={
                                p.status === 'Active'
                                  ? 'green'
                                  : p.status === 'Sub'
                                    ? 'amber'
                                    : 'gray'
                              }
                            >
                              {p.status}
                            </Badge>
                          </td>
                          <td>
                            <span className="league-names">
                              {p.leagueIds
                                .map(
                                  (id) =>
                                    data.leagues.find((l) => l.id === id)?.name,
                                )
                                .filter(Boolean)
                                .join(', ') || 'Unassigned'}
                            </span>
                          </td>
                          <td>
                            <div className="row-actions">
                              <button
                                className="icon-button"
                                aria-label={`Edit ${p.name}`}
                                onClick={() =>
                                  setEditor({ type: 'player', item: p })
                                }
                              >
                                <Pencil size={16} />
                              </button>
                              <button
                                className="icon-button text-danger"
                                aria-label={`Remove ${p.name}`}
                                onClick={() => removePlayer(p)}
                              >
                                <Trash2 size={16} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
                {!data.players.length && (
                  <Empty>Add your first player to build a roster.</Empty>
                )}
              </div>
            </>
          )}
          {(page === 'Schedule' || page === 'Standings') && (
            <>
              <div className="view-toolbar">
                <div className="league-select">
                  <Trophy size={18} />
                  <select
                    aria-label="Selected league"
                    value={league?.id ?? ''}
                    onChange={(e) => setSelected(e.target.value)}
                  >
                    {data.leagues.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.name}
                        {l.archived ? ' (Archived)' : ''}
                      </option>
                    ))}
                  </select>
                </div>
                {league && (
                  <div className="league-summary">
                    <Badge>{league.tier}</Badge>
                    <span>
                      {league.format} · {scoringLabel(league)}
                    </span>
                    {league.archived && <Badge tone="gray">Archived</Badge>}
                  </div>
                )}
                {page === 'Standings' && (
                  <button className="button secondary" onClick={resultsExport}>
                    <Download size={15} />
                    Match results CSV
                  </button>
                )}
              </div>
              {!league && <Empty>Create a league first.</Empty>}
              {league && page === 'Schedule' && (
                <>
                  <div className="schedule-summary">
                    <span>
                      <strong>
                        {
                          data.rounds.filter((r) => r.leagueId === league.id)
                            .length
                        }
                      </strong>{' '}
                      rounds
                    </span>
                    <span>
                      <strong>{completed.length}</strong> completed matches
                    </span>
                    <span>
                      <strong>{pending.length}</strong> ready to play
                    </span>
                  </div>
                  {data.rounds
                    .filter((r) => r.leagueId === league.id)
                    .sort((a, b) => b.number - a.number)
                    .map((r) => (
                      <section className="round-section" key={r.id}>
                        <div className="section-heading">
                          <h2>
                            Round {r.number}
                            <span className="round-date">
                              {dateLabel(r.date)} · {timeLabel(r.date)}
                            </span>
                          </h2>
                          <span className="muted">
                            {
                              data.matches.filter(
                                (m) =>
                                  m.leagueId === league.id &&
                                  m.round === r.number &&
                                  m.games.length,
                              ).length
                            }{' '}
                            /{' '}
                            {
                              data.matches.filter(
                                (m) =>
                                  m.leagueId === league.id &&
                                  m.round === r.number,
                              ).length
                            }{' '}
                            complete
                          </span>
                        </div>
                        <div className="match-grid">
                          {leagueMatches
                            .filter((m) => m.round === r.number)
                            .sort((a, b) => a.court - b.court)
                            .map((m) => matchCard(m))}
                        </div>
                        {r.byes.length > 0 && (
                          <p className="bye-note">
                            <Clock size={15} />
                            <strong>On a bye:</strong> {names(r.byes)}
                          </p>
                        )}
                      </section>
                    ))}
                  {!leagueMatches.length && (
                    <Empty>
                      No rounds yet. Generate a round to assign your courts.
                    </Empty>
                  )}
                  <p className="helper">
                    Select a player in an unplayed match to swap in a
                    substitute. Bye players and available club substitutes are
                    eligible.
                  </p>
                </>
              )}
              {league && page === 'Standings' && (
                <>
                  <div className="standings-overview">
                    <Trophy size={25} />
                    <div>
                      <h2>The leaderboard</h2>
                      <p>
                        {completed.length} matches completed · Ranked by win %,
                        point difference, then points scored
                      </p>
                    </div>
                    <Badge>Live standings</Badge>
                  </div>
                  <div className="table-wrap">
                    <table className="standings-table">
                      <thead>
                        <tr>
                          {[
                            'Rank',
                            league.format === 'Fixed Doubles'
                              ? 'Team'
                              : 'Player',
                            'MP',
                            'W',
                            'L',
                            'Win %',
                            'PF',
                            'PA',
                            '+ / −',
                          ].map((t) => (
                            <th key={t}>{t}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {standings.map((r, i) => (
                          <tr key={r.id}>
                            <td>
                              <span
                                className={`rank ${i === 0 && r.mp ? 'first' : ''}`}
                              >
                                {i === 0 && r.mp ? (
                                  <Trophy size={16} />
                                ) : (
                                  String(i + 1).padStart(2, '0')
                                )}
                              </span>
                            </td>
                            <td>
                              <strong>{r.name}</strong>
                            </td>
                            <td>{r.mp}</td>
                            <td>{r.wins}</td>
                            <td>{r.losses}</td>
                            <td>
                              <strong>{(r.pct * 100).toFixed(1)}%</strong>
                            </td>
                            <td>{r.pf}</td>
                            <td>{r.pa}</td>
                            <td>
                              <span
                                className={
                                  r.diff > 0
                                    ? 'positive'
                                    : r.diff < 0
                                      ? 'negative'
                                      : ''
                                }
                              >
                                {r.diff > 0 ? '+' : ''}
                                {r.diff}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {!standings.length && (
                      <Empty>No players assigned to this league yet.</Empty>
                    )}
                  </div>
                  <p className="helper">
                    MP: matches played · W: wins · L: losses · PF / PA: points
                    for / against. Unplayed matches do not affect standings.
                  </p>
                </>
              )}
            </>
          )}
          {page === 'Announcements' && (
            <>
              <div className="view-toolbar">
                <span>{announcements.length} club updates</span>
                <select
                  aria-label="Filter announcements by audience"
                  value={rosterLeague}
                  onChange={(e) => setRosterLeague(e.target.value)}
                >
                  <option value="">All announcements</option>
                  <option value="club">Club-wide only</option>
                  {data.leagues.map((l) => (
                    <option value={l.id} key={l.id}>
                      {l.name}
                    </option>
                  ))}
                </select>
              </div>
              <section className="announcements-list">
                {announcements
                  .filter(
                    (a) =>
                      !rosterLeague ||
                      (rosterLeague === 'club'
                        ? !a.leagueId
                        : !a.leagueId || a.leagueId === rosterLeague),
                  )
                  .map((a) => announcementCard(a, true))}
                {!announcements.length && (
                  <Empty>
                    A quiet noticeboard. Share your first club update.
                  </Empty>
                )}
              </section>
            </>
          )}
          <footer className="page-footer">
            <span>
              CourtSide <span>·</span> Built for the love of the game.
            </span>
            <span>
              <span className="live-dot" />
              Local demo workspace
            </span>
          </footer>
        </main>
      </div>
      {notice && (
        <div className="toast" role="status">
          <Check size={17} />
          {notice}
        </div>
      )}
      {editor && (
        <Modal
          title={
            editor.type === 'league'
              ? editor.item
                ? 'Edit league'
                : 'Create a league'
              : editor.type === 'player'
                ? editor.item
                  ? 'Edit player'
                  : 'Add a player'
                : editor.type === 'announcement'
                  ? editor.item
                    ? 'Edit announcement'
                    : 'Post an announcement'
                  : editor.type === 'score'
                    ? 'Record match result'
                    : editor.type === 'swap'
                      ? 'Swap a player'
                      : editor.type === 'generate'
                        ? 'Generate a round'
                        : editor.title
          }
          onClose={close}
        >
          {editor.type === 'league' && (
            <>
              <p className="helper">
                Format and scoring are locked after the first round. Other
                settings can be updated anytime.
              </p>
              <LeagueForm
                league={editor.item}
                players={data.players}
                onCancel={close}
                onSave={saveLeague}
              />
            </>
          )}
          {editor.type === 'player' && (
            <PlayerForm
              player={editor.item}
              leagues={data.leagues}
              onCancel={close}
              onSave={(p) =>
                save(
                  {
                    ...data,
                    players: data.players.some((x) => x.id === p.id)
                      ? data.players.map((x) => (x.id === p.id ? p : x))
                      : [...data.players, p],
                  },
                  'Player saved.',
                )
              }
            />
          )}
          {editor.type === 'announcement' && (
            <AnnouncementForm
              announcement={editor.item}
              leagues={data.leagues}
              onCancel={close}
              onSave={(a) =>
                save(
                  {
                    ...data,
                    announcements: data.announcements.some((x) => x.id === a.id)
                      ? data.announcements.map((x) => (x.id === a.id ? a : x))
                      : [...data.announcements, a],
                  },
                  'Announcement saved.',
                )
              }
            />
          )}
          {editor.type === 'score' && (
            <ScoreForm
              match={editor.item}
              league={data.leagues.find((l) => l.id === editor.item.leagueId)!}
              names={names}
              onCancel={close}
              onSave={(games) =>
                save(
                  {
                    ...data,
                    matches: data.matches.map((m) =>
                      m.id === editor.item.id ? { ...m, games } : m,
                    ),
                  },
                  'Match result saved. Standings updated.',
                )
              }
            />
          )}
          {editor.type === 'generate' && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!league) {
                  setError('Create a league first.');
                  return;
                }
                try {
                  const generated = generateRound(
                    league,
                    data.players,
                    data.matches,
                    data.rounds,
                    new Date(roundDate).toISOString(),
                  );
                  save(
                    {
                      ...data,
                      rounds: [...data.rounds, generated.round],
                      matches: [...data.matches, ...generated.matches],
                    },
                    `Round ${generated.round.number} generated.`,
                  );
                } catch (err) {
                  setError(
                    err instanceof Error
                      ? err.message
                      : 'Could not generate round.',
                  );
                }
              }}
            >
              <Field label="League">
                <select
                  value={league?.id ?? ''}
                  onChange={(e) => setSelected(e.target.value)}
                >
                  {data.leagues
                    .filter((l) => !l.archived)
                    .map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.name}
                      </option>
                    ))}
                </select>
              </Field>
              <Field label="Start date and time">
                <input
                  type="datetime-local"
                  required
                  value={roundDate}
                  onChange={(e) => setRoundDate(e.target.value)}
                />
              </Field>
              <div className="info-box">
                <CalendarDays size={20} />
                <p>
                  Active league players are paired across {league?.courts ?? 0}{' '}
                  available courts. Players sitting out get priority next round.
                </p>
              </div>
              <footer className="form-actions">
                <button
                  type="button"
                  className="button secondary"
                  onClick={close}
                >
                  Cancel
                </button>
                <button className="button primary">Generate round</button>
              </footer>
            </form>
          )}
          {editor.type === 'swap' && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const m = editor.match;
                const next = {
                  ...m,
                  sides: m.sides.map((s) =>
                    s.map((id) => (id === editor.id ? subId : id)),
                  ) as Match['sides'],
                };
                const rounds = data.rounds.map((r) =>
                  r.leagueId === m.leagueId && r.number === m.round
                    ? {
                        ...r,
                        byes: [
                          ...r.byes.filter((id) => id !== subId),
                          ...(data.players.find((p) => p.id === editor.id)
                            ?.status === 'Active'
                            ? [editor.id]
                            : []),
                        ],
                      }
                    : r,
                );
                save(
                  {
                    ...data,
                    matches: data.matches.map((x) =>
                      x.id === m.id ? next : x,
                    ),
                    rounds,
                  },
                  'Substitute assigned.',
                );
              }}
            >
              <p>
                Replace <strong>{playerName(editor.id)}</strong> on court{' '}
                {editor.match.court}.
              </p>
              <Field label="Available substitute">
                <select
                  required
                  value={subId}
                  onChange={(e) => setSubId(e.target.value)}
                >
                  <option value="">Choose a player</option>
                  {data.players
                    .filter(
                      (p) =>
                        p.status !== 'Inactive' &&
                        (p.status === 'Sub' ||
                          p.leagueIds.includes(editor.match.leagueId)) &&
                        !data.matches.some(
                          (m) =>
                            ((m.leagueId === editor.match.leagueId &&
                              m.round === editor.match.round) ||
                              m.date === editor.match.date) &&
                            m.sides.flat().includes(p.id),
                        ),
                    )
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} · {p.rating.toFixed(2)} · {p.status}
                      </option>
                    ))}
                </select>
              </Field>
              <p className="helper">
                Only available substitutes and league bye players appear.
                Players already assigned at this time are excluded.
              </p>
              <footer className="form-actions">
                <button
                  type="button"
                  className="button secondary"
                  onClick={close}
                >
                  Cancel
                </button>
                <button className="button primary">Confirm swap</button>
              </footer>
            </form>
          )}
          {editor.type === 'confirm' && (
            <>
              <p>{editor.body}</p>
              <footer className="form-actions">
                <button className="button secondary" onClick={close}>
                  Cancel
                </button>
                <button className="button danger" onClick={editor.action}>
                  Confirm
                </button>
              </footer>
            </>
          )}
          {error && (
            <p role="alert" className="error">
              {error}
            </p>
          )}
        </Modal>
      )}
    </div>
  );
}
