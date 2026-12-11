import Papa from 'papaparse';
import type { League, Player } from '../types';
export function downloadCsv(
  filename: string,
  rows: Record<string, string | number>[],
) {
  const csv = Papa.unparse(rows, { escapeFormulae: true });
  const url = URL.createObjectURL(
    new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' }),
  );
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function parseRoster(text: string, leagues: League[]): Player[] {
  const result = Papa.parse<Record<string, string>>(
    text.replace(/^\uFEFF/, ''),
    {
      header: true,
      skipEmptyLines: 'greedy',
      transformHeader: (h) => h.trim().toLowerCase(),
    },
  );
  const errors = result.errors.filter(
    (e) => e.code !== 'UndetectableDelimiter',
  );
  if (errors.length) throw new Error(`CSV: ${errors[0].message}`);
  if (!result.meta.fields?.includes('name') || !result.data.length)
    throw new Error('CSV must include a name column and at least one player.');
  return result.data.map((row, i) => {
    const rating = Number(row.rating || 3),
      status = row.status || 'Active',
      name = row.name?.trim();
    if (
      !name ||
      !Number.isFinite(rating) ||
      rating < 1 ||
      rating > 8 ||
      !['Active', 'Sub', 'Inactive'].includes(status)
    )
      throw new Error(
        `Row ${i + 2}: check name, rating (1–8) and status (Active, Sub, Inactive).`,
      );
    const leagueNames = (row.leagues || '')
      .split(';')
      .map((s) => s.trim())
      .filter(Boolean);
    const leagueIds = leagueNames.map((n) => {
      const l = leagues.find((l) => l.name === n || l.id === n);
      if (!l) throw new Error(`Row ${i + 2}: unknown league "${n}".`);
      return l.id;
    });
    return {
      id: crypto.randomUUID(),
      name,
      email: row.email?.trim() || '',
      phone: row.phone?.trim() || '',
      rating,
      status: status as Player['status'],
      leagueIds,
    };
  });
}
export function rosterRows(players: Player[], leagues: League[]) {
  return players.map((p) => ({
    name: p.name,
    email: p.email,
    phone: p.phone,
    rating: p.rating,
    status: p.status,
    leagues: p.leagueIds
      .map((id) => leagues.find((l) => l.id === id)?.name)
      .filter(Boolean)
      .join(';'),
  }));
}
