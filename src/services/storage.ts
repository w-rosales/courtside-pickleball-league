import { z } from 'zod';
import type { ClubData } from '../types';
import { createDemoData } from './seed';
const id = z.string().min(1),
  date = z.string().datetime(),
  team = z.array(id);
const schema = z.object({
  version: z.literal(1),
  leagues: z.array(
    z.object({
      id,
      name: id,
      tier: id,
      format: z.enum(['Rotating Doubles', 'Fixed Doubles', 'Singles']),
      scoring: z.enum(['11', '15', 'best3']),
      winBy2: z.boolean(),
      courts: z.number().int().min(1).max(30),
      archived: z.boolean(),
      teams: z.array(team),
    }),
  ),
  players: z.array(
    z.object({
      id,
      name: id,
      email: z.string(),
      phone: z.string(),
      rating: z.number().min(1).max(8),
      status: z.enum(['Active', 'Sub', 'Inactive']),
      leagueIds: team,
    }),
  ),
  matches: z.array(
    z.object({
      id,
      leagueId: id,
      round: z.number().int().positive(),
      court: z.number().int().positive(),
      date,
      sides: z.tuple([team, team]),
      standingSides: z.tuple([team, team]).optional(),
      games: z.array(
        z.tuple([
          z.number().int().nonnegative(),
          z.number().int().nonnegative(),
        ]),
      ),
    }),
  ),
  rounds: z.array(
    z.object({
      id,
      leagueId: id,
      number: z.number().int().positive(),
      date,
      byes: team,
    }),
  ),
  announcements: z.array(
    z.object({
      id,
      title: id,
      body: id,
      category: z.enum(['General', 'Weather', 'Schedule', 'Tournament']),
      leagueId: z.string(),
      pinned: z.boolean(),
      createdAt: date,
    }),
  ),
});
export interface ClubRepository {
  load(): ClubData;
  save(data: ClubData): void;
  reset(): ClubData;
}
export const STORAGE_KEY = 'courtside:club:v1';
export const repository: ClubRepository = {
  load() {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return schema.parse(JSON.parse(raw));
    const demo = createDemoData();
    this.save(demo);
    return demo;
  },
  save(data) {
    schema.parse(data);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  },
  reset() {
    const demo = createDemoData();
    this.save(demo);
    return demo;
  },
};
