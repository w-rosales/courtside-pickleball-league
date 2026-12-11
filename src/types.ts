export type Format = 'Rotating Doubles' | 'Fixed Doubles' | 'Singles';
export type Scoring = '11' | '15' | 'best3';
export interface League {
  id: string;
  name: string;
  tier: string;
  format: Format;
  scoring: Scoring;
  winBy2: boolean;
  courts: number;
  archived: boolean;
  teams: string[][];
}
export interface Player {
  id: string;
  name: string;
  email: string;
  phone: string;
  rating: number;
  status: 'Active' | 'Sub' | 'Inactive';
  leagueIds: string[];
}
export type Game = [number, number];
export interface Match {
  id: string;
  leagueId: string;
  round: number;
  court: number;
  date: string;
  sides: [string[], string[]];
  standingSides?: [string[], string[]];
  games: Game[];
}
export interface Round {
  id: string;
  leagueId: string;
  number: number;
  date: string;
  byes: string[];
}
export interface Announcement {
  id: string;
  title: string;
  body: string;
  category: 'General' | 'Weather' | 'Schedule' | 'Tournament';
  leagueId: string;
  pinned: boolean;
  createdAt: string;
}
export interface ClubData {
  version: 1;
  leagues: League[];
  players: Player[];
  matches: Match[];
  rounds: Round[];
  announcements: Announcement[];
}
