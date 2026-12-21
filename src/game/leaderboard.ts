import type { DifficultyMode, SpeedrunRecord } from './types';

const LEADERBOARD_KEY = 'arsip_kenanga_speedrun_v1';
const MAX_RECORDS = 10;

export function formatSpeedrun(ms: number): string {
  const clamped = Math.max(0, Math.floor(ms));
  const totalSec = Math.floor(clamped / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  const centis = Math.floor((clamped % 1000) / 10);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(centis).padStart(2, '0')}`;
}

export function loadLeaderboard(): SpeedrunRecord[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(LEADERBOARD_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (r): r is SpeedrunRecord =>
          Boolean(r) && typeof r.timeMs === 'number' && typeof r.difficulty === 'string',
      )
      .sort((a, b) => a.timeMs - b.timeMs)
      .slice(0, MAX_RECORDS);
  } catch {
    return [];
  }
}

export function recordSpeedrun(entry: {
  timeMs: number;
  difficulty: DifficultyMode;
  faints: number;
  cluesFound: number;
  polaroidScore: number;
}): { records: SpeedrunRecord[]; rank: number | null } {
  const now = new Date();
  const dateStr = `${String(now.getDate()).padStart(2, '0')}/${String(now.getMonth() + 1).padStart(2, '0')}/${now.getFullYear()}`;
  const item: SpeedrunRecord = {
    id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    timeMs: Math.max(100, Math.round(entry.timeMs)),
    difficulty: entry.difficulty,
    faints: entry.faints,
    cluesFound: entry.cluesFound,
    polaroidScore: entry.polaroidScore,
    date: dateStr,
  };
  const next = [...loadLeaderboard(), item]
    .sort((a, b) => a.timeMs - b.timeMs)
    .slice(0, MAX_RECORDS);
  const rankIdx = next.findIndex((r) => r.id === item.id);
  try {
    localStorage.setItem(LEADERBOARD_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
  return { records: next, rank: rankIdx >= 0 ? rankIdx + 1 : null };
}

export function clearLeaderboard(): void {
  try {
    localStorage.removeItem(LEADERBOARD_KEY);
  } catch {
    // ignore
  }
}
