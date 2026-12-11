import type { ClubData, Player } from '../types';
import { generateRound } from './scheduling';
export function createDemoData(): ClubData {
  const names = [
    'Alex Morgan',
    'Jamie Chen',
    'Taylor Brooks',
    'Sam Rivera',
    'Jordan Lee',
    'Casey Patel',
    'Riley Parker',
    'Morgan Davis',
    'Avery Wilson',
    'Cameron Reyes',
    'Drew Thompson',
    'Quinn Foster',
    'Peyton Kim',
    'Reese Anderson',
    'Skyler James',
    'Dakota Ellis',
    'Charlie Nguyen',
    'Emery Scott',
    'Robin Garcia',
    'Blair Williams',
  ];
  const players: Player[] = names.map((name, i) => ({
    id: `p${i + 1}`,
    name,
    email: name.toLowerCase().replace(' ', '.') + '@example.com',
    phone: `555-010-${String(i + 1).padStart(4, '0')}`,
    rating: Math.round((3 + (i % 7) * 0.2) * 100) / 100,
    status: i < 16 ? 'Active' : i < 19 ? 'Sub' : 'Inactive',
    leagueIds: i < 12 ? ['social'] : i < 16 ? ['competitive'] : [],
  }));
  const data: ClubData = {
    version: 1,
    players,
    leagues: [
      {
        id: 'social',
        name: 'Sunset Social League',
        tier: '3.0–3.5',
        format: 'Rotating Doubles',
        scoring: '11',
        winBy2: true,
        courts: 3,
        archived: false,
        teams: [],
      },
      {
        id: 'competitive',
        name: 'Premier Singles',
        tier: '4.0+',
        format: 'Singles',
        scoring: 'best3',
        winBy2: true,
        courts: 2,
        archived: false,
        teams: [],
      },
    ],
    matches: [],
    rounds: [],
    announcements: [],
  };
  const now = new Date();
  const day = new Date(now);
  day.setHours(17, 30, 0, 0);
  for (let i = 0; i < 2; i++) {
    const date = new Date(day.getTime() + i * 86400000).toISOString();
    const generated = generateRound(
      data.leagues[0],
      players,
      data.matches,
      data.rounds,
      date,
    );
    data.rounds.push(generated.round);
    data.matches.push(
      ...generated.matches.map((m, j) => ({
        ...m,
        games: i === 0 && j < 2 ? [[11, 7 + j] as [number, number]] : [],
      })),
    );
  }
  data.announcements = [
    {
      id: 'a1',
      title: 'A little rain? We’ll keep you posted.',
      body: 'We’re watching the forecast for Friday. Any court updates will be posted here by 3 PM.',
      category: 'Weather',
      leagueId: '',
      pinned: true,
      createdAt: now.toISOString(),
    },
    {
      id: 'a2',
      title: 'Welcome to the new season',
      body: 'New faces, familiar rallies. Check your league roster and get ready for a great season on court.',
      category: 'General',
      leagueId: '',
      pinned: false,
      createdAt: new Date(now.getTime() - 86400000).toISOString(),
    },
    {
      id: 'a3',
      title: 'Sunset league: round two is ready',
      body: 'Your next court assignments are live. Please arrive 15 minutes early to warm up.',
      category: 'Schedule',
      leagueId: 'social',
      pinned: false,
      createdAt: new Date(now.getTime() - 172800000).toISOString(),
    },
  ];
  return data;
}
